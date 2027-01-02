import type { AiPlanLevel, AiPlans, BrandDef, CatalogLedger, OfferDef } from './types';

export function findHigherPlan(brand: BrandDef | undefined, level: AiPlanLevel | undefined) {
  return level ? brand?.higherPlans?.find((plan) => plan.level === level) : undefined;
}

/** 외부 입력에서 온 값 중 원장에 있는 요금제만 남긴다. */
export function sanitizeAiPlans(raw: unknown, brands: BrandDef[]): AiPlans | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const entries = brands.flatMap((brand) => {
    const plan = findHigherPlan(brand, (raw as AiPlans)[brand.id]);
    return plan ? [[brand.id, plan.level] as const] : [];
  });
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/**
 * 고른 상위 요금제의 가격으로 바꾼 원장. 기본 요금제의 할인은 상위 요금제에 쓸 수 없으므로
 * 그 구독이 들어간 할인 경로를 모두 빼고 공식 웹 결제만 남긴다.
 */
export function applyAiPlans(catalog: CatalogLedger, aiPlans: AiPlans | undefined): CatalogLedger {
  if (!aiPlans) return catalog;
  const planOffers: OfferDef[] = [];
  const brands = catalog.brands.map((brand) => {
    const plan = findHigherPlan(brand, aiPlans[brand.id]);
    if (!plan) return brand;
    planOffers.push({
      id: `plan-${brand.id}-${plan.level}`,
      name: `${brand.name} ${plan.label}`,
      hubName: '공식 웹',
      covers: [brand.id],
      priceKrw: plan.directPriceKrw,
      priceType: plan.usdPrice === undefined ? 'fixed' : 'fx_dynamic',
      usdPrice: plan.usdPrice,
      hasAds: false,
      requiresContract: false,
      requiresAnnual: false,
      requiresStudent: false,
      sourceUrl: brand.officialUrl,
      checkedAt: plan.checkedAt,
      steps: [`${brand.name} 공식 웹에서 ${plan.label} 결제`],
    });
    return {
      ...brand,
      directPriceKrw: plan.directPriceKrw,
      usdPrice: plan.usdPrice,
      iosPriceKrw: undefined,
      tierLabel: plan.label,
    };
  });
  if (planOffers.length === 0) return catalog;
  const planned = new Set(planOffers.flatMap((offer) => offer.covers));
  const addOns = new Set(
    [...planned].filter((id) =>
      findHigherPlan(
        catalog.brands.find((brand) => brand.id === id),
        aiPlans[id],
      )?.addOn,
    ),
  );
  // 추가 상품을 고른 구독만 묶음에서 빼고, 묶음의 다른 구독(쿠팡 와우)은 할인 조건을 지킨다.
  const remaining = catalog.offers.flatMap((offer) => {
    if (!offer.covers.some((id) => planned.has(id))) return [offer];
    if (!offer.covers.every((id) => !planned.has(id) || addOns.has(id))) return [];
    const covers = offer.covers.filter((id) => !planned.has(id));
    return covers.length > 0 ? [{ ...offer, covers }] : [];
  });
  return {
    ...catalog,
    brands,
    offers: [
      ...remaining,
      ...planOffers,
    ],
  };
}
