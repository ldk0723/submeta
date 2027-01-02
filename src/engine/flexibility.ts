import { DEFAULT_CATALOG, DEFAULT_FX_RATE } from './catalog';
import { getBrandDirectPriceKrw, optimizeBundle } from './optimizer';
import type {
  CatalogLedger,
  FlexibilityGrade,
  FlexibilityScore,
  SnapshotData,
  UserConstraints,
} from './types';

function toGrade(score: number): FlexibilityGrade {
  if (score >= 85) return 'S';
  if (score >= 72) return 'A';
  if (score >= 58) return 'B';
  if (score >= 44) return 'C';
  return 'D';
}

/**
 * 5축 구독 유연성 등급 (S~D, 100점 만점)
 * - 구조 축(60점): 경유 개방성(25) + 티어/해지 유연성(20) + 공식 공유/웹 결제(15)
 * - GenRank 실시간 축(40점): AI 6모델 합의·순위안정성(20) + AI #1 대비 실효 절감 갭(20)
 */
export function computeFlexibilityScores(
  snapshot: SnapshotData,
  partialConstraints?: Partial<UserConstraints>,
  catalog: CatalogLedger = DEFAULT_CATALOG,
): FlexibilityScore[] {
  const brands = catalog.brands;
  const constraints: UserConstraints = {
    carrier: partialConstraints?.carrier ?? 'MVNO',
    allowAds: partialConstraints?.allowAds ?? true,
    allowContract: partialConstraints?.allowContract ?? false,
    allowAnnual: partialConstraints?.allowAnnual ?? false,
    isStudent: partialConstraints?.isStudent ?? false,
    naverClub: partialConstraints?.naverClub ?? false,
    ownedMemberships: partialConstraints?.ownedMemberships ?? [],
    referenceDate:
      partialConstraints?.referenceDate ??
      new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10),
    fxRate: partialConstraints?.fxRate ?? DEFAULT_FX_RATE,
    uplusVip: partialConstraints?.uplusVip ?? false,
  };

  // Precompute each category's AI #1 direct price
  const rank1DirectPriceByCategory = new Map<string, number>();
  for (const brand of brands) {
    const cat = snapshot.categories[brand.genrankCategoryKey];
    const ranking = cat?.rankings.find((r) => r.rank === 1);
    if (ranking) {
      const rank1Brand = brands.find(
        (b) =>
          b.genrankCategoryKey === brand.genrankCategoryKey &&
          b.genrankSlug === ranking.slug,
      );
      if (rank1Brand) {
        rank1DirectPriceByCategory.set(
          brand.genrankCategoryKey,
          getBrandDirectPriceKrw(rank1Brand.id, constraints.fxRate, catalog),
        );
      }
    }
  }

  const scores: FlexibilityScore[] = brands.map((brand) => {
    const cat = snapshot.categories[brand.genrankCategoryKey];
    const ranking = cat?.rankings.find((r) => r.slug === brand.genrankSlug);
    const rank = ranking?.rank ?? null;
    const previousRank = ranking?.previous_rank ?? null;

    const matrixRow = cat?.matrix.rows.find((r) => r.slug === brand.genrankSlug);
    const totalModels =
      matrixRow?.cells.length || cat?.matrix.surfaces.length || 6;
    const supportedModels = matrixRow
      ? matrixRow.cells.filter((c) => c.mentions > 0).length
      : rank !== null && rank <= 5
        ? 4
        : 2;

    const rankDelta =
      rank !== null && previousRank !== null
        ? Math.abs(rank - previousRank)
        : 1;
    const stabilityPts = rankDelta <= 1 ? 6 : rankDelta <= 3 ? 4 : 2;
    const consensusPts = Math.round((supportedModels / totalModels) * 14);
    const aiConsensusStability = Math.min(20, consensusPts + stabilityPts);

    const directPriceKrw = getBrandDirectPriceKrw(
      brand.id,
      constraints.fxRate,
      catalog,
    );
    const bestPriceKrw = optimizeBundle(
      [brand.id],
      constraints,
      catalog,
    ).optimalTotalKrw;
    const categoryRank1Ref =
      rank1DirectPriceByCategory.get(brand.genrankCategoryKey) ??
      directPriceKrw;
    const savingsRateVsRank1 =
      categoryRank1Ref > 0
        ? (categoryRank1Ref - bestPriceKrw) / categoryRank1Ref
        : 0;
    const aiVsValueGap = Math.min(
      20,
      Math.round(Math.max(0, savingsRateVsRank1) * 40),
    );

    const { routeOpenness, tierAndFlexibility, legalSharingAndWeb } =
      brand.structuralFlex;
    const totalScore =
      routeOpenness +
      tierAndFlexibility +
      legalSharingAndWeb +
      aiConsensusStability +
      aiVsValueGap;

    return {
      brandId: brand.id,
      brandName: brand.name,
      uiCategory: brand.uiCategory,
      genrankCategoryKey: brand.genrankCategoryKey,
      genrankSlug: brand.genrankSlug,
      rank,
      previousRank,
      supportedModels,
      totalModels,
      routeOpenness,
      tierAndFlexibility,
      legalSharingAndWeb,
      aiConsensusStability,
      aiVsValueGap,
      totalScore,
      grade: toGrade(totalScore),
      bestPriceKrw,
      directPriceKrw,
      isInversionHighlight: false,
    };
  });

  // Detect category inversion: a rank 1-2 brand is rigid (C/D) while a rank 2-5 brand is flexible (S/A)
  const rigidCategories = new Set(
    scores
      .filter(
        (s) =>
          s.rank !== null &&
          s.rank <= 2 &&
          (s.grade === 'C' || s.grade === 'D'),
      )
      .map((s) => s.genrankCategoryKey),
  );

  for (const s of scores) {
    if (
      rigidCategories.has(s.genrankCategoryKey) &&
      s.rank !== null &&
      s.rank >= 2 &&
      s.rank <= 5 &&
      (s.grade === 'S' || s.grade === 'A')
    ) {
      s.isInversionHighlight = true;
    }
  }

  return scores;
}
