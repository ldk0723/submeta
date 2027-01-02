import type { LockedSavingsView, RedPenDiagnosis } from './redPenDiagnosis';
import type { BrandDef, OfferDef } from './types';

/** 이 상품으로 쓸 때 정가 기준보다 낮아지는 요금제 이름. 같은 요금제면 null. */
export function getLowerTierLabel(offer: OfferDef, brand: BrandDef | undefined): string | null {
  return brand?.lowerTier && offer.lowerTierBrandIds?.includes(brand.id)
    ? brand.lowerTier.label
    : null;
}

export interface SavingsSplit {
  /** 쓰던 요금제 그대로, 결제하는 곳만 바꿔서 아끼는 금액 */
  sameTierKrw: number;
  /** 광고형·베이직처럼 낮은 요금제로 바꿔서 아끼는 금액 */
  lowerTierKrw: number;
  appStoreKrw: number;
  /** 다른 구독으로 갈아타서 아끼는 금액 */
  swapKrw: number;
}

/** 화면에 크게 보이는 절약액을 남김없이 나눈다. 네 값의 합은 언제나 그 절약액과 같다. */
export function splitSavings(diagnosis: RedPenDiagnosis, savings: LockedSavingsView): SavingsSplit {
  const swapKrw = Math.min(savings.swapExtraSavingsKrw, savings.totalSavingsVsAnchorKrw);
  let rest = savings.totalSavingsVsAnchorKrw - swapKrw;
  const appStoreKrw = Math.min(diagnosis.confirmedAppStoreTaxKrw, rest);
  rest -= appStoreKrw;
  const lowerTierKrw = Math.min(diagnosis.lowerTierCutKrw, rest);
  return { sameTierKrw: rest - lowerTierKrw, lowerTierKrw, appStoreKrw, swapKrw };
}

export interface SavingsRow {
  key: keyof SavingsSplit;
  label: string;
  cutKrw: number;
}

const ROW_LABELS: Array<[keyof SavingsSplit, string]> = [
  ['sameTierKrw', '같은 요금제로 할인'],
  ['lowerTierKrw', '요금제를 낮춰서'],
  ['appStoreKrw', '앱스토어 대신 웹 결제'],
  ['swapKrw', '다른 구독으로 바꿔서'],
];

export function getSavingsRows(split: SavingsSplit): SavingsRow[] {
  return ROW_LABELS.map(([key, label]) => ({ key, label, cutKrw: split[key] })).filter(
    (row) => row.cutKrw > 0,
  );
}

/** 요금제를 낮춘 구독을 말로 적는다. 예: "넷플릭스는 광고형, Spotify는 베이직" */
export function describeLowerTiers(diagnosis: RedPenDiagnosis): string {
  return diagnosis.lineItems
    .filter((line) => line.lowerTierLabel)
    .map((line) => `${line.brandName} ${line.lowerTierLabel}`)
    .join(', ');
}

/** 고른 상품들 가운데 낮은 요금제로 바뀌는 구독을 "넷플릭스 광고형, Spotify 베이직"처럼 적는다. */
export function describeOfferLowerTiers(
  offers: readonly OfferDef[],
  brands: readonly BrandDef[],
): string {
  return brands
    .flatMap((brand) => {
      const label = offers.map((offer) => getLowerTierLabel(offer, brand)).find(Boolean);
      return label ? [`${brand.name} ${label}`] : [];
    })
    .join(', ');
}
