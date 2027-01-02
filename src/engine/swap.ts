import { DEFAULT_CATALOG } from './catalog';
import { findHigherPlan } from './aiPlans';
import { buildCatalogIndex } from './catalogSchema';
import { optimizeBundle } from './optimizer';
import type {
  BrandDef,
  CatalogLedger,
  SnapshotData,
  SwapSuggestion,
  UserConstraints,
} from './types';

function getBrandIdBySlug(
  brands: BrandDef[],
  categoryKey: string,
  slug: string,
): string | undefined {
  return brands.find(
    (b) => b.genrankCategoryKey === categoryKey && b.genrankSlug === slug,
  )?.id;
}

function getModelSupport(
  snapshot: SnapshotData,
  categoryKey: keyof SnapshotData['categories'],
  slug: string,
): { supported: number; total: number } {
  const cat = snapshot.categories[categoryKey];
  if (!cat) return { supported: 0, total: 6 };
  const row = cat.matrix.rows.find((r) => r.slug === slug);
  if (!row) {
    return {
      supported: 0,
      total: cat.matrix.surfaces.length || 6,
    };
  }
  const supported = row.cells.filter((c) => c.mentions > 0).length;
  return {
    supported,
    total: row.cells.length || cat.matrix.surfaces.length || 6,
  };
}

/**
 * GenRank /graph 동반언급 엣지(UUID 기반 node.id 매핑) + /matrix 6모델 지지 수를 활용해
 * '하나만 바꿔도 더 싼' 동급 대안 상위 3건을 추천한다.
 */
export function findSwapSuggestions(
  brandIds: string[],
  constraints: UserConstraints,
  snapshot: SnapshotData,
  catalog: CatalogLedger = DEFAULT_CATALOG,
): SwapSuggestion[] {
  const { brandById } = buildCatalogIndex(catalog);
  const selected = Array.from(
    new Set(brandIds.filter((id) => Boolean(brandById[id]))),
  );
  if (selected.length === 0) return [];

  const baseline = optimizeBundle(selected, constraints, catalog);
  const suggestions: SwapSuggestion[] = [];
  const seenPairs = new Set<string>();

  for (const fromId of selected) {
    const fromBrand = brandById[fromId];
    if (!fromBrand) continue;

    const cat = snapshot.categories[fromBrand.genrankCategoryKey];
    if (!cat) continue;

    // Crucial live API quirk: edge.a and edge.b are entity UUIDs matching node.id, NOT slugs.
    const nodeById = new Map(cat.graph.nodes.map((n) => [n.id, n]));
    const fromNode = cat.graph.nodes.find((n) => n.slug === fromBrand.genrankSlug);
    if (!fromNode) continue;

    const fromRank =
      cat.rankings.find((r) => r.slug === fromBrand.genrankSlug)?.rank ??
      fromNode.rank;
    const fromMatrix = getModelSupport(
      snapshot,
      fromBrand.genrankCategoryKey,
      fromBrand.genrankSlug,
    );

    for (const edge of cat.graph.edges) {
      if (edge.answers < 20) continue;

      let otherUuid: string | null = null;
      if (edge.a === fromNode.id) otherUuid = edge.b;
      else if (edge.b === fromNode.id) otherUuid = edge.a;
      if (!otherUuid) continue;

      const toNode = nodeById.get(otherUuid);
      if (!toNode) continue;

      const toRank =
        cat.rankings.find((r) => r.slug === toNode.slug)?.rank ?? toNode.rank;
      if (toRank > 5) continue;

      const toBrandId = getBrandIdBySlug(
        catalog.brands,
        fromBrand.genrankCategoryKey,
        toNode.slug,
      );
      if (!toBrandId || toBrandId === fromId || selected.includes(toBrandId)) {
        continue;
      }

      const pairKey = `${fromId}->${toBrandId}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      // 상위 요금제는 같은 급의 상위 요금제하고만 비교한다.
      const { [fromId]: level, ...otherPlans } = constraints.aiPlans ?? {};
      if (level && !findHigherPlan(brandById[toBrandId], level)) continue;
      const { [toBrandId]: _unused, ...keptPlans } = otherPlans;
      const nextAiPlans = level ? { ...keptPlans, [toBrandId]: level } : keptPlans;

      const nextBrandIds = selected.map((id) =>
        id === fromId ? toBrandId : id,
      );
      const after = optimizeBundle(
        nextBrandIds,
        { ...constraints, aiPlans: nextAiPlans },
        catalog,
      );
      const extraSavingsKrw =
        baseline.optimalTotalKrw - after.optimalTotalKrw;
      if (extraSavingsKrw <= 0) continue;

      const toBrand = brandById[toBrandId];
      const toMatrix = getModelSupport(
        snapshot,
        fromBrand.genrankCategoryKey,
        toNode.slug,
      );
      const unlockedOffer =
        after.chosenOffers.find((o) =>
          o.coveredBrands.includes(toBrandId),
        )?.offer.name ?? `${toBrand.name} 공식 홈페이지 결제`;

      suggestions.push({
        fromBrandId: fromId,
        fromBrandName: fromBrand.name,
        fromRank,
        fromModelSupport: fromMatrix.supported,
        toBrandId,
        toBrandName: toBrand.name,
        toRank,
        toModelSupport: toMatrix.supported,
        modelCount: Math.max(fromMatrix.total, toMatrix.total, 6),
        coMentionAnswers: edge.answers,
        categoryKey: fromBrand.genrankCategoryKey,
        beforeTotalKrw: baseline.optimalTotalKrw,
        afterTotalKrw: after.optimalTotalKrw,
        extraSavingsKrw,
        unlockedOfferName: unlockedOffer,
        nextBrandIds,
        nextAiPlans,
      });
    }
  }

  return suggestions
    .sort((a, b) => b.extraSavingsKrw - a.extraSavingsKrw)
    .slice(0, 3);
}
