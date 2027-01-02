import { genrankCategoryUrl, genrankEntityUrl } from './aiTax';
import { DEFAULT_CATALOG } from './catalog';
import { buildCatalogIndex } from './catalogSchema';
import { optimizeBundle } from './optimizer';
import { findSwapSuggestions } from './swap';
import type {
  BrandDef,
  CatalogLedger,
  GenRankCategoryKey,
  OptimizeResult,
  SnapshotData,
  UiCategory,
  UserConstraints,
} from './types';

export interface RotationSwitchAction {
  kind: 'keep' | 'pause' | 'start' | 'slot-switch' | 'expiry-alert';
  brandId: string;
  brandName: string;
  reason: string;
  genrankUrl?: string;
}

export interface RotationMonthPlan {
  monthOffset: 0 | 1 | 2;
  year: number;
  month: number;
  label: string;
  activeBrandIds: string[];
  pausedBrandIds: string[];
  monthlyTotalKrw: number;
  optimalResult: OptimizeResult;
  switchActions: RotationSwitchAction[];
}

export interface RotationPlan {
  mode: 'slot-conflict' | 'multi-pool' | 'graph-rotation' | 'single-fixed';
  summaryText: string;
  months: [RotationMonthPlan, RotationMonthPlan, RotationMonthPlan];
  deferredBrandIds: string[];
  simultaneous3MonthKrw: number;
  rotation3MonthKrw: number;
  extra3MonthSavingsKrw: number;
  billingDay: number;
  sourceCategoryKeys: GenRankCategoryKey[];
}

const POOL_CATEGORIES: UiCategory[] = ['ott', 'ai', 'reading', 'music'];

function parseIsoDateUtc(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function getStartYearMonth(referenceDate: string): { year: number; month: number } {
  const match = referenceDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return { year: 2027, month: 1 };
  let year = Number(match[1]);
  let month = Number(match[2]);
  const day = Number(match[3]);
  if (day >= 25) {
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return { year, month };
}

function addMonths(
  base: { year: number; month: number },
  offset: number,
): { year: number; month: number } {
  const total = base.year * 12 + (base.month - 1) + offset;
  return {
    year: Math.floor(total / 12),
    month: (total % 12) + 1,
  };
}

function formatMonthLabel(offset: number, year: number, month: number): string {
  return `${offset + 1}개월 차 · ${year}.${String(month).padStart(2, '0')}`;
}

export function getEligibleExpiringOffer(
  brandId: string,
  constraints: UserConstraints,
  catalog: CatalogLedger,
  referenceDate: string,
): { offerId: string; name: string; expiresAt: string; daysLeft: number } | null {
  const refMs = parseIsoDateUtc(referenceDate);
  let best: { offerId: string; name: string; expiresAt: string; daysLeft: number } | null =
    null;

  for (const offer of catalog.offers) {
    if (!offer.expiresAt) continue;
    if (!offer.covers.includes(brandId)) continue;
    if (offer.carriers && !offer.carriers.includes(constraints.carrier)) continue;
    if (offer.hasAds && !constraints.allowAds) continue;
    if (offer.requiresContract && !constraints.allowContract) continue;
    if (offer.requiresAnnual && !constraints.allowAnnual) continue;
    if (offer.requiresStudent && !constraints.isStudent) continue;
    if (offer.requiresNaverClub && !constraints.naverClub) continue;

    const daysLeft = Math.floor((parseIsoDateUtc(offer.expiresAt) - refMs) / 86400000);
    if (daysLeft < 0 || daysLeft > 14) continue;

    if (!best || daysLeft < best.daysLeft) {
      best = {
        offerId: offer.id,
        name: offer.name,
        expiresAt: offer.expiresAt,
        daysLeft,
      };
    }
  }

  return best;
}

function getBrandRankInfo(
  brand: BrandDef,
  snapshot: SnapshotData,
): { rank: number | null; delta: number } {
  const entry = snapshot.categories?.[brand.genrankCategoryKey]?.rankings?.find(
    (r) => r.slug === brand.genrankSlug,
  );
  if (!entry) return { rank: null, delta: 0 };
  const delta =
    typeof entry.previous_rank === 'number' && Number.isFinite(entry.previous_rank)
      ? entry.previous_rank - entry.rank
      : 0;
  return { rank: entry.rank, delta };
}

function sortByRotationPriority(
  brandIds: string[],
  constraints: UserConstraints,
  snapshot: SnapshotData,
  catalog: CatalogLedger,
  referenceDate: string,
): string[] {
  const { brandById } = buildCatalogIndex(catalog);
  return [...brandIds].sort((idA, idB) => {
    const expA = getEligibleExpiringOffer(idA, constraints, catalog, referenceDate);
    const expB = getEligibleExpiringOffer(idB, constraints, catalog, referenceDate);
    if (expA && !expB) return -1;
    if (!expA && expB) return 1;
    if (expA && expB && expA.daysLeft !== expB.daysLeft) {
      return expA.daysLeft - expB.daysLeft;
    }

    const brandA = brandById[idA];
    const brandB = brandById[idB];
    const infoA = brandA ? getBrandRankInfo(brandA, snapshot) : { rank: null, delta: 0 };
    const infoB = brandB ? getBrandRankInfo(brandB, snapshot) : { rank: null, delta: 0 };

    const riseA = infoA.delta > 0 ? infoA.delta : 0;
    const riseB = infoB.delta > 0 ? infoB.delta : 0;
    if (riseA !== riseB) return riseB - riseA;

    const rankA = infoA.rank ?? Number.POSITIVE_INFINITY;
    const rankB = infoB.rank ?? Number.POSITIVE_INFINITY;
    if (rankA !== rankB) return rankA - rankB;

    return idA.localeCompare(idB);
  });
}

function findGraphRotationCandidate(
  brandId: string,
  currentSelectedSet: Set<string>,
  constraints: UserConstraints,
  snapshot: SnapshotData,
  catalog: CatalogLedger,
): {
  candidateBrand: BrandDef;
  coMentions: number;
  delta: number;
  savingsKrw: number;
} | null {
  const { brandById } = buildCatalogIndex(catalog);
  const brand = brandById[brandId];
  // 상위 AI 요금제를 기본 요금제와 번갈아 쓰는 것은 같은 급의 교대가 아니다.
  if (!brand || constraints.aiPlans?.[brandId]) return null;

  const cat = snapshot.categories?.[brand.genrankCategoryKey];
  if (!cat?.graph?.nodes || !cat?.graph?.edges) return null;

  const nodeById = new Map(cat.graph.nodes.map((n) => [n.id, n]));
  const currentOpt = optimizeBundle([brandId], constraints, catalog, snapshot)
    .optimalTotalKrw;

  const candidates: Array<{
    candidateBrand: BrandDef;
    coMentions: number;
    delta: number;
    savingsKrw: number;
  }> = [];

  for (const edge of cat.graph.edges) {
    const nodeA = nodeById.get(edge.a);
    const nodeB = nodeById.get(edge.b);
    if (!nodeA || !nodeB) continue;

    let otherSlug: string | null = null;
    if (nodeA.slug === brand.genrankSlug) otherSlug = nodeB.slug;
    else if (nodeB.slug === brand.genrankSlug) otherSlug = nodeA.slug;
    if (!otherSlug) continue;

    const other = catalog.brands.find(
      (b) =>
        b.genrankCategoryKey === brand.genrankCategoryKey &&
        b.genrankSlug === otherSlug &&
        b.uiCategory === brand.uiCategory &&
        b.id !== brandId &&
        !currentSelectedSet.has(b.id),
    );
    if (!other) continue;

    const otherOpt = optimizeBundle([other.id], constraints, catalog, snapshot)
      .optimalTotalKrw;
    const savingsKrw = currentOpt - otherOpt;
    const { delta } = getBrandRankInfo(other, snapshot);

    if (savingsKrw > 0 || delta > 0) {
      candidates.push({
        candidateBrand: other,
        coMentions: edge.answers,
        delta,
        savingsKrw,
      });
    }
  }

  candidates.sort(
    (a, b) =>
      b.savingsKrw - a.savingsKrw ||
      b.delta - a.delta ||
      b.coMentions - a.coMentions,
  );
  return candidates[0] ?? null;
}

function buildMonthPlan(args: {
  monthOffset: 0 | 1 | 2;
  startYm: { year: number; month: number };
  activeBrandIds: string[];
  pausedBrandIds: string[];
  constraints: UserConstraints;
  snapshot: SnapshotData;
  catalog: CatalogLedger;
  switchActions: RotationSwitchAction[];
}): RotationMonthPlan {
  const ym = addMonths(args.startYm, args.monthOffset);
  const optimalResult = optimizeBundle(
    args.activeBrandIds,
    args.constraints,
    args.catalog,
    args.snapshot,
  );
  return {
    monthOffset: args.monthOffset,
    year: ym.year,
    month: ym.month,
    label: formatMonthLabel(args.monthOffset, ym.year, ym.month),
    activeBrandIds: args.activeBrandIds,
    pausedBrandIds: args.pausedBrandIds,
    monthlyTotalKrw: optimalResult.optimalTotalKrw,
    optimalResult,
    switchActions: args.switchActions,
  };
}

export function buildRotationPlan(args: {
  selectedBrandIds: string[];
  constraints: UserConstraints;
  snapshot: SnapshotData;
  catalog?: CatalogLedger;
  billingDay?: number;
}): RotationPlan {
  const catalog = args.catalog ?? DEFAULT_CATALOG;
  const { brandById } = buildCatalogIndex(catalog);
  const { constraints, snapshot } = args;
  const referenceDate = constraints.referenceDate ?? '2026-12-30';
  const startYm = getStartYearMonth(referenceDate);
  const billingDay = Math.max(1, Math.min(31, Math.floor(args.billingDay ?? 25)));

  const validIds = Array.from(
    new Set(args.selectedBrandIds.filter((id) => Boolean(brandById[id]))),
  );
  const baseOptimal = optimizeBundle(validIds, constraints, catalog, snapshot);
  const simultaneous3MonthKrw = baseOptimal.optimalTotalKrw * 3;
  const sourceCategoryKeys = Array.from(
    new Set(validIds.map((id) => brandById[id].genrankCategoryKey)),
  );

  const buildFixedMonths = (reason: string): [RotationMonthPlan, RotationMonthPlan, RotationMonthPlan] => {
    const offsets: [0, 1, 2] = [0, 1, 2];
    return offsets.map((offset) =>
      buildMonthPlan({
        monthOffset: offset,
        startYm,
        activeBrandIds: validIds,
        pausedBrandIds: [],
        constraints,
        snapshot,
        catalog,
        switchActions: validIds.map((id) => ({
          kind: 'keep',
          brandId: id,
          brandName: brandById[id].name,
          reason,
          genrankUrl: genrankEntityUrl(brandById[id].genrankSlug),
        })),
      }),
    ) as [RotationMonthPlan, RotationMonthPlan, RotationMonthPlan];
  };

  if (validIds.length === 0) {
    return {
      mode: 'single-fixed',
      summaryText: '구독을 선택하면 GenRank 동반언급·만료일 기준 3개월 로테이션을 계산합니다.',
      months: buildFixedMonths('선택 없음'),
      deferredBrandIds: [],
      simultaneous3MonthKrw: 0,
      rotation3MonthKrw: 0,
      extra3MonthSavingsKrw: 0,
      billingDay,
      sourceCategoryKeys: [],
    };
  }

  // Priority 1: multi-pool (>= 2 selected brands in any single UI category)
  const groupedByCat = new Map<UiCategory, string[]>();
  for (const id of validIds) {
    const cat = brandById[id].uiCategory;
    const list = groupedByCat.get(cat) ?? [];
    list.push(id);
    groupedByCat.set(cat, list);
  }

  const multiCats = POOL_CATEGORIES.filter(
    (cat) => (groupedByCat.get(cat)?.length ?? 0) >= 2,
  );

  if (multiCats.length > 0) {
    const deferredSet = new Set<string>();
    const monthActives: [string[], string[], string[]] = [[], [], []];
    const monthPaused: [string[], string[], string[]] = [[], [], []];
    const monthActions: [
      RotationSwitchAction[],
      RotationSwitchAction[],
      RotationSwitchAction[],
    ] = [[], [], []];

    const fixedIds = validIds.filter((id) => !multiCats.includes(brandById[id].uiCategory));
    for (const offset of [0, 1, 2] as const) {
      monthActives[offset].push(...fixedIds);
    }

    for (const cat of multiCats) {
      const sortedPool = sortByRotationPriority(
        groupedByCat.get(cat) ?? [],
        constraints,
        snapshot,
        catalog,
        referenceDate,
      );

      for (const deferredId of sortedPool.slice(3)) {
        deferredSet.add(deferredId);
      }

      for (const offset of [0, 1, 2] as const) {
        const activeId = sortedPool[offset % Math.min(3, sortedPool.length)];
        monthActives[offset].push(activeId);
        const pausedIds = sortedPool.filter((id) => id !== activeId);
        monthPaused[offset].push(...pausedIds);

        const activeBrand = brandById[activeId];
        const exp = getEligibleExpiringOffer(
          activeId,
          constraints,
          catalog,
          referenceDate,
        );
        if (exp) {
          monthActions[offset].push({
            kind: 'expiry-alert',
            brandId: activeId,
            brandName: activeBrand.name,
            reason: `${exp.name} 만료 D-${exp.daysLeft} 우선 이용`,
            genrankUrl: genrankEntityUrl(activeBrand.genrankSlug),
          });
        } else {
          const info = getBrandRankInfo(activeBrand, snapshot);
          monthActions[offset].push({
            kind: offset === 0 ? 'start' : 'slot-switch',
            brandId: activeId,
            brandName: activeBrand.name,
            reason:
              info.delta > 0
                ? `주간 순위 ↑${info.delta} 상승 우선 편성`
                : `동일 분야 1슬롯 집중 이용`,
            genrankUrl: genrankEntityUrl(activeBrand.genrankSlug),
          });
        }

        for (const pid of pausedIds.slice(0, 2)) {
          monthActions[offset].push({
            kind: 'pause',
            brandId: pid,
            brandName: brandById[pid].name,
            reason: deferredSet.has(pid) ? '4개월 차 대기 슬롯' : '이번 달 일시 중지',
            genrankUrl: genrankEntityUrl(brandById[pid].genrankSlug),
          });
        }
      }
    }

    const candidateMonths = ([0, 1, 2] as const).map((offset) =>
      buildMonthPlan({
        monthOffset: offset,
        startYm,
        activeBrandIds: monthActives[offset],
        pausedBrandIds: monthPaused[offset],
        constraints,
        snapshot,
        catalog,
        switchActions: monthActions[offset],
      }),
    ) as [RotationMonthPlan, RotationMonthPlan, RotationMonthPlan];

    const rotation3MonthKrw = candidateMonths.reduce(
      (sum, m) => sum + m.monthlyTotalKrw,
      0,
    );

    if (rotation3MonthKrw >= simultaneous3MonthKrw) {
      return {
        mode: 'multi-pool',
        summaryText: '현재 조합은 동시 결합 유지가 로테이션보다 저렴합니다.',
        months: buildFixedMonths('동시 결합 유지 유리'),
        deferredBrandIds: [],
        simultaneous3MonthKrw,
        rotation3MonthKrw: simultaneous3MonthKrw,
        extra3MonthSavingsKrw: 0,
        billingDay,
        sourceCategoryKeys,
      };
    }

    const deferredBrandIds = Array.from(deferredSet);
    const extra3MonthSavingsKrw = simultaneous3MonthKrw - rotation3MonthKrw;
    const deferredNote =
      deferredBrandIds.length > 0
        ? ` (${deferredBrandIds.map((id) => brandById[id].name).join(', ')} 4개월 차 대기)`
        : '';

    return {
      mode: 'multi-pool',
      summaryText: `동일 분야를 월 1슬롯씩 교대하면 3개월 동안 ${extra3MonthSavingsKrw.toLocaleString('ko-KR')}원을 더 아낍니다.${deferredNote}`,
      months: candidateMonths,
      deferredBrandIds,
      simultaneous3MonthKrw,
      rotation3MonthKrw,
      extra3MonthSavingsKrw,
      billingDay,
      sourceCategoryKeys,
    };
  }

  // Priority 2: slot-conflict (netflix + spotify sharing naver-digital-slot)
  if (validIds.includes('netflix') && validIds.includes('spotify')) {
    const swaps = findSwapSuggestions(validIds, constraints, snapshot, catalog);
    const swapTip = swaps[0]
      ? ` · 보조 팁: ${swaps[0].fromBrandName} → ${swaps[0].toBrandName} 교체 시 추가 -${swaps[0].extraSavingsKrw.toLocaleString('ko-KR')}원/월`
      : '';

    const schedule: Array<{ activeSlot: 'netflix' | 'spotify'; pausedSlot: 'netflix' | 'spotify' }> = [
      { activeSlot: 'netflix', pausedSlot: 'spotify' },
      { activeSlot: 'spotify', pausedSlot: 'netflix' },
      { activeSlot: 'netflix', pausedSlot: 'spotify' },
    ];

    const months = schedule.map((slot, idx) => {
      const offset = idx as 0 | 1 | 2;
      const activeIds = validIds.filter((id) => id !== slot.pausedSlot);
      const actions: RotationSwitchAction[] = [
        {
          kind: offset === 0 ? 'start' : 'slot-switch',
          brandId: slot.activeSlot,
          brandName: brandById[slot.activeSlot].name,
          reason: `네이버 멤버십 슬롯 4,900원으로 ${brandById[slot.activeSlot].name} 활성`,
          genrankUrl: genrankEntityUrl(brandById[slot.activeSlot].genrankSlug),
        },
        {
          kind: 'pause',
          brandId: slot.pausedSlot,
          brandName: brandById[slot.pausedSlot].name,
          reason: '슬롯 충돌 구간 일시 중지 (추가구독 +5,900원 절감)',
          genrankUrl: genrankEntityUrl(brandById[slot.pausedSlot].genrankSlug),
        },
      ];
      return buildMonthPlan({
        monthOffset: offset,
        startYm,
        activeBrandIds: activeIds,
        pausedBrandIds: [slot.pausedSlot],
        constraints,
        snapshot,
        catalog,
        switchActions: actions,
      });
    }) as [RotationMonthPlan, RotationMonthPlan, RotationMonthPlan];

    const rotation3MonthKrw = months.reduce((sum, m) => sum + m.monthlyTotalKrw, 0);
    const extra3MonthSavingsKrw = Math.max(
      0,
      simultaneous3MonthKrw - rotation3MonthKrw,
    );

    return {
      mode: 'slot-conflict',
      summaryText: `네이버 디지털 슬롯에서 넷플릭스·Spotify를 격월 교대해 3개월 ${extra3MonthSavingsKrw.toLocaleString('ko-KR')}원을 더 아낍니다.${swapTip}`,
      months,
      deferredBrandIds: [],
      simultaneous3MonthKrw,
      rotation3MonthKrw,
      extra3MonthSavingsKrw,
      billingDay,
      sourceCategoryKeys,
    };
  }

  // Priority 3: graph-rotation (swap 1-2 eligible brands in month 2 using GenRank /graph co-mentions)
  const selectedSet = new Set(validIds);
  const rotationPick: Array<{
    fromId: string;
    toBrand: BrandDef;
    coMentions: number;
    delta: number;
    savingsKrw: number;
  }> = [];

  for (const id of validIds) {
    const brand = brandById[id];
    if (!POOL_CATEGORIES.includes(brand.uiCategory)) continue;
    const candidate = findGraphRotationCandidate(
      id,
      selectedSet,
      constraints,
      snapshot,
      catalog,
    );
    if (candidate) {
      rotationPick.push({
        fromId: id,
        toBrand: candidate.candidateBrand,
        coMentions: candidate.coMentions,
        delta: candidate.delta,
        savingsKrw: candidate.savingsKrw,
      });
    }
  }

  rotationPick.sort((a, b) => b.savingsKrw - a.savingsKrw || b.coMentions - a.coMentions);
  const chosenSwaps = rotationPick.slice(0, 1);

  if (chosenSwaps.length > 0) {
    const sw = chosenSwaps[0];
    const month2Ids = validIds.map((id) => (id === sw.fromId ? sw.toBrand.id : id));

    const months: [RotationMonthPlan, RotationMonthPlan, RotationMonthPlan] = [
      buildMonthPlan({
        monthOffset: 0,
        startYm,
        activeBrandIds: validIds,
        pausedBrandIds: [],
        constraints,
        snapshot,
        catalog,
        switchActions: [
          {
            kind: 'start',
            brandId: sw.fromId,
            brandName: brandById[sw.fromId].name,
            reason: '현재 선택 조합 유지',
            genrankUrl: genrankEntityUrl(brandById[sw.fromId].genrankSlug),
          },
        ],
      }),
      buildMonthPlan({
        monthOffset: 1,
        startYm,
        activeBrandIds: month2Ids,
        pausedBrandIds: [sw.fromId],
        constraints,
        snapshot,
        catalog,
        switchActions: [
          {
            kind: 'slot-switch',
            brandId: sw.toBrand.id,
            brandName: sw.toBrand.name,
            reason: `GenRank 동반언급 ${sw.coMentions}회 대안 체험${sw.savingsKrw > 0 ? ` (-${sw.savingsKrw.toLocaleString('ko-KR')}원)` : sw.delta > 0 ? ` (주간 ↑${sw.delta})` : ''}`,
            genrankUrl: genrankEntityUrl(sw.toBrand.genrankSlug),
          },
          {
            kind: 'pause',
            brandId: sw.fromId,
            brandName: brandById[sw.fromId].name,
            reason: '2개월 차 임시 쉬어가기',
            genrankUrl: genrankCategoryUrl(brandById[sw.fromId].genrankCategoryKey),
          },
        ],
      }),
      buildMonthPlan({
        monthOffset: 2,
        startYm,
        activeBrandIds: validIds,
        pausedBrandIds: [sw.toBrand.id],
        constraints,
        snapshot,
        catalog,
        switchActions: [
          {
            kind: 'start',
            brandId: sw.fromId,
            brandName: brandById[sw.fromId].name,
            reason: '원래 조합 복귀 및 주간 순위 재점검',
            genrankUrl: genrankEntityUrl(brandById[sw.fromId].genrankSlug),
          },
        ],
      }),
    ];

    const rotation3MonthKrw = months.reduce((sum, m) => sum + m.monthlyTotalKrw, 0);
    const extra3MonthSavingsKrw = Math.max(
      0,
      simultaneous3MonthKrw - rotation3MonthKrw,
    );

    return {
      mode: 'graph-rotation',
      summaryText: `2개월 차에 ${brandById[sw.fromId].name} 대신 동반언급 대안 ${sw.toBrand.name}(을)를 체험하면 3개월 ${extra3MonthSavingsKrw.toLocaleString('ko-KR')}원을 더 아낍니다.`,
      months,
      deferredBrandIds: [],
      simultaneous3MonthKrw,
      rotation3MonthKrw,
      extra3MonthSavingsKrw,
      billingDay,
      sourceCategoryKeys,
    };
  }

  return {
    mode: 'single-fixed',
    summaryText: '현재 조합은 단일 최저가 구간으로 월별 유지가 가장 유리합니다.',
    months: buildFixedMonths('현재 최저가 유지'),
    deferredBrandIds: [],
    simultaneous3MonthKrw,
    rotation3MonthKrw: simultaneous3MonthKrw,
    extra3MonthSavingsKrw: 0,
    billingDay,
    sourceCategoryKeys,
  };
}
