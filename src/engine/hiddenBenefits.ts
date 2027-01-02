import { DEFAULT_CATALOG, DEFAULT_FX_RATE } from './catalog';
import { getBrandDirectPriceKrw, resolveOfferPrice } from './optimizer';
import type {
  AdvisoryCardDef,
  CatalogLedger,
  MvnoGuideEntry,
  OfferDef,
  UserConstraints,
} from './types';

export interface HiddenBenefitOpportunity {
  brandId: string;
  brandName: string;
  category: string;
  offer: OfferDef;
  directPriceKrw: number;
  effectivePriceKrw: number;
  monthlySavingsKrw: number;
  reasonTag: '보유 멤버십 혜택' | '통신사·VIP 전용' | '대학생 공식 할인' | '공식 결합 특가';
}

export interface HiddenBenefitsResult {
  opportunities: HiddenBenefitOpportunity[];
  cardGuides: AdvisoryCardDef[];
  mvnoGuides: Array<{ brandId: string; brandName: string } & MvnoGuideEntry>;
}

function getDaysUntil(expiresAt: string, referenceDate: string): number {
  const [ey, em, ed] = expiresAt.split('-').map(Number);
  const [ry, rm, rd] = referenceDate.split('-').map(Number);
  return Math.floor(
    (Date.UTC(ey, em - 1, ed) - Date.UTC(ry, rm - 1, rd)) / 86400000,
  );
}

/**
 * 현재 조건(constraints)에서 실제로 적용 가능한 미선택 구독의 숨은 혜택을 금액순으로 발굴한다.
 * 수치 비교가 어려운 보유 카드 캐시백·알뜰폰 요금제 가이드는 별도 섹션으로 분리 반환한다.
 */
export function findHiddenBenefits(args: {
  selectedBrandIds: string[];
  constraints: UserConstraints;
  ownedCardIds: string[];
  catalog?: CatalogLedger;
}): HiddenBenefitsResult {
  const catalog = args.catalog ?? DEFAULT_CATALOG;
  const selectedSet = new Set(args.selectedBrandIds);
  const fxRate = args.constraints.fxRate ?? DEFAULT_FX_RATE;
  const refDate =
    args.constraints.referenceDate ??
    new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const bestByBrand = new Map<string, HiddenBenefitOpportunity>();

  for (const offer of catalog.offers) {
    if (offer.expiresAt && getDaysUntil(offer.expiresAt, refDate) < 0) continue;
    if (offer.hasAds && !args.constraints.allowAds) continue;
    if (offer.requiresContract && !args.constraints.allowContract) continue;
    if (offer.requiresAnnual && !args.constraints.allowAnnual) continue;
    if (offer.requiresStudent && !args.constraints.isStudent) continue;
    if (offer.requiresNaverClub && !args.constraints.naverClub) continue;
    if (offer.carriers && !offer.carriers.includes(args.constraints.carrier)) {
      continue;
    }

    // Dependency offers require either owning the membership or selecting it
    if (
      offer.requiresMembershipOrOffer &&
      offer.requiresMembershipOrOffer.length > 0
    ) {
      const ownsReq = offer.requiresMembershipOrOffer.some((reqId) =>
        args.constraints.ownedMemberships.includes(reqId),
      );
      if (!ownsReq) continue;
    }

    const { priceKrw, appliedVip, appliedOwnedDiscountKrw } = resolveOfferPrice(
      offer,
      args.constraints,
    );

    const isOwnedPerk =
      appliedOwnedDiscountKrw > 0 ||
      Boolean(
        offer.requiresMembershipOrOffer &&
          offer.requiresMembershipOrOffer.some((reqId) =>
            args.constraints.ownedMemberships.includes(reqId),
          ),
      );
    const isCarrierPerk =
      appliedVip ||
      Boolean(
        offer.carriers &&
          offer.carriers.includes(args.constraints.carrier) &&
          args.constraints.carrier !== 'MVNO',
      );
    const isStudentPerk = Boolean(
      offer.requiresStudent && args.constraints.isStudent,
    );

    // Only treat single-brand or owned-unlocked offers cleanly for reverse discovery
    if (offer.covers.length !== 1 && !isOwnedPerk) continue;

    for (const brandId of offer.covers) {
      if (selectedSet.has(brandId)) continue;
      const brand = catalog.brands.find((b) => b.id === brandId);
      if (!brand) continue;

      const directPriceKrw = getBrandDirectPriceKrw(brandId, fxRate, catalog);
      const monthlySavingsKrw = directPriceKrw - priceKrw;
      if (monthlySavingsKrw <= 0) continue;

      const reasonTag: HiddenBenefitOpportunity['reasonTag'] = isOwnedPerk
        ? '보유 멤버십 혜택'
        : isStudentPerk
          ? '대학생 공식 할인'
          : isCarrierPerk
            ? '통신사·VIP 전용'
            : '공식 결합 특가';

      const existing = bestByBrand.get(brandId);
      if (!existing || monthlySavingsKrw > existing.monthlySavingsKrw) {
        bestByBrand.set(brandId, {
          brandId,
          brandName: brand.name,
          category: brand.uiCategory,
          offer,
          directPriceKrw,
          effectivePriceKrw: priceKrw,
          monthlySavingsKrw,
          reasonTag,
        });
      }
    }
  }

  const opportunities = Array.from(bestByBrand.values()).sort(
    (a, b) => b.monthlySavingsKrw - a.monthlySavingsKrw,
  );

  // Separate non-numeric guides (cards & MVNO lifetime plans)
  const ownedCardSet = new Set(args.ownedCardIds);
  const relevantCats = new Set([
    ...args.selectedBrandIds
      .map((id) => catalog.brands.find((b) => b.id === id)?.uiCategory)
      .filter(Boolean),
    ...opportunities.map((o) => o.category),
  ]);
  const wantsAi = relevantCats.has('ai');
  const wantsOtt =
    relevantCats.has('ott') ||
    relevantCats.has('music') ||
    relevantCats.has('membership');

  const cardGuides = catalog.advisoryCards.filter((card) => {
    if (ownedCardSet.has(card.id)) return true;
    if (ownedCardSet.size > 0) return false;
    if (card.category === 'both') return wantsAi || wantsOtt || relevantCats.size === 0;
    if (card.category === 'ai') return wantsAi;
    return wantsOtt;
  });

  const mvnoGuides =
    args.constraints.carrier === 'MVNO'
      ? Object.entries(catalog.mvnoGuides).map(([brandId, guide]) => ({
          brandId,
          brandName: catalog.brands.find((b) => b.id === brandId)?.name ?? brandId,
          ...guide,
        }))
      : [];

  return { opportunities, cardGuides, mvnoGuides };
}
