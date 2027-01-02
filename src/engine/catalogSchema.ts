import type { BrandDef, CatalogLedger } from './types';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(val: unknown): val is string {
  if (typeof val !== 'string' || !ISO_DATE_RE.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() + 1 === m &&
    dt.getUTCDate() === d
  );
}

function isHttpsUrl(val: unknown): val is string {
  return typeof val === 'string' && val.startsWith('https://');
}

function isNonNegativeFinite(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0;
}

export type CatalogValidationResult =
  | { ok: true; ledger: CatalogLedger }
  | { ok: false; errors: string[] };

export function validateCatalogLedger(raw: unknown): CatalogValidationResult {
  const errors: string[] = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['catalog must be a JSON object'] };
  }

  const obj = raw as Record<string, unknown>;

  if (obj.schemaVersion !== 1) {
    errors.push(`unsupported schemaVersion: ${String(obj.schemaVersion)}`);
  }
  if (!isValidIsoDate(obj.catalogCheckedAt)) {
    errors.push(
      `invalid catalogCheckedAt format: ${String(obj.catalogCheckedAt)}`,
    );
  }

  if (!Array.isArray(obj.brands) || obj.brands.length === 0) {
    errors.push('brands must be a non-empty array');
  }
  if (!Array.isArray(obj.offers) || obj.offers.length === 0) {
    errors.push('offers must be a non-empty array');
  }
  if (!Array.isArray(obj.presets)) {
    errors.push('presets must be an array');
  }
  if (!Array.isArray(obj.advisoryCards)) {
    errors.push('advisoryCards must be an array');
  }
  if (
    !obj.mvnoGuides ||
    typeof obj.mvnoGuides !== 'object' ||
    Array.isArray(obj.mvnoGuides)
  ) {
    errors.push('mvnoGuides must be an object map');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const brands = obj.brands as Array<Record<string, unknown>>;
  const offers = obj.offers as Array<Record<string, unknown>>;
  const presets = obj.presets as Array<Record<string, unknown>>;
  const advisoryCards = obj.advisoryCards as Array<Record<string, unknown>>;
  const mvnoGuides = obj.mvnoGuides as Record<string, Record<string, unknown>>;

  const brandIds = new Set<string>();
  for (const b of brands) {
    const id = typeof b?.id === 'string' ? b.id : '';
    if (!id) {
      errors.push('brand missing string id');
      continue;
    }
    if (brandIds.has(id)) {
      errors.push(`duplicate brand id: ${id}`);
    }
    brandIds.add(id);

    if (!isHttpsUrl(b.officialUrl)) {
      errors.push(`non-HTTPS brand officialUrl: ${id} -> ${String(b.officialUrl)}`);
    }
    if (!isHttpsUrl(b.cancelUrl)) {
      errors.push(`non-HTTPS brand cancelUrl: ${id} -> ${String(b.cancelUrl)}`);
    }
    if (!isNonNegativeFinite(b.directPriceKrw)) {
      errors.push(`invalid brand directPriceKrw: ${id}`);
    }
    if (b.iosPriceKrw !== undefined && !isNonNegativeFinite(b.iosPriceKrw)) {
      errors.push(`invalid brand iosPriceKrw: ${id}`);
    }
    if (b.usdPrice !== undefined && !isNonNegativeFinite(b.usdPrice)) {
      errors.push(`invalid brand usdPrice: ${id}`);
    }
    if (
      b.higherPlans !== undefined &&
      (!Array.isArray(b.higherPlans) ||
        b.higherPlans.some(
          (plan) =>
            (plan?.level !== 'high' && plan?.level !== 'top' && plan?.level !== 'past') ||
            typeof plan.label !== 'string' ||
            !isNonNegativeFinite(plan.directPriceKrw) ||
            !Array.isArray(plan.keywords) ||
            !isValidIsoDate(plan.checkedAt),
        ))
    ) {
      errors.push(`invalid brand higherPlans: ${id}`);
    }
  }

  const brandsWithLowerTier = new Set<string>();
  for (const b of brands) {
    if (b?.lowerTier === undefined) continue;
    const tier = b.lowerTier as Record<string, unknown>;
    if (typeof tier?.label !== 'string' || !tier.label || !isNonNegativeFinite(tier.priceKrw)) {
      errors.push(`invalid brand lowerTier: ${String(b.id)}`);
    } else {
      brandsWithLowerTier.add(String(b.id));
    }
  }

  const offerIds = new Set<string>();
  for (const o of offers) {
    const id = typeof o?.id === 'string' ? o.id : '';
    if (!id) {
      errors.push('offer missing string id');
      continue;
    }
    if (offerIds.has(id)) {
      errors.push(`duplicate offer id: ${id}`);
    }
    offerIds.add(id);

    if (!Array.isArray(o.covers) || o.covers.length === 0) {
      errors.push(`offer covers must be non-empty array: ${id}`);
    } else {
      for (const coveredId of o.covers) {
        if (typeof coveredId !== 'string' || !brandIds.has(coveredId)) {
          errors.push(`unknown brand ref in offer ${id}: ${String(coveredId)}`);
        }
      }
    }

    if (
      o.lowerTierBrandIds !== undefined &&
      (!Array.isArray(o.lowerTierBrandIds) ||
        o.lowerTierBrandIds.some(
          (brandId) =>
            !brandsWithLowerTier.has(String(brandId)) ||
            !Array.isArray(o.covers) ||
            !o.covers.includes(brandId),
        ))
    ) {
      errors.push(`invalid offer lowerTierBrandIds: ${id}`);
    }
    if (!isHttpsUrl(o.sourceUrl)) {
      errors.push(`non-HTTPS offer sourceUrl: ${id} -> ${String(o.sourceUrl)}`);
    }
    if (!isValidIsoDate(o.checkedAt)) {
      errors.push(`invalid offer checkedAt: ${id} -> ${String(o.checkedAt)}`);
    }
    if (o.expiresAt !== undefined && !isValidIsoDate(o.expiresAt)) {
      errors.push(`invalid offer expiresAt: ${id} -> ${String(o.expiresAt)}`);
    }
    if (!isNonNegativeFinite(o.priceKrw)) {
      errors.push(`invalid offer priceKrw: ${id}`);
    }
    if (o.usdPrice !== undefined && !isNonNegativeFinite(o.usdPrice)) {
      errors.push(`invalid offer usdPrice: ${id}`);
    }
    if (o.vipDiscountKrw !== undefined && !isNonNegativeFinite(o.vipDiscountKrw)) {
      errors.push(`invalid offer vipDiscountKrw: ${id}`);
    }
  }

  const presetIds = new Set<string>();
  for (const p of presets) {
    const id = typeof p?.id === 'string' ? p.id : '';
    if (!id) {
      errors.push('preset missing string id');
      continue;
    }
    if (presetIds.has(id)) {
      errors.push(`duplicate preset id: ${id}`);
    }
    presetIds.add(id);
    if (!Array.isArray(p.brandIds) || p.brandIds.length === 0) {
      errors.push(`preset brandIds must be non-empty array: ${id}`);
    } else {
      for (const bid of p.brandIds) {
        if (typeof bid !== 'string' || !brandIds.has(bid)) {
          errors.push(`unknown brand ref in preset ${id}: ${String(bid)}`);
        }
      }
    }
    if (
      !Array.isArray(p.picks) ||
      p.picks.length === 0 ||
      p.picks.some((pick) => typeof pick?.question !== 'string' || !(pick.take > 0))
    ) {
      errors.push(`preset picks must name a question and a count: ${id}`);
    }
  }

  const cardIds = new Set<string>();
  for (const c of advisoryCards) {
    const id = typeof c?.id === 'string' ? c.id : '';
    if (!id) {
      errors.push('advisoryCard missing string id');
      continue;
    }
    if (cardIds.has(id)) {
      errors.push(`duplicate advisoryCard id: ${id}`);
    }
    cardIds.add(id);
    if (!isHttpsUrl(c.sourceUrl)) {
      errors.push(`non-HTTPS advisoryCard sourceUrl: ${id}`);
    }
    if (!isValidIsoDate(c.checkedAt)) {
      errors.push(`invalid advisoryCard checkedAt: ${id}`);
    }
  }

  for (const [key, guide] of Object.entries(mvnoGuides)) {
    if (!guide || typeof guide !== 'object' || !isHttpsUrl(guide.sourceUrl)) {
      errors.push(`invalid mvnoGuide entry: ${key}`);
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, ledger: raw as CatalogLedger };
}

export function buildCatalogIndex(ledger: CatalogLedger): {
  brandById: Record<string, BrandDef>;
} {
  const brandById = Object.fromEntries(ledger.brands.map((b) => [b.id, b]));
  return { brandById };
}
