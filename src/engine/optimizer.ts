import {
  DEFAULT_CATALOG,
  DEFAULT_FX_RATE,
  calcDynamicKrw,
  getSellerLabel,
} from './catalog';
import { applyAiPlans } from './aiPlans';
import { buildCatalogIndex } from './catalogSchema';
import type {
  BrandDef,
  CatalogLedger,
  IosWarning,
  MvnoTip,
  OfferDef,
  OptimizeResult,
  ResolvedOffer,
  SnapshotData,
  UiCategory,
  UserConstraints,
  YoutubeLiteTip,
} from './types';

const OTHER_MUSIC_BRANDS = new Set([
  'spotify',
  'melon',
  'apple-music',
  'genie',
  'flo',
]);

function resolveDynamicRank1BrandId(
  snapshot: SnapshotData,
  uiCategory: UiCategory,
  brands: BrandDef[],
): string | undefined {
  let bestId: string | undefined;
  let bestRank = Number.POSITIVE_INFINITY;
  for (const brand of brands) {
    if (brand.uiCategory !== uiCategory) continue;
    const rankings = snapshot.categories?.[brand.genrankCategoryKey]?.rankings;
    if (!rankings) continue;
    const match = rankings.find((r) => r.slug === brand.genrankSlug);
    if (match && Number.isFinite(match.rank) && match.rank < bestRank) {
      bestRank = match.rank;
      bestId = brand.id;
    }
  }
  return bestId;
}

function parseIsoDateUtc(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function getDaysUntil(expiresAt: string, referenceDate: string): number {
  const diffMs = parseIsoDateUtc(expiresAt) - parseIsoDateUtc(referenceDate);
  return Math.floor(diffMs / 86400000);
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function resolveOfferPrice(
  offer: OfferDef,
  constraints: UserConstraints,
): { priceKrw: number; appliedVip: boolean; appliedOwnedDiscountKrw: number } {
  const fxRate = constraints.fxRate ?? DEFAULT_FX_RATE;
  let priceKrw =
    offer.priceType === 'fx_dynamic' && offer.usdPrice !== undefined
      ? calcDynamicKrw(offer.usdPrice, fxRate)
      : offer.priceKrw;

  let appliedVip = false;
  if (
    constraints.carrier === 'LGU' &&
    constraints.uplusVip &&
    offer.vipDiscountKrw &&
    offer.vipDiscountKrw > 0
  ) {
    priceKrw = Math.max(0, priceKrw - offer.vipDiscountKrw);
    appliedVip = true;
  }

  let appliedOwnedDiscountKrw = 0;
  if (offer.ownedDiscountByMembership) {
    for (const ownedId of constraints.ownedMemberships) {
      const credit = offer.ownedDiscountByMembership[ownedId];
      if (credit && credit > 0) {
        const applied = Math.min(priceKrw, credit);
        priceKrw -= applied;
        appliedOwnedDiscountKrw += applied;
      }
    }
  }

  return { priceKrw, appliedVip, appliedOwnedDiscountKrw };
}

function isOfferEligible(
  offer: OfferDef,
  constraints: UserConstraints,
  referenceDate: string,
): { eligible: boolean; daysUntilExpiry: number | null } {
  let daysUntilExpiry: number | null = null;
  if (offer.expiresAt) {
    daysUntilExpiry = getDaysUntil(offer.expiresAt, referenceDate);
    if (daysUntilExpiry < 0) return { eligible: false, daysUntilExpiry };
  }

  if (offer.hasAds && !constraints.allowAds) {
    return { eligible: false, daysUntilExpiry };
  }
  if (offer.requiresContract && !constraints.allowContract) {
    return { eligible: false, daysUntilExpiry };
  }
  if (offer.requiresAnnual && !constraints.allowAnnual) {
    return { eligible: false, daysUntilExpiry };
  }
  if (offer.requiresStudent && !constraints.isStudent) {
    return { eligible: false, daysUntilExpiry };
  }
  if (offer.requiresNaverClub && !constraints.naverClub) {
    return { eligible: false, daysUntilExpiry };
  }
  if (offer.carriers && !offer.carriers.includes(constraints.carrier)) {
    return { eligible: false, daysUntilExpiry };
  }
  return { eligible: true, daysUntilExpiry };
}

interface Candidate {
  offer: OfferDef;
  priceKrw: number;
  appliedVip: boolean;
  appliedOwnedDiscountKrw: number;
  daysUntilExpiry: number | null;
  coverMask: number;
  exclBit: number;
  activatesMask: number;
  requiresMask: number;
}

interface DpEntry {
  cost: number;
  picks: Candidate[];
}

function solveSubsetExact(
  brandIds: string[],
  constraints: UserConstraints,
  allOffers: OfferDef[],
  referenceDate: string,
  brandById: Record<string, BrandDef>,
  catalogCheckedAt: string,
): ResolvedOffer[] {
  const n = brandIds.length;
  if (n === 0) return [];

  const targetMask = (1 << n) - 1;
  const brandIndex = new Map(brandIds.map((id, idx) => [id, idx]));

  const exclGroups = new Map<string, number>();
  const getExclBit = (group?: string): number => {
    if (!group) return 0;
    if (!exclGroups.has(group)) {
      exclGroups.set(group, 1 << exclGroups.size);
    }
    return exclGroups.get(group)!;
  };

  // Map every prerequisite ID referenced in requiresMembershipOrOffer to a bit index
  const prereqBits = new Map<string, number>();
  const getPrereqBit = (id: string): number => {
    if (!prereqBits.has(id)) {
      prereqBits.set(id, 1 << prereqBits.size);
    }
    return prereqBits.get(id)!;
  };
  for (const offer of allOffers) {
    for (const reqId of offer.requiresMembershipOrOffer ?? []) {
      getPrereqBit(reqId);
    }
  }

  let initialActiveMask = 0;
  for (const ownedId of constraints.ownedMemberships) {
    const bit = prereqBits.get(ownedId);
    if (bit) initialActiveMask |= bit;
  }

  const candidates: Candidate[] = [];
  for (const offer of allOffers) {
    const { eligible, daysUntilExpiry } = isOfferEligible(
      offer,
      constraints,
      referenceDate,
    );
    if (!eligible) continue;

    let coverMask = 0;
    for (const coveredId of offer.covers) {
      const idx = brandIndex.get(coveredId);
      if (idx !== undefined) coverMask |= 1 << idx;
    }
    if (coverMask === 0) continue;

    const { priceKrw, appliedVip, appliedOwnedDiscountKrw } = resolveOfferPrice(
      offer,
      constraints,
    );

    const activatesMask = prereqBits.get(offer.id) ?? 0;
    let requiresMask = 0;
    for (const reqId of offer.requiresMembershipOrOffer ?? []) {
      requiresMask |= getPrereqBit(reqId);
    }

    candidates.push({
      offer,
      priceKrw,
      appliedVip,
      appliedOwnedDiscountKrw,
      daysUntilExpiry,
      coverMask,
      exclBit: getExclBit(offer.exclusiveGroup),
      activatesMask,
      requiresMask,
    });
  }

  // Fallback per-brand direct price guard so DP always terminates with a feasible solution
  const makeKey = (mask: number, exclMask: number, activeMask: number) =>
    `${mask}|${exclMask}|${activeMask}`;

  const dp = new Map<string, DpEntry>();
  dp.set(makeKey(0, 0, initialActiveMask), { cost: 0, picks: [] });

  // Order non-dependent offers first so parent membership states exist before add-ons
  const ordered = [
    ...candidates.filter((c) => c.requiresMask === 0),
    ...candidates.filter((c) => c.requiresMask !== 0),
  ];

  // Allow two passes so add-ons see parents introduced anywhere in pass 0
  const passes = ordered.some((c) => c.requiresMask !== 0) ? 2 : 1;

  for (let pass = 0; pass < passes; pass++) {
    for (const cand of ordered) {
      const isAddon = cand.requiresMask !== 0;
      if (pass === 1 && !isAddon) continue;
      if (
        pass === 0 &&
        isAddon &&
        (initialActiveMask & cand.requiresMask) === 0
      ) {
        continue;
      }

      const snapshotEntries = Array.from(dp.entries());
      for (const [key, entry] of snapshotEntries) {
        const [maskStr, exclStr, activeStr] = key.split('|');
        const mask = Number(maskStr);
        const exclMask = Number(exclStr);
        const activeMask = Number(activeStr);

        if (isAddon && (activeMask & cand.requiresMask) === 0) continue;
        if (cand.exclBit !== 0 && (exclMask & cand.exclBit) !== 0) continue;

        const nextMask = mask | cand.coverMask;
        // Skip pure no-ops (offers that add no newly covered brand)
        if (nextMask === mask) continue;

        const nextExcl = exclMask | cand.exclBit;
        const nextActive = activeMask | cand.activatesMask;
        const nextCost = entry.cost + cand.priceKrw;
        const nextKey = makeKey(nextMask, nextExcl, nextActive);

        const existing = dp.get(nextKey);
        if (
          !existing ||
          nextCost < existing.cost ||
          (nextCost === existing.cost &&
            entry.picks.length + 1 < existing.picks.length)
        ) {
          dp.set(nextKey, {
            cost: nextCost,
            picks: [...entry.picks, cand],
          });
        }
      }
    }
  }

  let best: DpEntry | null = null;
  for (const [key, entry] of dp.entries()) {
    const mask = Number(key.split('|')[0]);
    if (mask !== targetMask) continue;
    if (
      !best ||
      entry.cost < best.cost ||
      (entry.cost === best.cost && entry.picks.length < best.picks.length)
    ) {
      best = entry;
    }
  }

  if (!best) {
    // Graceful fallback: map uncovered brands to direct baseline prices
    return brandIds.map((id) => {
      const b = brandById[id];
      const fxRate = constraints.fxRate ?? DEFAULT_FX_RATE;
      const priceKrw =
        b?.usdPrice !== undefined
          ? calcDynamicKrw(b.usdPrice, fxRate)
          : (b?.directPriceKrw ?? 0);
      return {
        offer: {
          id: `fallback-${id}`,
          name: `${b?.name ?? id} 공식 홈페이지 결제`,
          hubName: '공식 웹',
          covers: [id],
          priceKrw,
          priceType: 'fixed',
          hasAds: false,
          requiresContract: false,
          requiresAnnual: false,
          requiresStudent: false,
          sourceUrl: b?.officialUrl ?? 'https://www.genrank.com/',
          checkedAt: catalogCheckedAt,
          steps: [`${b?.name ?? id} 공식 웹에서 가입`],
        },
        effectivePriceKrw: priceKrw,
        coveredBrands: [id],
        appliedVipDiscount: false,
        appliedOwnedDiscountKrw: 0,
        daysUntilExpiry: null,
      };
    });
  }

  return best.picks.map((cand) => ({
    offer: cand.offer,
    effectivePriceKrw: cand.priceKrw,
    coveredBrands: cand.offer.covers.filter((id) => brandIndex.has(id)),
    appliedVipDiscount: cand.appliedVip,
    appliedOwnedDiscountKrw: cand.appliedOwnedDiscountKrw,
    daysUntilExpiry: cand.daysUntilExpiry,
  }));
}

export function getBrandDirectPriceKrw(
  brandId: string,
  fxRate = DEFAULT_FX_RATE,
  catalog: CatalogLedger = DEFAULT_CATALOG,
): number {
  const { brandById } = buildCatalogIndex(catalog);
  const b = brandById[brandId];
  if (!b) return 0;
  if (b.usdPrice !== undefined) {
    return calcDynamicKrw(b.usdPrice, fxRate);
  }
  return b.directPriceKrw;
}

/** 정가보다 싸게 내고 있는 구독은 '지금 결제 유지'를 후보로 넣어, 더 비싼 조합을 권하지 않게 한다. */
function buildCurrentPaymentOffers(
  brandIds: string[],
  constraints: UserConstraints,
  catalog: CatalogLedger,
  brandById: Record<string, BrandDef>,
  fxRate: number,
): OfferDef[] {
  return brandIds.flatMap((id) => {
    const paidKrw = constraints.currentPaymentsKrw?.[id];
    if (paidKrw === undefined || paidKrw >= getBrandDirectPriceKrw(id, fxRate, catalog)) {
      return [];
    }
    return [
      {
        id: `current-${id}`,
        name: `${brandById[id].name} 지금 결제 그대로`,
        hubName: '현재 결제',
        covers: [id],
        priceKrw: paidKrw,
        priceType: 'fixed' as const,
        hasAds: false,
        requiresContract: false,
        requiresAnnual: false,
        requiresStudent: false,
        sourceUrl: brandById[id].officialUrl,
        checkedAt: catalog.catalogCheckedAt,
        steps: [],
        isCurrentPayment: true,
      },
    ];
  });
}

/** 상품 이름이 이미 파는 곳으로 시작하면(유독 Pick, 네이버 멤버십 넷플릭스) 되풀이하지 않는다. */
function getHubPrefix(offer: OfferDef): string {
  const isNamed = offer.hubName.split(' ').some((word) => offer.name.startsWith(word));
  return isNamed ? '' : `${getSellerLabel(offer.hubName)}에서 `;
}

export function optimizeBundle(
  rawBrandIds: string[],
  constraints: UserConstraints,
  catalogOrOffers: CatalogLedger | OfferDef[] = DEFAULT_CATALOG,
  snapshot?: SnapshotData | null,
): OptimizeResult {
  const catalog = Array.isArray(catalogOrOffers)
    ? DEFAULT_CATALOG
    : applyAiPlans(catalogOrOffers, constraints.aiPlans);
  const baseOffers = Array.isArray(catalogOrOffers)
    ? catalogOrOffers
    : catalog.offers;
  const { brandById } = buildCatalogIndex(catalog);

  const brandIds = Array.from(
    new Set(rawBrandIds.filter((id) => Boolean(brandById[id]))),
  );
  const referenceDate = constraints.referenceDate ?? getTodayIso();
  const fxRate = constraints.fxRate ?? DEFAULT_FX_RATE;
  // 금액이 같으면 바꿀 필요가 없는 쪽이 이기도록 현재 결제를 앞에 둔다.
  const offers = [
    ...buildCurrentPaymentOffers(brandIds, constraints, catalog, brandById, fxRate),
    ...baseOffers,
  ];

  const directTotalKrw = brandIds.reduce(
    (sum, id) => sum + getBrandDirectPriceKrw(id, fxRate, catalog),
    0,
  );

  // If the user selects > 14 brands simultaneously, partition by coupled clusters
  // so the exact bitmask DP stays fast and never OOMs.
  let chosenOffers: ResolvedOffer[];
  if (brandIds.length <= 14) {
    chosenOffers = solveSubsetExact(
      brandIds,
      constraints,
      offers,
      referenceDate,
      brandById,
      catalog.catalogCheckedAt,
    );
  } else {
    const clusterA = new Set([
      'netflix',
      'tving',
      'wavve',
      'disney-plus',
      'coupang-play',
      'coupang-wow',
      'naver-membership',
      'youtube-premium',
      'youtube-music',
      'spotify',
      'gemini',
      'willa',
      'baemin-club',
      'yogipass-x',
    ]);
    const group1 = brandIds.filter((id) => clusterA.has(id));
    const group2 = brandIds.filter((id) => !clusterA.has(id));
    chosenOffers = [
      ...solveSubsetExact(
        group1,
        constraints,
        offers,
        referenceDate,
        brandById,
        catalog.catalogCheckedAt,
      ),
      ...solveSubsetExact(
        group2,
        constraints,
        offers,
        referenceDate,
        brandById,
        catalog.catalogCheckedAt,
      ),
    ];
  }

  const optimalTotalKrw = chosenOffers.reduce(
    (sum, r) => sum + r.effectivePriceKrw,
    0,
  );

  // AI #1 baseline: compare selected items against the dynamic top-ranked brand price in each selected category
  const dynamicRank1Cache = new Map<UiCategory, string | undefined>();
  const aiRank1TotalKrw = snapshot
    ? brandIds.reduce((sum, id) => {
        const brand = brandById[id];
        if (!brand) return sum;
        const directPrice = getBrandDirectPriceKrw(id, fxRate, catalog);
        if (!dynamicRank1Cache.has(brand.uiCategory)) {
          dynamicRank1Cache.set(
            brand.uiCategory,
            resolveDynamicRank1BrandId(
              snapshot,
              brand.uiCategory,
              catalog.brands,
            ),
          );
        }
        const rank1Id = dynamicRank1Cache.get(brand.uiCategory);
        if (!rank1Id) return sum + directPrice;
        const rank1Price = getBrandDirectPriceKrw(rank1Id, fxRate, catalog);
        return sum + Math.max(directPrice, rank1Price);
      }, 0)
    : directTotalKrw;

  const savingsVsDirectKrw = directTotalKrw - optimalTotalKrw;
  const savingsVsAiRank1Krw = aiRank1TotalKrw - optimalTotalKrw;
  const annualSavingsKrw = savingsVsDirectKrw * 12;
  const savingsRatePct =
    directTotalKrw > 0
      ? Math.round((savingsVsDirectKrw / directTotalKrw) * 100)
      : 0;

  // Build ordered cancel -> subscribe -> check checklist
  const steps: OptimizeResult['steps'] = [];
  let order = 1;
  const keptBrandIds = new Set(
    chosenOffers
      .filter((resolved) => resolved.offer.isCurrentPayment)
      .flatMap((resolved) => resolved.coveredBrands),
  );
  // 정가 웹 결제가 이미 가장 싼 구독은 해지했다가 다시 가입할 필요가 없다.
  const isPlainDirect = (resolved: ResolvedOffer) => {
    const [id] = resolved.coveredBrands;
    return (
      resolved.coveredBrands.length === 1 &&
      resolved.offer.hubName.startsWith('공식 웹') &&
      resolved.effectivePriceKrw === getBrandDirectPriceKrw(id, fxRate, catalog) &&
      (constraints.currentPaymentsKrw?.[id] ?? 0) <= resolved.effectivePriceKrw
    );
  };
  for (const resolved of chosenOffers.filter(isPlainDirect)) {
    keptBrandIds.add(resolved.coveredBrands[0]);
  }
  for (const id of brandIds) {
    const b = brandById[id];
    if (!b || keptBrandIds.has(id)) continue;
    steps.push({
      order: order++,
      kind: 'cancel',
      label: `지금 쓰는 ${b.name} 해지하기`,
      url: b.cancelUrl ?? b.officialUrl,
    });
  }
  for (const resolved of chosenOffers) {
    if (resolved.offer.isCurrentPayment) {
      steps.push({
        order: order++,
        kind: 'check',
        label: `${resolved.offer.name} 그대로 두기(월 ${resolved.effectivePriceKrw.toLocaleString('ko-KR')}원)`,
      });
      continue;
    }
    if (isPlainDirect(resolved)) {
      const brand = brandById[resolved.coveredBrands[0]];
      steps.push({
        order: order++,
        kind: 'check',
        label: `${brand.name}: 웹 결제면 그대로 두고, 앱스토어 결제면 웹으로 바꾸기`,
        url: brand.officialUrl,
      });
      continue;
    }
    steps.push({
      order: order++,
      kind: 'subscribe',
      label: `${getHubPrefix(resolved.offer)}${resolved.offer.name} 가입하기(월 ${resolved.effectivePriceKrw.toLocaleString('ko-KR')}원)`,
      url: resolved.offer.sourceUrl,
    });
  }
  if (steps.some((step) => step.kind === 'subscribe')) {
    steps.push({
      order: order++,
      kind: 'check',
      label: '계정을 연결하고, 다음 달에 두 번 결제되지 않는지 확인하기',
    });
  }

  // YouTube Premium Lite tip when another paid music app is also selected
  let youtubeLiteTip: YoutubeLiteTip | null = null;
  const hasYtPremium = brandIds.includes('youtube-premium');
  const hasOtherMusic = brandIds.some((id) => OTHER_MUSIC_BRANDS.has(id));
  if (hasYtPremium && hasOtherMusic) {
    const suggestedPriceKrw = constraints.carrier === 'KT' ? 8000 : 8500;
    const ytDirect = getBrandDirectPriceKrw('youtube-premium', fxRate, catalog);
    youtubeLiteTip = {
      suggestedPriceKrw,
      monthlySavingsKrw: ytDirect - suggestedPriceKrw,
      via:
        constraints.carrier === 'KT'
          ? 'KT구독 유튜브 프리미엄 라이트'
          : '유독이나 공식 홈페이지의 유튜브 프리미엄 라이트',
      reason:
        '음악 앱을 따로 쓰면 유튜브 뮤직이 겹쳐요. 라이트로 낮추면 영상 광고만 없애고 매달 덜 내요.',
    };
  }

  // Expiring soon (D-7) badge list
  const expiringSoonOffers = chosenOffers
    .filter(
      (r) =>
        r.offer.expiresAt &&
        r.daysUntilExpiry !== null &&
        r.daysUntilExpiry >= 0 &&
        r.daysUntilExpiry <= 7,
    )
    .map((r) => ({
      offerId: r.offer.id,
      name: r.offer.name,
      expiresAt: r.offer.expiresAt!,
      daysLeft: r.daysUntilExpiry!,
    }));

  // iOS in-app fee warnings
  const iosWarnings: IosWarning[] = [];
  for (const id of brandIds) {
    const b = brandById[id];
    if (!b || !b.iosPriceKrw) continue;
    const webPriceKrw = getBrandDirectPriceKrw(id, fxRate, catalog);
    if (b.iosPriceKrw > webPriceKrw) {
      iosWarnings.push({
        brandId: id,
        brandName: b.name,
        webPriceKrw,
        iosPriceKrw: b.iosPriceKrw,
        extraFeeKrw: b.iosPriceKrw - webPriceKrw,
      });
    }
  }

  // MVNO carrier bundled-plan tips
  const mvnoTips: MvnoTip[] = [];
  if (constraints.carrier === 'MVNO') {
    for (const id of brandIds) {
      const guide = catalog.mvnoGuides[id];
      if (guide) {
        mvnoTips.push({ brandId: id, ...guide });
      }
    }
  }

  // Filter active 2026 secondary-discount cards matching selected categories
  const selectedCats = new Set(brandIds.map((id) => brandById[id]?.uiCategory));
  const needsAi = selectedCats.has('ai');
  const needsOttOrOther =
    selectedCats.has('ott') ||
    selectedCats.has('music') ||
    selectedCats.has('membership');
  const advisoryCards = catalog.advisoryCards.filter((card) => {
    if (card.category === 'both') return needsAi || needsOttOrOther;
    if (card.category === 'ai') return needsAi;
    return needsOttOrOther;
  });

  return {
    selectedBrandIds: brandIds,
    chosenOffers,
    aiRank1TotalKrw,
    directTotalKrw,
    optimalTotalKrw,
    savingsVsDirectKrw,
    savingsVsAiRank1Krw,
    annualSavingsKrw,
    savingsRatePct,
    steps,
    youtubeLiteTip,
    expiringSoonOffers,
    iosWarnings,
    mvnoTips,
    advisoryCards,
  };
}
