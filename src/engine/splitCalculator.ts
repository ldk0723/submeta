import { DEFAULT_CATALOG } from './catalog';
import { getBrandDirectPriceKrw, optimizeBundle } from './optimizer';
import { allocateOptimalByBrand } from './redPenDiagnosis';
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
  note: '혼자 쓰는 구독이에요. 약관에서 계정 공유를 막고 있어서 나누지 않아요.',
};

const POLICY_BY_BRAND: Record<string, PolicySpec> = {
  netflix: {
    policy: 'official_concurrent',
    maxOfficialSeats: 2,
    note: '같이 사는 가족 2명까지 동시에 볼 수 있어요(스탠다드). 따로 살면 공식 추가 회원 요금을 확인하세요.',
  },
  tving: {
    policy: 'official_concurrent',
    maxOfficialSeats: 2,
    note: '같이 사는 가족 2명까지 동시에 볼 수 있어요(스탠다드). 남에게 계정을 빌려주면 약관 위반이 될 수 있어요.',
  },
  wavve: {
    policy: 'official_concurrent',
    maxOfficialSeats: 2,
    note: '같이 사는 가족 2명까지 동시에 볼 수 있어요(스탠다드).',
  },
  'disney-plus': {
    policy: 'official_concurrent',
    maxOfficialSeats: 2,
    note: '같이 사는 가족 2명까지 동시에 볼 수 있어요(스탠다드). 요금제마다 인원이 달라요.',
  },
  'coupang-play': {
    policy: 'official_concurrent',
    maxOfficialSeats: 2,
    note: '쿠팡 와우를 같이 쓰는 가족 2명까지 동시에 볼 수 있어요.',
  },
};

export interface SplitItem {
  brandId: string;
  brandName: string;
  policy: SharingPolicy;
  maxOfficialSeats: number;
  /** 이 구독 몫의 한 달 요금. 묶음 상품이면 정가 비율로 나눈 값이라 모두 더하면 영수증 금액이 된다. */
  monthlyKrw: number;
  /** 묶음 상품으로 결제할 때 그 상품 이름과 값 */
  bundle: { name: string; priceKrw: number } | null;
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
 * 영수증과 같은 공식 최저가 조합을 구독별로 나눈 뒤, 함께 쓰는 사람 수로 다시 나눈다.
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

  const best = optimizeBundle(uniqueIds, args.constraints, catalog);
  const monthlyByBrand = allocateOptimalByBrand(
    best,
    new Map(
      uniqueIds.map((id) => [
        id,
        args.constraints.currentPaymentsKrw?.[id] ??
          getBrandDirectPriceKrw(id, args.constraints.fxRate, catalog),
      ]),
    ),
  );

  const items: SplitItem[] = uniqueIds.map((brandId) => {
    const brand = catalog.brands.find((b) => b.id === brandId)!;
    const spec = POLICY_BY_BRAND[brandId] ?? DEFAULT_SINGLE_POLICY;
    const monthlyKrw = monthlyByBrand.get(brandId) ?? 0;
    const chosen = best.chosenOffers.find((item) => item.coveredBrands.includes(brandId));
    const bundle =
      chosen && chosen.coveredBrands.length > 1
        ? { name: chosen.offer.name, priceKrw: chosen.effectivePriceKrw }
        : null;

    if (spec.policy === 'single_only') {
      return {
        brandId,
        brandName: brand.name,
        policy: 'single_only',
        maxOfficialSeats: 1,
        monthlyKrw,
        bundle,
        effectiveDivisor: 1,
        perPersonKrw: monthlyKrw,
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
      monthlyKrw,
      bundle,
      effectiveDivisor,
      perPersonKrw: Math.ceil(monthlyKrw / effectiveDivisor),
      exceedsSeatLimit,
      policyNote: spec.note,
    };
  });

  const totalMonthlyKrw = items.reduce((s, i) => s + i.monthlyKrw, 0);
  const sharedItems = items.filter((i) => i.policy === 'official_concurrent');
  const singleItems = items.filter((i) => i.policy === 'single_only');
  const sharedTotalPerPersonKrw = sharedItems.reduce(
    (s, i) => s + i.perPersonKrw,
    0,
  );
  const singleOnlyTotalKrw = singleItems.reduce(
    (s, i) => s + i.monthlyKrw,
    0,
  );

  const unofficialWarning = {
    count: args.snapshot?.globalAudit.unofficialCitationCount ?? 0,
    domains: args.snapshot?.globalAudit.unofficialDomains ?? [],
  };

  const lines: string[] = [
    `[감자 깎기] 구독료 나눠 내기 (${memberCount}명)`,
    '',
  ];
  if (sharedItems.length > 0) {
    lines.push('함께 내요 (같이 사는 가족 기준)');
    for (const item of sharedItems) {
      const capTag = item.exceedsSeatLimit
        ? ` (동시에 ${item.maxOfficialSeats}명까지라 ${item.maxOfficialSeats}명으로 나눔)`
        : '';
      lines.push(
        `- ${item.brandName}: 월 ${item.monthlyKrw.toLocaleString('ko-KR')}원, 한 사람 ${item.perPersonKrw.toLocaleString('ko-KR')}원${capTag}`,
      );
    }
    lines.push(
      `한 사람이 낼 돈: 월 ${sharedTotalPerPersonKrw.toLocaleString('ko-KR')}원`,
    );
    lines.push('');
  }
  if (singleItems.length > 0) {
    lines.push('각자 내요 (혼자 쓰는 구독)');
    for (const item of singleItems) {
      lines.push(
        `- ${item.brandName}: 월 ${item.monthlyKrw.toLocaleString('ko-KR')}원`,
      );
    }
    lines.push('');
  }
  lines.push('공식 요금으로 계산했어요. 계정 공유 사이트 가격은 넣지 않았어요.');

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
