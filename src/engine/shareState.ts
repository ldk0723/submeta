import { sanitizeAiPlans } from './aiPlans';
import { BRAND_BY_ID, BRANDS } from './catalog';
import type { Carrier, ShareState } from './types';

const VALID_CARRIERS = new Set<Carrier>(['MVNO', 'SKT', 'KT', 'LGU']);
const VALID_MEMBERSHIPS = new Set(['naver-membership', 'coupang-wow']);

const DEFAULT_REPORT_REPO = 'https://github.com/ldk0723/submeta';

export function serializeShareQuery(state: ShareState): string {
  const params = new URLSearchParams();
  if (state.brandIds.length > 0) {
    params.set('b', state.brandIds.join(','));
  }
  params.set('c', state.carrier);
  params.set('ads', state.allowAds ? '1' : '0');
  params.set('con', state.allowContract ? '1' : '0');
  params.set('ann', state.allowAnnual ? '1' : '0');
  params.set('stu', state.isStudent ? '1' : '0');
  if (state.naverClub) {
    params.set('nvc', '1');
  }
  const plans = Object.entries(state.aiPlans ?? {}).filter(([id]) => state.brandIds.includes(id));
  if (plans.length > 0) {
    params.set('plan', plans.map((entry) => entry.join('.')).join(','));
  }
  if (state.ownedMemberships.length > 0) {
    params.set('own', state.ownedMemberships.join(','));
  }
  if (state.uplusVip) {
    params.set('vip', '1');
  }
  if (state.swapApplied) {
    params.set('swap', '1');
  }
  const modelId = state.modelId?.trim();
  if (modelId && modelId !== 'consensus') {
    params.set('m', modelId);
  }
  const validIos = Array.from(
    new Set(
      (state.iosBrandIds ?? [])
        .map((id) => id.trim())
        .filter((id) => Boolean(BRAND_BY_ID[id])),
    ),
  );
  if (validIos.length > 0) {
    params.set('ios', validIos.join(','));
  }
  return `?${params.toString()}`;
}

export function parseShareQuery(search: string): ShareState | null {
  const cleaned = search.startsWith('?') ? search.slice(1) : search;
  if (!cleaned) return null;

  const params = new URLSearchParams(cleaned);
  const rawBrands = params.get('b');
  if (!rawBrands) return null;

  const brandIds = Array.from(
    new Set(
      rawBrands
        .split(',')
        .map((s) => s.trim())
        .filter((id) => Boolean(BRAND_BY_ID[id])),
    ),
  );
  if (brandIds.length === 0) return null;

  const rawCarrier = (params.get('c') ?? 'MVNO').toUpperCase() as Carrier;
  const carrier: Carrier = VALID_CARRIERS.has(rawCarrier) ? rawCarrier : 'MVNO';

  const ownedMemberships = (params.get('own') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((id) => VALID_MEMBERSHIPS.has(id));

  const parseBool = (key: string, defaultVal: boolean): boolean => {
    const val = params.get(key);
    if (val === '1' || val === 'true') return true;
    if (val === '0' || val === 'false') return false;
    return defaultVal;
  };

  const state: ShareState = {
    brandIds,
    carrier,
    allowAds: parseBool('ads', true),
    allowContract: parseBool('con', false),
    allowAnnual: parseBool('ann', false),
    isStudent: parseBool('stu', false),
    ...(parseBool('nvc', false) ? { naverClub: true } : {}),
    ownedMemberships,
    uplusVip: parseBool('vip', false),
    swapApplied: parseBool('swap', false),
  };
  const aiPlans = sanitizeAiPlans(
    Object.fromEntries((params.get('plan') ?? '').split(',').map((entry) => entry.split('.'))),
    BRANDS,
  );
  if (aiPlans) state.aiPlans = aiPlans;
  const rawModelId = params.get('m')?.trim();
  if (rawModelId) {
    state.modelId = rawModelId;
  }
  const rawIos = params.get('ios');
  if (rawIos) {
    const iosBrandIds = Array.from(
      new Set(
        rawIos
          .split(',')
          .map((s) => s.trim())
          .filter((id) => Boolean(BRAND_BY_ID[id])),
      ),
    );
    if (iosBrandIds.length > 0) {
      state.iosBrandIds = iosBrandIds;
    }
  }
  return state;
}

export function buildPriceReportUrl(payload: {
  brandNames: string[];
  offerNames: string[];
  note?: string;
  repoUrl?: string;
}): string {
  const base = (payload.repoUrl ?? DEFAULT_REPORT_REPO).replace(/\/+$/, '');
  const title = `[요금 제보] ${payload.brandNames.join(', ') || '구독 요금 확인 요청'}`;
  const bodyLines = [
    '## 가격·조건 변동 제보',
    `- **대상 브랜드:** ${payload.brandNames.join(', ') || '미지정'}`,
    `- **표시된 공식 경로:** ${payload.offerNames.join(' / ') || '미지정'}`,
    `- **메모/확인 내용:** ${payload.note ?? '(변동된 가격이나 종료된 프로모션 링크를 적어주세요)'}`,
    '',
    '제보 기준: 감자 깎기 2026-12-28 원장',
  ];
  return `${base}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;
}
