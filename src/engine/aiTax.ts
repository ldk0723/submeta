import { DEFAULT_CATALOG, DEFAULT_FX_RATE } from './catalog';
import { buildCatalogIndex } from './catalogSchema';
import { getBrandDirectPriceKrw, optimizeBundle } from './optimizer';
import { findSwapSuggestions } from './swap';
import type {
  CatalogLedger,
  GenRankCategoryKey,
  OptimizeResult,
  SnapshotData,
  SwapSuggestion,
  UiCategory,
  UserConstraints,
} from './types';

export const GENRANK_BASE_URL = 'https://www.genrank.com/ko-kr';

const ALL_UI_CATEGORIES: UiCategory[] = [
  'ott',
  'music',
  'reading',
  'ai',
  'membership',
];

const CORE_UI_CATEGORIES: UiCategory[] = ['ai', 'ott', 'music', 'reading'];

const MODEL_SURFACE_LABELS: Record<string, string> = {
  'openai/gpt-6-luna': 'GPT',
  'anthropic/claude-haiku-5.5': 'Claude',
  'google/gemini-3.5-flash-lite': 'Gemini',
  'serpapi/google-ai-overview': 'Google AI 요약',
  'serpapi/naver-ai-overview': '네이버 AI 요약',
  'serpapi/naver-ai-mode': '네이버 AI 모드',
};

export interface AiModelPick {
  uiCategory: UiCategory;
  brandId: string;
  brandName: string;
  genrankSlug: string;
  rank: number | null;
  mentions: number | null;
  trials: number | null;
  directPriceKrw: number;
  iosPriceKrw: number;
}

export interface AiModelProfile {
  id: string;
  label: string;
  modelId: string | null;
  picks: AiModelPick[];
  brandIds: string[];
  directTotalKrw: number;
  iosTotalKrw: number;
  optimalResult: OptimizeResult;
  topSwap: SwapSuggestion | null;
  afterSwapTotalKrw: number;
  monthlyAiTaxKrw: number;
  monthlyAiTaxWithSwapKrw: number;
  annualAiTaxWithSwapKrw: number;
}

export interface ModelGapItem {
  brandId: string;
  brandName: string;
  genrankSlug: string;
  genrankCategoryKey: GenRankCategoryKey;
  rank: number | null;
  spreadPctPoint: number;
  maxModelId: string;
  maxModelLabel: string;
  maxMentions: number;
  maxTrials: number;
  maxPct: number;
  minModelId: string;
  minModelLabel: string;
  minMentions: number;
  minTrials: number;
  minPct: number;
}

export interface GenRankDiscoverySet {
  consensus: AiModelProfile;
  nonMembershipAudit: {
    totalResponses: number;
    officialMentions: number;
    officialRatePct: number;
    inAppWarningMentions: number;
    priceMentions: number;
    sampleQuestionSlugs: string[];
  };
  globalAudit: SnapshotData['globalAudit'];
  modelDisagreements: ModelGapItem[];
}

export interface WeeklyMover {
  brandId: string;
  brandName: string;
  genrankSlug: string;
  genrankCategoryKey: GenRankCategoryKey;
  uiCategory: UiCategory;
  previousRank: number;
  rank: number;
  delta: number;
}

export function genrankCategoryUrl(categoryKey: GenRankCategoryKey): string {
  return `${GENRANK_BASE_URL}/c/${encodeURIComponent(categoryKey)}`;
}

export function genrankEntityUrl(genrankSlug: string): string {
  return `${GENRANK_BASE_URL}/e/${encodeURIComponent(genrankSlug)}`;
}

export function genrankQuestionUrl(questionSlug: string): string {
  return `${GENRANK_BASE_URL}/q/${encodeURIComponent(questionSlug)}`;
}

export function formatModelSurfaceLabel(modelId: string): string {
  const mapped = MODEL_SURFACE_LABELS[modelId];
  if (mapped) return mapped;
  const trimmed = modelId.trim();
  if (!trimmed) return 'AI';
  const segments = trimmed.split('/').filter(Boolean);
  return segments[segments.length - 1] ?? trimmed;
}

export function getDynamicAiRank1ByCategory(
  snapshot: SnapshotData,
  catalog: CatalogLedger = DEFAULT_CATALOG,
): Partial<Record<UiCategory, string>> {
  const result: Partial<Record<UiCategory, string>> = {};
  for (const uiCategory of ALL_UI_CATEGORIES) {
    let bestId: string | undefined;
    let bestRank = Number.POSITIVE_INFINITY;
    for (const brand of catalog.brands) {
      if (brand.uiCategory !== uiCategory) continue;
      const rankings = snapshot.categories?.[brand.genrankCategoryKey]?.rankings;
      if (!rankings) continue;
      const match = rankings.find((r) => r.slug === brand.genrankSlug);
      if (match && Number.isFinite(match.rank) && match.rank < bestRank) {
        bestRank = match.rank;
        bestId = brand.id;
      }
    }
    if (bestId) {
      result[uiCategory] = bestId;
    }
  }
  return result;
}

export function getDefaultConsensusBrandIds(
  snapshot: SnapshotData | null,
  catalog: CatalogLedger = DEFAULT_CATALOG,
): string[] {
  if (snapshot) {
    const rank1ByCategory = getDynamicAiRank1ByCategory(snapshot, catalog);
    const fromSnapshot = CORE_UI_CATEGORIES.map(
      (cat) => rank1ByCategory[cat],
    ).filter((id): id is string => Boolean(id));
    if (fromSnapshot.length > 0) {
      return fromSnapshot;
    }
  }
  return CORE_UI_CATEGORIES.map(
    (cat) => catalog.brands.find((b) => b.uiCategory === cat)?.id,
  ).filter((id): id is string => Boolean(id));
}

function buildProfile(
  params: {
    id: string;
    label: string;
    modelId: string | null;
    picks: AiModelPick[];
  },
  snapshot: SnapshotData,
  constraints: UserConstraints,
  catalog: CatalogLedger,
): AiModelProfile {
  const brandIds = params.picks.map((p) => p.brandId);
  const optimalResult = optimizeBundle(
    brandIds,
    constraints,
    catalog,
    snapshot,
  );
  const directTotalKrw = optimalResult.directTotalKrw;
  const iosTotalKrw = params.picks.reduce((sum, p) => sum + p.iosPriceKrw, 0);
  const swaps =
    brandIds.length > 0
      ? findSwapSuggestions(brandIds, constraints, snapshot, catalog)
      : [];
  const topSwap = swaps[0] ?? null;
  const afterSwapTotalKrw = topSwap
    ? topSwap.afterTotalKrw
    : optimalResult.optimalTotalKrw;
  const monthlyAiTaxKrw = Math.max(
    0,
    directTotalKrw - optimalResult.optimalTotalKrw,
  );
  const monthlyAiTaxWithSwapKrw = Math.max(
    0,
    directTotalKrw - afterSwapTotalKrw,
  );

  return {
    id: params.id,
    label: params.label,
    modelId: params.modelId,
    picks: params.picks,
    brandIds,
    directTotalKrw,
    iosTotalKrw,
    optimalResult,
    topSwap,
    afterSwapTotalKrw,
    monthlyAiTaxKrw,
    monthlyAiTaxWithSwapKrw,
    annualAiTaxWithSwapKrw: monthlyAiTaxWithSwapKrw * 12,
  };
}

function collectSurfaceIds(
  snapshot: SnapshotData,
  catalog: CatalogLedger,
): string[] {
  const surfaces: string[] = [];
  const seen = new Set<string>();
  const add = (id: string) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    surfaces.push(id);
  };

  for (const uiCategory of CORE_UI_CATEGORIES) {
    const sampleBrand = catalog.brands.find((b) => b.uiCategory === uiCategory);
    if (!sampleBrand) continue;
    const cat = snapshot.categories?.[sampleBrand.genrankCategoryKey];
    for (const surfaceId of cat?.matrix?.surfaces ?? []) {
      add(surfaceId);
    }
  }
  return surfaces;
}

export function computeAiModelProfiles(
  snapshot: SnapshotData,
  constraints: UserConstraints,
  catalog: CatalogLedger = DEFAULT_CATALOG,
): AiModelProfile[] {
  const { brandById } = buildCatalogIndex(catalog);
  const fxRate = constraints.fxRate ?? DEFAULT_FX_RATE;

  const toPick = (
    uiCategory: UiCategory,
    brandId: string,
    rank: number | null,
    mentions: number | null,
    trials: number | null,
  ): AiModelPick | null => {
    const brand = brandById[brandId];
    if (!brand) return null;
    const directPriceKrw = getBrandDirectPriceKrw(brand.id, fxRate, catalog);
    const iosPriceKrw =
      brand.iosPriceKrw !== undefined && brand.iosPriceKrw > directPriceKrw
        ? brand.iosPriceKrw
        : directPriceKrw;
    return {
      uiCategory,
      brandId: brand.id,
      brandName: brand.name,
      genrankSlug: brand.genrankSlug,
      rank,
      mentions,
      trials,
      directPriceKrw,
      iosPriceKrw,
    };
  };

  const consensusBrandIds = getDefaultConsensusBrandIds(snapshot, catalog);
  const consensusPicks: AiModelPick[] = [];
  for (const brandId of consensusBrandIds) {
    const brand = brandById[brandId];
    if (!brand) continue;
    const cat = snapshot.categories?.[brand.genrankCategoryKey];
    const ranking = cat?.rankings?.find((r) => r.slug === brand.genrankSlug);
    const row = cat?.matrix?.rows?.find((r) => r.slug === brand.genrankSlug);
    const pick = toPick(
      brand.uiCategory,
      brand.id,
      ranking?.rank ?? row?.rank ?? null,
      row?.total ? row.total.mentions : null,
      row?.total ? row.total.trials : null,
    );
    if (pick) consensusPicks.push(pick);
  }

  const surfaceProfiles: AiModelProfile[] = [];
  const surfaceIds = collectSurfaceIds(snapshot, catalog);
  for (const modelId of surfaceIds) {
    const picks: AiModelPick[] = [];
    for (const uiCategory of CORE_UI_CATEGORIES) {
      const catBrands = catalog.brands.filter(
        (b) => b.uiCategory === uiCategory,
      );
      let best: {
        brandId: string;
        rank: number | null;
        mentions: number;
        trials: number;
        ratio: number;
      } | null = null;

      for (const brand of catBrands) {
        const cat = snapshot.categories?.[brand.genrankCategoryKey];
        const row = cat?.matrix?.rows?.find((r) => r.slug === brand.genrankSlug);
        if (!row) continue;
        const cell = row.cells?.find((c) => c.model_id === modelId);
        if (!cell || !Number.isFinite(cell.trials) || cell.trials <= 0) continue;
        if (!Number.isFinite(cell.mentions) || cell.mentions <= 0) continue;
        const ratio = cell.mentions / cell.trials;
        const ranking = cat?.rankings?.find((r) => r.slug === brand.genrankSlug);
        const rank = ranking?.rank ?? row.rank ?? null;
        const rankSort = rank ?? Number.POSITIVE_INFINITY;
        const bestRankSort = best?.rank ?? Number.POSITIVE_INFINITY;

        if (
          !best ||
          ratio > best.ratio ||
          (ratio === best.ratio && cell.mentions > best.mentions) ||
          (ratio === best.ratio &&
            cell.mentions === best.mentions &&
            rankSort < bestRankSort)
        ) {
          best = {
            brandId: brand.id,
            rank,
            mentions: cell.mentions,
            trials: cell.trials,
            ratio,
          };
        }
      }

      if (best) {
        const pick = toPick(
          uiCategory,
          best.brandId,
          best.rank,
          best.mentions,
          best.trials,
        );
        if (pick) picks.push(pick);
      }
    }

    if (picks.length === 0) continue;
    surfaceProfiles.push(
      buildProfile(
        {
          id: modelId,
          label: formatModelSurfaceLabel(modelId),
          modelId,
          picks,
        },
        snapshot,
        constraints,
        catalog,
      ),
    );
  }

  const activeSurfaceCount = surfaceProfiles.length;
  const consensusLabel =
    activeSurfaceCount > 0 ? `${activeSurfaceCount}모델 통합 1위` : '통합 1위';

  const consensusProfile = buildProfile(
    {
      id: 'consensus',
      label: consensusLabel,
      modelId: null,
      picks: consensusPicks,
    },
    snapshot,
    constraints,
    catalog,
  );

  return [consensusProfile, ...surfaceProfiles];
}

export function extractGenRankDiscoveries(
  snapshot: SnapshotData,
  constraints: UserConstraints,
  catalog: CatalogLedger = DEFAULT_CATALOG,
): GenRankDiscoverySet {
  const consensus = computeAiModelProfiles(snapshot, constraints, catalog)[0];

  let totalResponses = 0;
  let officialMentions = 0;
  let inAppWarningMentions = 0;
  let priceMentions = 0;
  const sampleQuestionSlugs: string[] = [];

  for (const [categoryKey, cat] of Object.entries(snapshot.categories ?? {})) {
    if (categoryKey === 'services-subscription') continue;
    for (const q of cat?.questions ?? []) {
      const audit = q.audit;
      if (!audit || audit.totalResponses <= 0) continue;
      totalResponses += audit.totalResponses;
      officialMentions += audit.officialRouteMentions;
      inAppWarningMentions += audit.inAppWarningMentions;
      priceMentions += audit.priceMentions;
      sampleQuestionSlugs.push(q.slug);
    }
  }

  const officialRatePct =
    totalResponses > 0
      ? Math.round((officialMentions / totalResponses) * 1000) / 10
      : 0;

  const modelDisagreements: ModelGapItem[] = [];
  for (const brand of catalog.brands) {
    const cat = snapshot.categories?.[brand.genrankCategoryKey];
    const row = cat?.matrix?.rows?.find((r) => r.slug === brand.genrankSlug);
    if (!row) continue;

    const validCells = (row.cells ?? [])
      .filter((c) => Number.isFinite(c.trials) && c.trials > 0)
      .map((c) => ({
        modelId: c.model_id,
        mentions: Number.isFinite(c.mentions) ? c.mentions : 0,
        trials: c.trials,
        pct: Math.round(
          ((Number.isFinite(c.mentions) ? c.mentions : 0) / c.trials) * 100,
        ),
      }));

    if (validCells.length < 2) continue;

    const sorted = [...validCells].sort(
      (a, b) =>
        b.pct - a.pct ||
        b.mentions - a.mentions ||
        a.modelId.localeCompare(b.modelId),
    );
    const max = sorted[0];
    const min = sorted[sorted.length - 1];
    const spreadPctPoint = max.pct - min.pct;
    if (spreadPctPoint <= 0) continue;

    const rank =
      cat?.rankings?.find((r) => r.slug === brand.genrankSlug)?.rank ??
      row.rank ??
      null;

    modelDisagreements.push({
      brandId: brand.id,
      brandName: brand.name,
      genrankSlug: brand.genrankSlug,
      genrankCategoryKey: brand.genrankCategoryKey,
      rank,
      spreadPctPoint,
      maxModelId: max.modelId,
      maxModelLabel: formatModelSurfaceLabel(max.modelId),
      maxMentions: max.mentions,
      maxTrials: max.trials,
      maxPct: max.pct,
      minModelId: min.modelId,
      minModelLabel: formatModelSurfaceLabel(min.modelId),
      minMentions: min.mentions,
      minTrials: min.trials,
      minPct: min.pct,
    });
  }

  modelDisagreements.sort(
    (a, b) =>
      b.spreadPctPoint - a.spreadPctPoint ||
      (a.rank ?? Number.POSITIVE_INFINITY) -
        (b.rank ?? Number.POSITIVE_INFINITY) ||
      a.brandName.localeCompare(b.brandName, 'ko-KR'),
  );

  return {
    consensus,
    nonMembershipAudit: {
      totalResponses,
      officialMentions,
      officialRatePct,
      inAppWarningMentions,
      priceMentions,
      sampleQuestionSlugs,
    },
    globalAudit: snapshot.globalAudit,
    modelDisagreements,
  };
}

export function extractWeeklyMovers(
  snapshot: SnapshotData,
  catalog: CatalogLedger = DEFAULT_CATALOG,
): WeeklyMover[] {
  const movers: WeeklyMover[] = [];
  for (const brand of catalog.brands) {
    const rankings = snapshot.categories?.[brand.genrankCategoryKey]?.rankings;
    const entry = rankings?.find((r) => r.slug === brand.genrankSlug);
    if (
      !entry ||
      typeof entry.previous_rank !== 'number' ||
      !Number.isFinite(entry.previous_rank) ||
      !Number.isFinite(entry.rank) ||
      entry.previous_rank === entry.rank
    ) {
      continue;
    }

    movers.push({
      brandId: brand.id,
      brandName: brand.name,
      genrankSlug: brand.genrankSlug,
      genrankCategoryKey: brand.genrankCategoryKey,
      uiCategory: brand.uiCategory,
      previousRank: entry.previous_rank,
      rank: entry.rank,
      delta: entry.previous_rank - entry.rank,
    });
  }

  return movers.sort(
    (a, b) =>
      Math.abs(b.delta) - Math.abs(a.delta) ||
      b.delta - a.delta ||
      a.rank - b.rank,
  );
}

export interface CoMentionBundleCliff {
  brandAId: string;
  brandAName: string;
  brandASlug: string;
  brandBId: string;
  brandBName: string;
  brandBSlug: string;
  categoryKey: GenRankCategoryKey;
  coMentions: number;
  surfaces: number;
  directPairKrw: number;
  optimalPairKrw: number;
  savingsKrw: number;
  savingsPct: number;
  annualSavingsKrw: number;
}

export interface RankPriceInversionItem {
  id: string;
  label: string;
  categoryKey: GenRankCategoryKey;
  brandAId: string;
  brandAName: string;
  brandARank: number | null;
  brandASlug: string;
  priceAKrw: number;
  brandALabel: string;
  brandBId: string;
  brandBName: string;
  brandBRank: number | null;
  brandBSlug: string;
  priceBKrw: number;
  brandBLabel: string;
  ratio: number;
  annualGapKrw: number;
}

export interface CrossDataDiscoverySet {
  coMentionBundleCliffs: CoMentionBundleCliff[];
  rankPriceInversions: RankPriceInversionItem[];
  citationBlindSpot: {
    hubInMembershipTop25: number;
    unofficialCitationCount: number;
    unofficialDomains: string[];
    nonMembershipOfficialMentions: number;
    nonMembershipTotalResponses: number;
    nonMembershipOfficialRatePct: number;
    sampleQuestionSlug: string | null;
    inAppWarningMentions: number;
  };
}

export interface WeeklyReceiptImpact {
  affectedMovers: Array<{
    brandId: string;
    brandName: string;
    previousRank: number;
    rank: number;
    delta: number;
    relation: 'selected' | 'swap-alt';
    priceDeltaNote: string;
  }>;
  expiringOffers: Array<{
    offerId: string;
    name: string;
    expiresAt: string;
    daysLeft: number;
  }>;
  headline: string;
}

function parseIsoUtc(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function extractCrossDataDiscoveries(
  snapshot: SnapshotData,
  constraints: UserConstraints,
  catalog: CatalogLedger = DEFAULT_CATALOG,
): CrossDataDiscoverySet {
  const baseline: UserConstraints = {
    carrier: 'MVNO',
    allowAds: true,
    allowContract: false,
    allowAnnual: false,
    isStudent: false,
    ownedMemberships: [],
    uplusVip: false,
    fxRate: constraints.fxRate ?? DEFAULT_FX_RATE,
    referenceDate: constraints.referenceDate ?? '2026-12-30',
  };
  const fxRate = baseline.fxRate ?? DEFAULT_FX_RATE;

  // 1) Co-mention bundle cliffs (/graph x official ledger)
  const seenPairs = new Set<string>();
  const allPairs: CoMentionBundleCliff[] = [];
  for (const [catKey, cat] of Object.entries(snapshot.categories ?? {})) {
    const nodeById = new Map((cat.graph?.nodes ?? []).map((n) => [n.id, n]));
    for (const edge of cat.graph?.edges ?? []) {
      const nodeA = nodeById.get(edge.a);
      const nodeB = nodeById.get(edge.b);
      if (!nodeA || !nodeB) continue;
      const brandA = catalog.brands.find((b) => b.genrankSlug === nodeA.slug);
      const brandB = catalog.brands.find((b) => b.genrankSlug === nodeB.slug);
      if (!brandA || !brandB || brandA.id === brandB.id) continue;

      const pairKey = [brandA.id, brandB.id].sort().join('+');
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      const pairOpt = optimizeBundle(
        [brandA.id, brandB.id],
        baseline,
        catalog,
        snapshot,
      );
      if (pairOpt.directTotalKrw <= 0 || pairOpt.savingsVsDirectKrw <= 0) continue;
      const savingsPct =
        Math.round((pairOpt.savingsVsDirectKrw / pairOpt.directTotalKrw) * 1000) /
        10;

      allPairs.push({
        brandAId: brandA.id,
        brandAName: brandA.name,
        brandASlug: brandA.genrankSlug,
        brandBId: brandB.id,
        brandBName: brandB.name,
        brandBSlug: brandB.genrankSlug,
        categoryKey: catKey as GenRankCategoryKey,
        coMentions: edge.answers,
        surfaces: edge.surfaces,
        directPairKrw: pairOpt.directTotalKrw,
        optimalPairKrw: pairOpt.optimalTotalKrw,
        savingsKrw: pairOpt.savingsVsDirectKrw,
        savingsPct,
        annualSavingsKrw: pairOpt.savingsVsDirectKrw * 12,
      });
    }
  }

  let cliffs = allPairs
    .filter((p) => p.savingsPct >= 50)
    .sort((a, b) => b.coMentions - a.coMentions || b.savingsPct - a.savingsPct);
  if (cliffs.length < 3) {
    cliffs = allPairs
      .filter((p) => p.savingsPct >= 30)
      .sort((a, b) => b.coMentions - a.coMentions || b.savingsPct - a.savingsPct);
  }
  const coMentionBundleCliffs = cliffs.slice(0, 3);

  // 2) Rank vs Korean effective price inversions (top-3 per core category, excluding lowKrw <= 0)
  const rankPriceInversions: RankPriceInversionItem[] = [];
  for (const uiCat of CORE_UI_CATEGORIES) {
    const candidates = catalog.brands
      .filter((b) => b.uiCategory === uiCat)
      .map((brand) => {
        const ranking = snapshot.categories?.[
          brand.genrankCategoryKey
        ]?.rankings?.find((r) => r.slug === brand.genrankSlug);
        const rank = ranking?.rank ?? null;
        if (rank === null || rank > 3) return null;

        const directKrw = getBrandDirectPriceKrw(brand.id, fxRate, catalog);
        const hasIosMarkup =
          brand.iosPriceKrw !== undefined && brand.iosPriceKrw > directKrw;
        const highKrw = hasIosMarkup ? brand.iosPriceKrw! : directKrw;
        const lowKrw = optimizeBundle([brand.id], baseline, catalog, snapshot)
          .optimalTotalKrw;
        return {
          brand,
          rank,
          highKrw,
          highLabel: hasIosMarkup ? '앱 결제' : '웹 직구독',
          lowKrw,
          lowLabel: lowKrw < directKrw ? '공식 결합' : '웹 직구독',
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);

    let best: RankPriceInversionItem | null = null;
    for (const a of candidates) {
      for (const b of candidates) {
        if (b.lowKrw <= 0 || a.highKrw <= b.lowKrw) continue;
        const rawRatio = a.highKrw / b.lowKrw;
        if (!best || rawRatio > best.priceAKrw / best.priceBKrw) {
          best = {
            id: `${uiCat}-${a.brand.id}-${b.brand.id}`,
            label:
              a.brand.id === b.brand.id
                ? `${a.brand.name} 결제 경로 격차`
                : `${a.brand.name} vs ${b.brand.name}`,
            categoryKey: a.brand.genrankCategoryKey,
            brandAId: a.brand.id,
            brandAName: a.brand.name,
            brandARank: a.rank,
            brandASlug: a.brand.genrankSlug,
            priceAKrw: a.highKrw,
            brandALabel: a.highLabel,
            brandBId: b.brand.id,
            brandBName: b.brand.name,
            brandBRank: b.rank,
            brandBSlug: b.brand.genrankSlug,
            priceBKrw: b.lowKrw,
            brandBLabel: b.lowLabel,
            ratio: Math.round(rawRatio * 10) / 10,
            annualGapKrw: (a.highKrw - b.lowKrw) * 12,
          };
        }
      }
    }
    if (best) {
      rankPriceInversions.push(best);
    }
  }
  rankPriceInversions.sort(
    (a, b) => b.ratio - a.ratio || b.annualGapKrw - a.annualGapKrw,
  );

  // 3) Citation blind spot (membership hub 0 vs unofficial citations & non-membership gap)
  const legacy = extractGenRankDiscoveries(snapshot, baseline, catalog);

  return {
    coMentionBundleCliffs,
    rankPriceInversions,
    citationBlindSpot: {
      hubInMembershipTop25: legacy.globalAudit.hubInMembershipTop25,
      unofficialCitationCount: legacy.globalAudit.unofficialCitationCount,
      unofficialDomains: legacy.globalAudit.unofficialDomains,
      nonMembershipOfficialMentions: legacy.nonMembershipAudit.officialMentions,
      nonMembershipTotalResponses: legacy.nonMembershipAudit.totalResponses,
      nonMembershipOfficialRatePct: legacy.nonMembershipAudit.officialRatePct,
      sampleQuestionSlug: legacy.nonMembershipAudit.sampleQuestionSlugs[0] ?? null,
      inAppWarningMentions: legacy.nonMembershipAudit.inAppWarningMentions,
    },
  };
}

export function computeWeeklyReceiptImpact(
  selectedBrandIds: string[],
  constraints: UserConstraints,
  snapshot: SnapshotData,
  catalog: CatalogLedger = DEFAULT_CATALOG,
): WeeklyReceiptImpact {
  const selectedSet = new Set(selectedBrandIds);
  const swaps =
    selectedBrandIds.length > 0
      ? findSwapSuggestions(selectedBrandIds, constraints, snapshot, catalog)
      : [];
  const swapTargetMap = new Map<string, number>();
  for (const sw of swaps) {
    swapTargetMap.set(sw.toBrandId, sw.extraSavingsKrw);
  }

  const allMovers = extractWeeklyMovers(snapshot, catalog);
  const affectedMovers: WeeklyReceiptImpact['affectedMovers'] = [];
  for (const mover of allMovers) {
    if (selectedSet.has(mover.brandId)) {
      affectedMovers.push({
        brandId: mover.brandId,
        brandName: mover.brandName,
        previousRank: mover.previousRank,
        rank: mover.rank,
        delta: mover.delta,
        relation: 'selected',
        priceDeltaNote:
          mover.delta > 0
            ? `선택 중 · #${mover.previousRank}→#${mover.rank}`
            : `선택 중 · #${mover.previousRank}→#${mover.rank}`,
      });
    } else if (swapTargetMap.has(mover.brandId)) {
      const save = swapTargetMap.get(mover.brandId) ?? 0;
      affectedMovers.push({
        brandId: mover.brandId,
        brandName: mover.brandName,
        previousRank: mover.previousRank,
        rank: mover.rank,
        delta: mover.delta,
        relation: 'swap-alt',
        priceDeltaNote: `교체 시 월 -${save.toLocaleString('ko-KR')}원`,
      });
    }
  }

  const referenceDate = constraints.referenceDate ?? '2026-12-30';
  const refMs = parseIsoUtc(referenceDate);
  const relevantBrands = new Set([...selectedBrandIds, ...swapTargetMap.keys()]);
  const expiringOffers: WeeklyReceiptImpact['expiringOffers'] = [];

  for (const offer of catalog.offers) {
    if (!offer.expiresAt) continue;
    if (!offer.covers.some((id) => relevantBrands.has(id))) continue;
    if (offer.carriers && !offer.carriers.includes(constraints.carrier)) continue;
    if (offer.hasAds && !constraints.allowAds) continue;
    if (offer.requiresContract && !constraints.allowContract) continue;
    if (offer.requiresAnnual && !constraints.allowAnnual) continue;
    if (offer.requiresStudent && !constraints.isStudent) continue;
    if (offer.requiresNaverClub && !constraints.naverClub) continue;

    const daysLeft = Math.floor((parseIsoUtc(offer.expiresAt) - refMs) / 86400000);
    if (daysLeft < 0 || daysLeft > 14) continue;
    expiringOffers.push({
      offerId: offer.id,
      name: offer.name,
      expiresAt: offer.expiresAt,
      daysLeft,
    });
  }
  expiringOffers.sort((a, b) => a.daysLeft - b.daysLeft);

  let headline = '이번 주 내 조합과 직접 관련된 만료 특가는 없습니다.';
  if (expiringOffers.length > 0) {
    const first = expiringOffers[0];
    headline = `만료 임박 D-${first.daysLeft}: ${first.name} (${first.expiresAt} 종료)`;
  } else if (affectedMovers.length > 0) {
    const summary = affectedMovers
      .slice(0, 3)
      .map((m) => `${m.brandName} ${m.delta > 0 ? `↑${m.delta}` : `↓${Math.abs(m.delta)}`}`)
      .join(' · ');
    headline = `내 조합 관련 주간 변동: ${summary}`;
  }

  return {
    affectedMovers,
    expiringOffers,
    headline,
  };
}
