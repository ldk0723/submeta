import { DEFAULT_CATALOG } from './catalog';
import { buildCatalogIndex } from './catalogSchema';
import { getBrandDirectPriceKrw } from './optimizer';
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
  stampLabel: string;
  summary: string;
}

export interface RedPenDiagnosis {
  bundleMissTaxKrw: number;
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

function allocateOptimalByBrand(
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
      title: '통행세 껍질 과다감자',
      stampLabel: '인앱 껍질',
      summary: '웹 결제 대신 앱스토어 인앱 결제로 매달 추가 수수료를 내고 있습니다.',
    };
  }
  if (args.selectedOttCount >= 3) {
    return {
      code: 'ott-stacker',
      title: 'OTT 겹껍질 왕감자',
      stampLabel: '중복 껍질',
      summary: 'OTT 3종 이상을 한 달에 동시 결제 중이라 결합·로테이션 절감 폭이 큽니다.',
    };
  }
  if (
    args.bundleMissTaxKrw >= 5000 &&
    args.bundleMissTaxKrw >= args.aiPopularityTaxKrw
  ) {
    return {
      code: 'bundle-missed',
      title: '결합 껍질 두꺼운 감자',
      stampLabel: '결합 껍질',
      summary: '공식 결합·멤버십 슬롯을 쓰지 않아 매달 정가를 더 내고 있습니다.',
    };
  }
  if (args.aiPopularityTaxKrw >= 5000) {
    return {
      code: 'ai-rank1-payer',
      title: 'AI 1위 껍질감자',
      stampLabel: '인기 껍질',
      summary: '동급 대안 1건만 바꿔도 매달 큰 금액을 추가로 아낄 수 있습니다.',
    };
  }
  return {
    code: 'saver-top',
    title: '매끈한 알감자',
    stampLabel: '알감자 완성',
    summary: '현재 조합은 공식 최저가에 가깝습니다. 주간 변동과 만료일만 점검하세요.',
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
  const totalWithSwapCutKrw = totalHeadlineCutKrw + aiPopularityTaxKrw;

  const persona = classifyPersona({
    confirmedAppStoreTaxKrw,
    selectedOttCount,
    bundleMissTaxKrw,
    aiPopularityTaxKrw,
  });

  return {
    bundleMissTaxKrw,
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
