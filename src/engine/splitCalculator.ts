import { DEFAULT_CATALOG } from './catalog';
import { optimizeBundle } from './optimizer';
import type { CatalogLedger, SnapshotData, UserConstraints } from './types';

export type SharingPolicy = 'official_concurrent' | 'single_only';

interface PolicySpec {
  policy: SharingPolicy;
  maxOfficialSeats: number;
  note: string;
}

const DEFAULT_SINGLE_POLICY: PolicySpec = {
  policy: 'single_only',
  maxOfficialSeats: 1,
  note: '1인 전용 계정입니다. 약관상 계정 공유가 허용되지 않아 인원수로 나누지 않습니다.',
};

const POLICY_BY_BRAND: Record<string, PolicySpec> = {
  netflix: {
    policy: 'official_concurrent',
    maxOfficialSeats: 2,
    note: '동일 가구 기준 동시접속 2인(스탠다드) 안내. 비동거 시 공식 추가 회원 제도를 확인하세요.',
  },
  tving: {
    policy: 'official_concurrent',
    maxOfficialSeats: 2,
    note: '동일 가구 기준 동시접속 2인(스탠다드 기준). 계정 양도·외부 공유는 약관 위반에 해당할 수 있습니다.',
  },
  wavve: {
    policy: 'official_concurrent',
    maxOfficialSeats: 2,
    note: '동일 가구 기준 동시접속 2인(스탠다드 기준).',
  },
  'disney-plus': {
    policy: 'official_concurrent',
    maxOfficialSeats: 2,
    note: '동일 가구 기준 동시접속 2인(스탠다드 기준). 요금제별 동시접속 상한을 확인하세요.',
  },
  'coupang-play': {
    policy: 'official_concurrent',
    maxOfficialSeats: 2,
    note: '쿠팡 와우 동일 가구 프로필 기준 동시접속 2인.',
  },
};

export interface SplitItem {
  brandId: string;
  brandName: string;
  policy: SharingPolicy;
  maxOfficialSeats: number;
  singleOptimalKrw: number;
  effectiveDivisor: number;
  perPersonKrw: number;
  exceedsSeatLimit: boolean;
  policyNote: string;
}

export interface LegalSplitResult {
  memberCount: number;
  items: SplitItem[];
  totalMonthlyKrw: number;
  sharedTotalPerPersonKrw: number;
  singleOnlyTotalKrw: number;
  unofficialWarning: {
    count: number;
    domains: string[];
  };
  copyText: string;
}

/**
 * 브랜드별 개별 공식 최적가 기준 합법적 1/N 공유 정산기.
 * 동시접속 상한 초과 시 분모를 maxOfficialSeats로 고정하고, 1인 전용 서비스는 나누지 않는다.
 */
export function calculateLegalSplit(args: {
  brandIds: string[];
  memberCount: number;
  constraints: UserConstraints;
  snapshot: SnapshotData | null;
  catalog?: CatalogLedger;
}): LegalSplitResult {
  const catalog = args.catalog ?? DEFAULT_CATALOG;
  const memberCount = Math.max(1, Math.min(4, Math.floor(args.memberCount)));
  const uniqueIds = Array.from(
    new Set(
      args.brandIds.filter((id) => catalog.brands.some((b) => b.id === id)),
    ),
  );

  const items: SplitItem[] = uniqueIds.map((brandId) => {
    const brand = catalog.brands.find((b) => b.id === brandId)!;
    const spec = POLICY_BY_BRAND[brandId] ?? DEFAULT_SINGLE_POLICY;
    const singleOptimalKrw = optimizeBundle(
      [brandId],
      args.constraints,
      catalog,
    ).optimalTotalKrw;

    if (spec.policy === 'single_only') {
      return {
        brandId,
        brandName: brand.name,
        policy: 'single_only',
        maxOfficialSeats: 1,
        singleOptimalKrw,
        effectiveDivisor: 1,
        perPersonKrw: singleOptimalKrw,
        exceedsSeatLimit: false,
        policyNote: spec.note,
      };
    }

    const effectiveDivisor = Math.min(memberCount, spec.maxOfficialSeats);
    const exceedsSeatLimit = memberCount > spec.maxOfficialSeats;
    return {
      brandId,
      brandName: brand.name,
      policy: 'official_concurrent',
      maxOfficialSeats: spec.maxOfficialSeats,
      singleOptimalKrw,
      effectiveDivisor,
      perPersonKrw: Math.ceil(singleOptimalKrw / effectiveDivisor),
      exceedsSeatLimit,
      policyNote: spec.note,
    };
  });

  const totalMonthlyKrw = items.reduce((s, i) => s + i.singleOptimalKrw, 0);
  const sharedItems = items.filter((i) => i.policy === 'official_concurrent');
  const singleItems = items.filter((i) => i.policy === 'single_only');
  const sharedTotalPerPersonKrw = sharedItems.reduce(
    (s, i) => s + i.perPersonKrw,
    0,
  );
  const singleOnlyTotalKrw = singleItems.reduce(
    (s, i) => s + i.singleOptimalKrw,
    0,
  );

  const unofficialWarning = {
    count: args.snapshot?.globalAudit.unofficialCitationCount ?? 0,
    domains: args.snapshot?.globalAudit.unofficialDomains ?? [],
  };

  const lines: string[] = [
    `[감자 깎기] 공식 구독 1/N 정산 안내 (${memberCount}인 기준)`,
    '',
  ];
  if (sharedItems.length > 0) {
    lines.push('■ 공식 동시접속 가능 (동일 가구 기준)');
    for (const item of sharedItems) {
      const capTag = item.exceedsSeatLimit
        ? ` [최대 ${item.maxOfficialSeats}인 기준]`
        : '';
      lines.push(
        `- ${item.brandName}: 월 ${item.singleOptimalKrw.toLocaleString('ko-KR')}원 → 1인 ${item.perPersonKrw.toLocaleString('ko-KR')}원${capTag}`,
      );
    }
    lines.push(
      `→ 공유 가능 항목 1인 월 합계: ${sharedTotalPerPersonKrw.toLocaleString('ko-KR')}원`,
    );
    lines.push('');
  }
  if (singleItems.length > 0) {
    lines.push('■ 1인 전용 (공유 불가 · 개인별 결제 필요)');
    for (const item of singleItems) {
      lines.push(
        `- ${item.brandName}: 월 ${item.singleOptimalKrw.toLocaleString('ko-KR')}원 (1인 전용)`,
      );
    }
    lines.push('');
  }
  lines.push('※ 비공식 계정공유 중개 사이트를 제외한 공식 요금 기준입니다.');

  return {
    memberCount,
    items,
    totalMonthlyKrw,
    sharedTotalPerPersonKrw,
    singleOnlyTotalKrw,
    unofficialWarning,
    copyText: lines.join('\n'),
  };
}
