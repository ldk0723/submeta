import { applyAiPlans, findHigherPlan } from './aiPlans';
import { DEFAULT_CATALOG } from './catalog';
import { optimizeBundle } from './optimizer';
import type {
  AiPlanLevel,
  BrandDef,
  CatalogLedger,
  OptimizeResult,
  SnapshotData,
  UiCategory,
  UserConstraints,
} from './types';

export type BudgetCategory = Exclude<UiCategory, 'membership'>;

export interface BudgetRecommendation {
  badge: '고루 좋은 조합' | 'AI가 많이 추천' | '가장 싼 조합';
  brandIds: string[];
  brandNames: string[];
  result: OptimizeResult;
  leftoverKrw: number;
  aiScore: number;
  avgModelSupport: number;
}

export interface BudgetRecommendationOutput {
  recommendations: BudgetRecommendation[];
  cheapestFallback: {
    brandIds: string[];
    brandNames: string[];
    result: OptimizeResult;
    shortfallKrw: number;
  } | null;
}

function getBrandMetrics(
  brand: BrandDef,
  snapshot: SnapshotData | null,
): { aiScore: number; modelSupport: number } {
  if (!snapshot) return { aiScore: 50, modelSupport: 3 };
  const cat = snapshot.categories[brand.genrankCategoryKey];
  if (!cat) return { aiScore: 50, modelSupport: 3 };
  const ranking = cat.rankings.find((r) => r.slug === brand.genrankSlug);
  const matrixRow = cat.matrix.rows.find((r) => r.slug === brand.genrankSlug);
  const modelSupport = matrixRow
    ? matrixRow.cells.filter((c) => c.mentions > 0).length
    : 3;
  const rankPts = ranking ? Math.max(5, 35 - ranking.rank * 4) : 10;
  return { aiScore: rankPts + modelSupport * 8, modelSupport };
}

/**
 * 월 예산 안에서 카테고리당 최대 1종(membership 제외 — optimizeBundle이 자동 결합)을 뽑아
 * GenRank 인기/합의와 공식 최저가 기준 상위 3개 꿀조합을 추천한다.
 */
export function recommendByBudget(args: {
  budgetKrw: number;
  categories: BudgetCategory[];
  constraints: UserConstraints;
  snapshot: SnapshotData | null;
  catalog?: CatalogLedger;
  /** 비우면 월 3만원 안팎의 기본 AI 요금제로 찾는다. */
  aiLevel?: AiPlanLevel;
}): BudgetRecommendationOutput {
  const baseCatalog = args.catalog ?? DEFAULT_CATALOG;
  const { aiLevel } = args;
  const aiPlans = aiLevel
    ? Object.fromEntries(
        baseCatalog.brands
          .filter((brand) => brand.uiCategory === 'ai' && findHigherPlan(brand, aiLevel))
          .map((brand) => [brand.id, aiLevel]),
      )
    : undefined;
  const constraints: UserConstraints = { ...args.constraints, aiPlans };
  const catalog = applyAiPlans(baseCatalog, aiPlans);
  const brands = catalog.brands.filter(
    (brand) => !aiLevel || brand.uiCategory !== 'ai' || aiPlans?.[brand.id],
  );
  const cats = Array.from(new Set(args.categories)).filter(
    (c): c is BudgetCategory =>
      c === 'ai' || c === 'ott' || c === 'music' || c === 'reading',
  );
  if (cats.length === 0) {
    return { recommendations: [], cheapestFallback: null };
  }

  // Pick top 4 candidates per selected category (ranked by AI score + low direct price)
  const candidatesByCat: BrandDef[][] = cats.map((cat) => {
    const pool = brands.filter((b) => b.uiCategory === cat);
    return pool
      .map((b) => ({
        brand: b,
        metric: getBrandMetrics(b, args.snapshot),
      }))
      .sort(
        (a, b) =>
          b.metric.aiScore - a.metric.aiScore ||
          a.brand.directPriceKrw - b.brand.directPriceKrw,
      )
      .slice(0, 4)
      .map((x) => x.brand);
  });

  // Also include the single cheapest brand per category if not in top 4
  candidatesByCat.forEach((arr, idx) => {
    const cheapest = [...brands]
      .filter((b) => b.uiCategory === cats[idx])
      .sort((a, b) => a.directPriceKrw - b.directPriceKrw)[0];
    if (cheapest && !arr.some((b) => b.id === cheapest.id)) {
      arr.push(cheapest);
    }
  });

  // Generate Cartesian combinations (at most 1 brand per toggled category), bounded cleanly
  let combos: BrandDef[][] = [[]];
  for (const catPool of candidatesByCat) {
    const next: BrandDef[][] = [];
    for (const prefix of combos) {
      for (const brand of catPool) {
        if (next.length >= 160) break;
        next.push([...prefix, brand]);
      }
      if (next.length >= 160) break;
    }
    combos = next;
  }

  interface Evaluated {
    brandIds: string[];
    brandNames: string[];
    result: OptimizeResult;
    leftoverKrw: number;
    aiScore: number;
    avgModelSupport: number;
    balanceScore: number;
  }

  const evaluated: Evaluated[] = combos.map((brands) => {
    const brandIds = brands.map((b) => b.id);
    const result = optimizeBundle(brandIds, constraints, baseCatalog);
    const metrics = brands.map((b) => getBrandMetrics(b, args.snapshot));
    const aiScore = metrics.reduce((s, m) => s + m.aiScore, 0);
    const avgModelSupport =
      Math.round(
        (metrics.reduce((s, m) => s + m.modelSupport, 0) / metrics.length) * 10,
      ) / 10;
    const leftoverKrw = args.budgetKrw - result.optimalTotalKrw;
    const savingsBonus = Math.min(40, Math.round(result.savingsRatePct * 0.8));
    // 인기도와 할인율에서 가격만큼 뺀다. 한도를 올려도 더 비싼 조합이 1순위가 되지 않는다.
    const balanceScore = aiScore + savingsBonus - result.optimalTotalKrw / 2500;
    return {
      brandIds,
      brandNames: brands.map((b) => b.name),
      result,
      leftoverKrw,
      aiScore,
      avgModelSupport,
      balanceScore,
    };
  });

  const withinBudget = evaluated.filter((e) => e.result.optimalTotalKrw <= args.budgetKrw);
  if (withinBudget.length === 0) {
    const cheapest = [...evaluated].sort(
      (a, b) => a.result.optimalTotalKrw - b.result.optimalTotalKrw,
    )[0];
    return {
      recommendations: [],
      cheapestFallback: cheapest
        ? {
            brandIds: cheapest.brandIds,
            brandNames: cheapest.brandNames,
            result: cheapest.result,
            shortfallKrw: Math.max(
              0,
              cheapest.result.optimalTotalKrw - args.budgetKrw,
            ),
          }
        : null,
    };
  }

  const picked: BudgetRecommendation[] = [];
  const usedKeys = new Set<string>();
  const keyOf = (e: Evaluated) => [...e.brandIds].sort().join(',');

  const takeBest = (
    badge: BudgetRecommendation['badge'],
    sorter: (a: Evaluated, b: Evaluated) => number,
  ) => {
    const sorted = [...withinBudget].sort(sorter);
    const pick = sorted.find((e) => !usedKeys.has(keyOf(e)));
    if (pick) {
      usedKeys.add(keyOf(pick));
      picked.push({
        badge,
        brandIds: pick.brandIds,
        brandNames: pick.brandNames,
        result: pick.result,
        leftoverKrw: pick.leftoverKrw,
        aiScore: pick.aiScore,
        avgModelSupport: pick.avgModelSupport,
      });
    }
  };

  takeBest('고루 좋은 조합', (a, b) => b.balanceScore - a.balanceScore);
  takeBest('AI가 많이 추천', (a, b) => b.aiScore - a.aiScore || a.result.optimalTotalKrw - b.result.optimalTotalKrw);
  takeBest('가장 싼 조합', (a, b) => a.result.optimalTotalKrw - b.result.optimalTotalKrw || b.aiScore - a.aiScore);

  return { recommendations: picked, cheapestFallback: null };
}
