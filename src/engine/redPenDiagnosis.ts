import { DEFAULT_CATALOG } from './catalog';
import { buildCatalogIndex } from './catalogSchema';
import { getBrandDirectPriceKrw } from './optimizer';
import { getLowerTierLabel } from './savingsSplit';
import type {
  AiPlans,
  CatalogLedger,
  OptimizeResult,
  SnapshotData,
  SwapSuggestion,
} from './types';

export type TaxLineStatus = 'bundle-saved' | 'swap-hint' | 'ios-extra' | 'optimal';

export interface RedPenLineItem {
  brandId: string;
  brandName: string;
  paidKrw: number;
  optimalAllocatedKrw: number;
  deltaKrw: number;
  status: TaxLineStatus;
  isIosDetected: boolean;
  /** 추천 경로에서 정가 기준보다 낮아지는 요금제 이름 */
  lowerTierLabel: string | null;
  genrankRank: number | null;
  genrankSlug: string;
}

export interface PersonaStamp {
  code:
    | 'appstore-donor'
    | 'ott-stacker'
    | 'ai-rank1-payer'
    | 'bundle-missed'
    | 'saver-top';
  title: string;
  summary: string;
}

export interface RedPenDiagnosis {
  /** 앱스토어 수수료를 뺀 절감액. lowerTierCutKrw를 포함한다. */
  bundleMissTaxKrw: number;
  /** 그중 광고형·베이직 등 낮은 요금제로 바꿔서 생긴 금액 */
  lowerTierCutKrw: number;
  aiPopularityTaxKrw: number;
  confirmedAppStoreTaxKrw: number;
  potentialAppStoreTaxKrw: number;
  originalPaidTotalKrw: number;
  optimalTotalKrw: number;
  afterSwapTotalKrw: number;
  totalHeadlineCutKrw: number;
  totalWithSwapCutKrw: number;
  lineItems: RedPenLineItem[];
  persona: PersonaStamp;
}

export interface AppliedSwapRecord {
  fromBrandName: string;
  toBrandName: string;
  extraSavingsKrw: number;
}

export interface SwapBaselineSnapshot {
  brandIds: string[];
  originalPaidTotalKrw: number;
  directTotalKrw: number;
  optimalBeforeSwapKrw: number;
  swapsApplied: AppliedSwapRecord[];
  aiPlans?: AiPlans;
}

export interface LockedSavingsView {
  hasSwapBaseline: boolean;
  anchorOriginalKrw: number;
  currentDirectKrw: number;
  currentOptimalKrw: number;
  totalSavingsVsAnchorKrw: number;
  annualSavingsVsAnchorKrw: number;
  swapExtraSavingsKrw: number;
  baselineShiftKrw: number;
  swapsApplied: AppliedSwapRecord[];
}

export function computeLockedSavingsView(
  diagnosis: RedPenDiagnosis,
  result: OptimizeResult,
  baseline: SwapBaselineSnapshot | null | undefined,
): LockedSavingsView {
  if (!baseline) {
    return {
      hasSwapBaseline: false,
      anchorOriginalKrw: diagnosis.originalPaidTotalKrw,
      currentDirectKrw: diagnosis.originalPaidTotalKrw,
      currentOptimalKrw: diagnosis.optimalTotalKrw,
      totalSavingsVsAnchorKrw: diagnosis.totalHeadlineCutKrw,
      annualSavingsVsAnchorKrw: diagnosis.totalHeadlineCutKrw * 12,
      swapExtraSavingsKrw: 0,
      baselineShiftKrw: 0,
      swapsApplied: [],
    };
  }

  const totalSavingsVsAnchorKrw = Math.max(
    0,
    baseline.originalPaidTotalKrw - result.optimalTotalKrw,
  );
  return {
    hasSwapBaseline: true,
    anchorOriginalKrw: baseline.originalPaidTotalKrw,
    currentDirectKrw: diagnosis.originalPaidTotalKrw,
    currentOptimalKrw: result.optimalTotalKrw,
    totalSavingsVsAnchorKrw,
    annualSavingsVsAnchorKrw: totalSavingsVsAnchorKrw * 12,
    swapExtraSavingsKrw: Math.max(
      0,
      baseline.optimalBeforeSwapKrw - result.optimalTotalKrw,
    ),
    baselineShiftKrw:
      baseline.originalPaidTotalKrw - diagnosis.originalPaidTotalKrw,
    swapsApplied: baseline.swapsApplied,
  };
}

/** 묶음 상품 값을 정가 비율로 나눠 구독마다 얼마인지 정한다. 합은 언제나 결제 금액과 같다. */
export function allocateOptimalByBrand(
  result: OptimizeResult,
  paidByBrand: Map<string, number>,
): Map<string, number> {
  const allocated = new Map<string, number>();
  for (const id of result.selectedBrandIds) {
    allocated.set(id, 0);
  }

  for (const resolved of result.chosenOffers) {
    const covered = resolved.coveredBrands.filter((id) => allocated.has(id));
    if (covered.length === 0) continue;
    if (covered.length === 1) {
      const id = covered[0];
      allocated.set(id, (allocated.get(id) ?? 0) + resolved.effectivePriceKrw);
      continue;
    }

    const weights = covered.map((id) =>
      Math.max(1, paidByBrand.get(id) ?? 0),
    );
    const weightSum = weights.reduce((sum, w) => sum + w, 0);
    let distributed = 0;

    covered.forEach((id, idx) => {
      if (idx === covered.length - 1) {
        const remainder = resolved.effectivePriceKrw - distributed;
        allocated.set(id, (allocated.get(id) ?? 0) + remainder);
      } else {
        const share = Math.round(
          (resolved.effectivePriceKrw * weights[idx]) / weightSum,
        );
        distributed += share;
        allocated.set(id, (allocated.get(id) ?? 0) + share);
      }
    });
  }

  // Guard against any residual rounding mismatch against optimalTotalKrw
  const currentSum = Array.from(allocated.values()).reduce((s, v) => s + v, 0);
  const diff = result.optimalTotalKrw - currentSum;
  if (diff !== 0 && result.selectedBrandIds.length > 0) {
    const lastId = result.selectedBrandIds[result.selectedBrandIds.length - 1];
    allocated.set(lastId, (allocated.get(lastId) ?? 0) + diff);
  }

  return allocated;
}

function classifyPersona(args: {
  confirmedAppStoreTaxKrw: number;
  selectedOttCount: number;
  bundleMissTaxKrw: number;
  aiPopularityTaxKrw: number;
}): PersonaStamp {
  if (args.confirmedAppStoreTaxKrw >= 3000) {
    return {
      code: 'appstore-donor',
      title: '앱스토어 수수료 내는 감자',
      summary: '앱스토어로 결제해서 웹보다 매달 더 내고 있어요.',
    };
  }
  if (args.selectedOttCount >= 3) {
    return {
      code: 'ott-stacker',
      title: 'OTT 부자 감자',
      summary: 'OTT를 세 개 넘게 한꺼번에 내고 있어요. 한 달씩 번갈아 보면 더 아껴요.',
    };
  }
  if (
    args.bundleMissTaxKrw >= 5000 &&
    args.bundleMissTaxKrw >= args.aiPopularityTaxKrw
  ) {
    return {
      code: 'bundle-missed',
      title: '할인 놓친 감자',
      summary: '공식 결합 할인을 쓰지 않아 매달 정가를 내고 있어요.',
    };
  }
  if (args.aiPopularityTaxKrw >= 5000) {
    return {
      code: 'ai-rank1-payer',
      title: '갈아타면 가벼운 감자',
      summary: '비슷한 구독 하나만 바꿔도 매달 더 아낄 수 있어요.',
    };
  }
  return {
    code: 'saver-top',
    title: '매끈한 알감자',
    summary: '이미 공식 최저가에 가까워요. 순위와 할인 종료일만 확인하세요.',
  };
}

export function buildRedPenDiagnosis(args: {
  result: OptimizeResult;
  swaps: SwapSuggestion[];
  detectedIosBrandIds: string[];
  pastedAmountsByBrand?: Record<string, number>;
  snapshot: SnapshotData;
  catalog?: CatalogLedger;
  fxRate: number;
}): RedPenDiagnosis {
  const catalog = args.catalog ?? DEFAULT_CATALOG;
  const { brandById } = buildCatalogIndex(catalog);
  const { result, swaps, fxRate, snapshot } = args;
  const iosSet = new Set(args.detectedIosBrandIds);
  const topSwapFromId = swaps[0]?.fromBrandId ?? null;

  // 명세서에서 읽은 금액이 있으면 그 금액이 실제 지출이다. 없으면 정가(iOS는 인앱 정가)로 본다.
  const paidByBrand = new Map(
    result.selectedBrandIds.map((id) => {
      const directPriceKrw = getBrandDirectPriceKrw(id, fxRate, catalog);
      const listedKrw = iosSet.has(id)
        ? Math.max(directPriceKrw, brandById[id]?.iosPriceKrw ?? 0)
        : directPriceKrw;
      return [id, args.pastedAmountsByBrand?.[id] ?? listedKrw] as const;
    }),
  );
  const allocatedMap = allocateOptimalByBrand(result, paidByBrand);

  let confirmedAppStoreTaxKrw = 0;
  let potentialAppStoreTaxKrw = 0;
  let lowerTierCutKrw = 0;
  let selectedOttCount = 0;
  const lineItems: RedPenLineItem[] = [];

  for (const brandId of result.selectedBrandIds) {
    const brand = brandById[brandId];
    if (!brand) continue;
    if (brand.uiCategory === 'ott') {
      selectedOttCount += 1;
    }

    const directPriceKrw = getBrandDirectPriceKrw(brandId, fxRate, catalog);
    const isIosDetected = iosSet.has(brandId);
    const paidKrw = paidByBrand.get(brandId) ?? directPriceKrw;

    if (isIosDetected) {
      confirmedAppStoreTaxKrw += Math.max(0, paidKrw - directPriceKrw);
    } else if (brand.iosPriceKrw !== undefined && brand.iosPriceKrw > directPriceKrw) {
      potentialAppStoreTaxKrw += brand.iosPriceKrw - directPriceKrw;
    }

    const chosen = result.chosenOffers.find((item) => item.coveredBrands.includes(brandId));
    const lowerTierLabel = chosen ? getLowerTierLabel(chosen.offer, brand) : null;
    if (!chosen?.offer.isCurrentPayment) {
      // 정가보다 비싼 요금제를 쓰고 있었다면, 정가까지 내려오는 금액도 요금제를 낮춘 몫이다.
      if (!isIosDetected) lowerTierCutKrw += Math.max(0, paidKrw - directPriceKrw);
      if (lowerTierLabel && brand.lowerTier) {
        lowerTierCutKrw += Math.max(
          0,
          Math.min(paidKrw, directPriceKrw) - brand.lowerTier.priceKrw,
        );
      }
    }

    const optimalAllocatedKrw = allocatedMap.get(brandId) ?? 0;
    const deltaKrw = Math.max(0, paidKrw - optimalAllocatedKrw);
    const ranking = snapshot.categories?.[brand.genrankCategoryKey]?.rankings?.find(
      (r) => r.slug === brand.genrankSlug,
    );

    let status: TaxLineStatus = 'optimal';
    if (isIosDetected && paidKrw > directPriceKrw) {
      status = 'ios-extra';
    } else if (deltaKrw > 0) {
      status = 'bundle-saved';
    } else if (topSwapFromId === brandId) {
      status = 'swap-hint';
    }

    lineItems.push({
      brandId,
      brandName: brand.name,
      paidKrw,
      optimalAllocatedKrw,
      deltaKrw,
      status,
      isIosDetected,
      lowerTierLabel,
      genrankRank: ranking?.rank ?? null,
      genrankSlug: brand.genrankSlug,
    });
  }

  const aiPopularityTaxKrw = swaps[0]?.extraSavingsKrw ?? 0;
  const originalPaidTotalKrw = lineItems.reduce((sum, item) => sum + item.paidKrw, 0);
  const optimalTotalKrw = result.optimalTotalKrw;
  const afterSwapTotalKrw = swaps[0]?.afterTotalKrw ?? optimalTotalKrw;
  const totalHeadlineCutKrw = Math.max(0, originalPaidTotalKrw - optimalTotalKrw);
  const bundleMissTaxKrw = Math.max(0, totalHeadlineCutKrw - confirmedAppStoreTaxKrw);
  lowerTierCutKrw = Math.min(lowerTierCutKrw, bundleMissTaxKrw);
  const totalWithSwapCutKrw = totalHeadlineCutKrw + aiPopularityTaxKrw;

  const persona = classifyPersona({
    confirmedAppStoreTaxKrw,
    selectedOttCount,
    bundleMissTaxKrw,
    aiPopularityTaxKrw,
  });

  return {
    bundleMissTaxKrw,
    lowerTierCutKrw,
    aiPopularityTaxKrw,
    confirmedAppStoreTaxKrw,
    potentialAppStoreTaxKrw,
    originalPaidTotalKrw,
    optimalTotalKrw,
    afterSwapTotalKrw,
    totalHeadlineCutKrw,
    totalWithSwapCutKrw,
    lineItems,
    persona,
  };
}
