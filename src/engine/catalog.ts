import catalogJson from '../../data/catalog.json';
import { buildCatalogIndex, validateCatalogLedger } from './catalogSchema';
import type {
  AdvisoryCardDef,
  BrandDef,
  CatalogLedger,
  GenRankCategoryKey,
  MvnoGuideEntry,
  OfferDef,
  PresetDef,
  UiCategory,
} from './types';

const validated = validateCatalogLedger(catalogJson);
if (!validated.ok) {
  throw new Error(
    `Invalid bundled data/catalog.json: ${validated.errors.join('; ')}`,
  );
}

export const DEFAULT_CATALOG: CatalogLedger = validated.ledger;
export const CATALOG_CHECKED_AT: string = DEFAULT_CATALOG.catalogCheckedAt;
export const DEFAULT_FX_RATE = 1450;
export const GENRANK_DISCLAIMER =
  '순위는 AI가 얼마나 자주 추천했는지를 센 값이고, 품질이나 판매 순위가 아니에요. GenRank.com은 이 서비스를 보증하지 않습니다.';

/** 마감일이 지나지 않아 지금도 가입할 수 있는 상품인지 본다. 날짜는 모두 YYYY-MM-DD라 문자열로 비교한다. */
export function isOfferOpen(offer: Pick<OfferDef, 'expiresAt'>, referenceDate?: string): boolean {
  return !offer.expiresAt || !referenceDate || offer.expiresAt >= referenceDate;
}

/** 결제하는 곳 이름. 상품 데이터의 '공식 웹', '학생 공식 인증' 같은 분류를 사람이 가는 곳으로 바꾼다. */
export function getSellerLabel(hubName: string): string {
  if (hubName === '공식 웹(USD)') return '공식 홈페이지(달러 결제)';
  return /^(공식|학생)/.test(hubName) ? '공식 홈페이지' : hubName;
}

/**
 * USD 정가 외화 AI 구독의 원화 청구 예상액 (부가세 10% 포함, 100원 단위 반올림)
 */
export function calcDynamicKrw(
  usdPrice: number,
  fxRate: number,
  vatRate = 0.1,
): number {
  return Math.round((usdPrice * fxRate * (1 + vatRate)) / 100) * 100;
}

export const CATEGORY_META: Record<
  UiCategory,
  { label: string; genrankKey: GenRankCategoryKey; genrankUrl: string }
> = {
  ott: {
    label: 'OTT',
    genrankKey: 'software-entertainment-videostreaming',
    genrankUrl:
      'https://www.genrank.com/ko-kr/c/software-entertainment-videostreaming',
  },
  music: {
    label: '음악',
    genrankKey: 'software-entertainment-musicstreaming',
    genrankUrl:
      'https://www.genrank.com/ko-kr/c/software-entertainment-musicstreaming',
  },
  reading: {
    label: '독서',
    genrankKey: 'content-online',
    genrankUrl: 'https://www.genrank.com/ko-kr/c/content-online',
  },
  ai: {
    label: 'AI',
    genrankKey: 'software-ai-assistants',
    genrankUrl: 'https://www.genrank.com/ko-kr/c/software-ai-assistants',
  },
  membership: {
    label: '멤버십',
    genrankKey: 'services-subscription',
    genrankUrl: 'https://www.genrank.com/ko-kr/c/services-subscription',
  },
};

export const BRANDS: BrandDef[] = DEFAULT_CATALOG.brands;
export const BRAND_BY_ID: Record<string, BrandDef> =
  buildCatalogIndex(DEFAULT_CATALOG).brandById;
export const OFFERS: OfferDef[] = DEFAULT_CATALOG.offers;
export const PRESETS: PresetDef[] = DEFAULT_CATALOG.presets;
export const ADVISORY_CARDS: AdvisoryCardDef[] = DEFAULT_CATALOG.advisoryCards;
export const MVNO_GUIDE_MAP: Record<string, MvnoGuideEntry> =
  DEFAULT_CATALOG.mvnoGuides;

export const CARRIER_LABELS: Record<'MVNO' | 'SKT' | 'KT' | 'LGU', string> = {
  MVNO: '알뜰폰',
  SKT: 'SKT',
  KT: 'KT',
  LGU: 'LG U+',
};
