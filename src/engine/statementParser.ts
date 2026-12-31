import { calcDynamicKrw, DEFAULT_CATALOG, DEFAULT_FX_RATE } from './catalog';
import { buildCatalogIndex } from './catalogSchema';
import type { CatalogLedger } from './types';

export interface ParsedStatementItem {
  brandId: string;
  brandName: string;
  rawLine: string;
  detectedAmountKrw: number | null;
  currency: 'KRW' | 'USD' | 'UNKNOWN';
  isIosInApp: boolean;
  iosReason: 'merchant-keyword' | 'amount-match' | null;
}

export interface ParsedStatementResult {
  items: ParsedStatementItem[];
  brandIds: string[];
  detectedIosBrandIds: string[];
  pastedAmountsByBrand: Record<string, number>;
  unrecognizedLines: string[];
  totalDetectedKrw: number;
}

export interface SampleStatementDef {
  id: 'month-end-ios' | 'ott-4-stack' | 'office-ai-yt';
  label: string;
  text: string;
}

export const SAMPLE_STATEMENTS: SampleStatementDef[] = [
  {
    id: 'month-end-ios',
    label: '월말 7.3만(iOS 2건)',
    text: 'Apple.com/bill ChatGPT 33,000원 / 넷플릭스 13,500원 / Spotify 11,900원 / 앱스토어 밀리의 서재 14,900원',
  },
  {
    id: 'ott-4-stack',
    label: 'OTT 4종 동시결제',
    text: '넷플릭스 13,500원 · 티빙 13,500원 · 웨이브 10,900원 · 디즈니+ 11,500원',
  },
  {
    id: 'office-ai-yt',
    label: '직장인 AI+유튜브',
    text: 'OpenAI 31,900원 / App Store YouTube Premium 19,500원 / 네이버플러스 4,900원',
  },
];

const BRAND_ALIASES: Record<string, string[]> = {
  'youtube-music': ['youtube music', 'yt music', '유튜브 뮤직', '유튜브뮤직'],
  'youtube-premium': [
    'youtube premium',
    'yt premium',
    '유튜브 프리미엄',
    '유튜브프리미엄',
    '유튜브',
    'youtube',
  ],
  'coupang-play': ['coupang play', '쿠팡플레이', '쿠플'],
  'coupang-wow': ['coupang wow', '쿠팡 와우', '쿠팡와우', '로켓와우'],
  'naver-membership': [
    'naver plus',
    'naver membership',
    '네이버플러스 멤버십',
    '네이버 플러스',
    '네이버플러스',
    '네이버 멤버십',
    '네이버멤버십',
  ],
  'apple-music': ['apple music', '애플뮤직', '애플 뮤직'],
  'disney-plus': ['disney+', 'disney plus', '디즈니플러스', '디즈니+', '디즈니', 'disney'],
  'ridi-select': ['ridi select', '리디셀렉트', '리디 셀렉트', '리디'],
  netflix: ['netflix', '넷플릭스', '넷플'],
  tving: ['tving', '티빙'],
  wavve: ['wavve', '웨이브'],
  spotify: ['spotify', '스포티파이'],
  melon: ['melon', '멜론'],
  genie: ['genie music', '지니뮤직', '지니 뮤직', '지니', 'genie'],
  flo: ['flo', '플로'],
  millie: ['millie', '밀리의 서재', '밀리의서재', '밀리'],
  willa: ['willa', '윌라'],
  chatgpt: ['chatgpt plus', 'chatgpt', 'gpt plus', 'openai', '챗지피티', '챗gpt'],
  claude: ['claude pro', 'claude', 'anthropic', '클로드'],
  gemini: ['google ai pro', 'google one', 'google gemini', 'google ai', 'gemini', '제미나이'],
  perplexity: ['perplexity pro', 'perplexity', '퍼플렉시티'],
};

interface CompiledAlias {
  brandId: string;
  alias: string;
}

const SORTED_ALIASES: CompiledAlias[] = Object.entries(BRAND_ALIASES)
  .flatMap(([brandId, aliases]) =>
    aliases.map((alias) => ({ brandId, alias: alias.toLowerCase() })),
  )
  .sort((a, b) => b.alias.length - a.alias.length);

const STRONG_IOS_KEYWORDS = [
  'apple.com/bill',
  'app store',
  '앱스토어',
  '인앱',
  'itunes',
];

function extractAmount(
  segment: string,
  fxRate: number,
): { amountKrw: number | null; currency: 'KRW' | 'USD' | 'UNKNOWN' } {
  // Check USD first ($20, USD 20, 20.00$)
  const usdMatch =
    segment.match(/\$\s*(\d+(?:\.\d{1,2})?)/i) ??
    segment.match(/USD\s*(\d+(?:\.\d{1,2})?)/i) ??
    segment.match(/(\d+(?:\.\d{1,2})?)\s*\$/i);
  if (usdMatch) {
    const usd = Number(usdMatch[1]);
    if (Number.isFinite(usd) && usd > 0 && usd <= 300) {
      return { amountKrw: calcDynamicKrw(usd, fxRate), currency: 'USD' };
    }
  }

  // KRW with explicit unit (₩14,900 / 33,000원)
  const krwExplicit =
    segment.match(/₩\s*(\d{1,3}(?:,\d{3})+|\d{3,6})/) ??
    segment.match(/(\d{1,3}(?:,\d{3})+|\d{3,6})\s*원/);
  if (krwExplicit) {
    const val = Number(krwExplicit[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val >= 100 && val <= 200000) {
      return { amountKrw: val, currency: 'KRW' };
    }
    return { amountKrw: null, currency: 'UNKNOWN' };
  }

  // Bare KRW-like number (e.g. "넷플릭스 13,500" or "Spotify 11900")
  const bareMatch = segment.match(/(?:^|\s)(\d{1,3}(?:,\d{3})+|\d{4,6})(?:\s|$)/);
  if (bareMatch) {
    const val = Number(bareMatch[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val >= 100 && val <= 200000) {
      return { amountKrw: val, currency: 'KRW' };
    }
  }

  return { amountKrw: null, currency: 'UNKNOWN' };
}

function detectIosKeyword(lowerSegment: string, matchedBrandId: string): boolean {
  if (STRONG_IOS_KEYWORDS.some((kw) => lowerSegment.includes(kw))) {
    return true;
  }
  if (lowerSegment.includes('apple')) {
    if (matchedBrandId === 'apple-music') {
      const stripped = lowerSegment.replace(/apple\s*music/g, '').trim();
      return stripped.includes('apple');
    }
    return true;
  }
  return false;
}

export function parseBillingStatement(
  rawText: string,
  catalog: CatalogLedger = DEFAULT_CATALOG,
  fxRate: number = DEFAULT_FX_RATE,
): ParsedStatementResult {
  const { brandById } = buildCatalogIndex(catalog);
  const clipped = rawText.slice(0, 4000);
  const segments = clipped
    .replace(/apple\.com\/bill/gi, 'apple.com__SLASH__bill')
    .split(/[\n/·]+|(?<!\d),(?!\d)/)
    .map((s) => s.replace(/apple\.com__SLASH__bill/gi, 'Apple.com/bill').trim())
    .filter(Boolean);

  const byBrand = new Map<string, ParsedStatementItem>();
  const unrecognizedLines: string[] = [];

  for (const segment of segments) {
    const lower = segment.toLowerCase();
    const matched = SORTED_ALIASES.find((entry) => lower.includes(entry.alias));
    if (!matched || !brandById[matched.brandId]) {
      unrecognizedLines.push(segment);
      continue;
    }

    const brand = brandById[matched.brandId];
    const { amountKrw, currency } = extractAmount(segment, fxRate);
    const hasKeyword = detectIosKeyword(lower, brand.id);
    const hasAmountMatch =
      amountKrw !== null &&
      brand.iosPriceKrw !== undefined &&
      amountKrw >= brand.iosPriceKrw - 500;
    const isIosInApp = hasKeyword || hasAmountMatch;
    const iosReason: ParsedStatementItem['iosReason'] = hasKeyword
      ? 'merchant-keyword'
      : hasAmountMatch
        ? 'amount-match'
        : null;

    const existing = byBrand.get(brand.id);
    if (existing) {
      const mergedAmount =
        existing.detectedAmountKrw !== null && amountKrw !== null
          ? Math.max(existing.detectedAmountKrw, amountKrw)
          : (amountKrw ?? existing.detectedAmountKrw);
      byBrand.set(brand.id, {
        ...existing,
        detectedAmountKrw: mergedAmount,
        currency:
          mergedAmount === amountKrw ? currency : existing.currency,
        isIosInApp: existing.isIosInApp || isIosInApp,
        iosReason: existing.iosReason ?? iosReason,
      });
    } else {
      byBrand.set(brand.id, {
        brandId: brand.id,
        brandName: brand.name,
        rawLine: segment,
        detectedAmountKrw: amountKrw,
        currency,
        isIosInApp,
        iosReason,
      });
    }
  }

  const items = Array.from(byBrand.values());
  const brandIds = items.map((i) => i.brandId);
  const detectedIosBrandIds = items
    .filter((i) => i.isIosInApp)
    .map((i) => i.brandId);
  const pastedAmountsByBrand: Record<string, number> = {};
  let totalDetectedKrw = 0;

  for (const item of items) {
    if (item.detectedAmountKrw !== null) {
      pastedAmountsByBrand[item.brandId] = item.detectedAmountKrw;
      totalDetectedKrw += item.detectedAmountKrw;
    }
  }

  return {
    items,
    brandIds,
    detectedIosBrandIds,
    pastedAmountsByBrand,
    unrecognizedLines,
    totalDetectedKrw,
  };
}
