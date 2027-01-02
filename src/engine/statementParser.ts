import { applyAiPlans } from './aiPlans';
import { calcDynamicKrw, DEFAULT_CATALOG, DEFAULT_FX_RATE } from './catalog';
import { buildCatalogIndex } from './catalogSchema';
import { getBrandDirectPriceKrw } from './optimizer';
import type { AiPlans, BrandDef, CatalogLedger, HigherPlanDef } from './types';

export interface ParsedStatementItem {
  brandId: string;
  brandName: string;
  rawLine: string;
  detectedAmountKrw: number | null;
  currency: 'KRW' | 'USD' | 'UNKNOWN';
  isIosInApp: boolean;
  iosReason: 'merchant-keyword' | 'amount-match' | null;
  /**
   * 금액을 그대로 쓰지 못했거나 설명이 필요한 경우.
   * missing: 금액을 못 찾음, not-monthly: 월 요금으로 보기엔 너무 큼(둘 다 정가로 계산),
   * above-list: 기준 요금제보다 비싸게 내는 중(입력 금액으로 계산)
   */
  amountNote: 'missing' | 'not-monthly' | 'above-list' | null;
}

export interface ParsedStatementResult {
  items: ParsedStatementItem[];
  brandIds: string[];
  detectedIosBrandIds: string[];
  pastedAmountsByBrand: Record<string, number>;
  unrecognizedLines: string[];
  totalDetectedKrw: number;
  /** 금액이나 이름으로 알아본 상위 AI 요금제 */
  aiPlans?: AiPlans;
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
  'baemin-club': ['배민클럽', '배민 클럽', 'baemin club'],
  'yogipass-x': ['요기패스x', '요기패스 x', '요기패스', 'yogipass'],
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

/** 정가의 3배를 넘으면 연간 결제나 다른 상품으로 보고 월 지출로 쓰지 않는다. */
const MAX_MONTHLY_MULTIPLE = 3;

/** 결제 문자에서 금액으로 오해할 수 있는 날짜, 시각, 누적 금액을 지운다. */
function stripStatementNoise(text: string): string {
  return text
    .replace(/(?:누적|잔액|한도|잔여)[^\d\n]{0,8}[\d,]+\s*원?/g, ' ')
    .replace(/(?<![\d,.])\d{2,4}[./-]\d{1,2}[./-]\d{1,2}(?![\d,])/g, ' ')
    .replace(
      /(?<![\d,./])(?:0?[1-9]|1[0-2])\/(?:0?[1-9]|[12]\d|3[01])(?![\d,/])/g,
      ' ',
    )
    .replace(/\d{1,2}월\s*\d{1,2}일/g, ' ')
    .replace(/(?<!\d)\d{1,2}:\d{2}(?::\d{2})?(?!\d)/g, ' ');
}

/** 한 줄에 구독이 여러 개면 금액을 기준으로 나눈다. */
function splitMultiBrandLine(line: string): string[] {
  const amountFirst = /^\s*₩?\s*\d{1,3}(?:,\d{3})+/.test(line);
  const pieces = amountFirst
    ? line.split(/\s+(?=₩?\s*\d{1,3}(?:,\d{3})+)/)
    : line.split(/(?<=원|\d{3}|\$\d{1,3}|\.\d\d)\s+(?!원)/);
  return pieces.filter((piece) => findAlias(piece)).length >= 2 ? pieces : [line];
}

const CARD_NOTICE_WORDS =
  /승인|일시불|할부|개월|출금|결제|체크|카드|신용|금액|발신|web|krw|usd|원|님|신한|삼성|국민|kb|현대|롯데|하나|우리|농협|nh|비씨|bc|카카오뱅크|카카오|토스|케이뱅크|ibk|기업|은행|\S*\*\S*/gi;

/** 가게 이름 없이 금액만 있는 줄인지. 다른 가게의 금액을 가져오지 않기 위한 확인이다. */
function isAmountOnly(segment: string): boolean {
  return !/\p{L}/u.test(segment.replace(CARD_NOTICE_WORDS, ' '));
}

function findAlias(segment: string): CompiledAlias | undefined {
  const lower = segment.toLowerCase();
  return SORTED_ALIASES.find((entry) => lower.includes(entry.alias));
}

/** 가장 비싼 구독(앱스토어의 최상위 AI 요금제)까지 읽는 상한 */
const MAX_PAYMENT_KRW = 500000;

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
    if (Number.isFinite(val) && val >= 100 && val <= MAX_PAYMENT_KRW) {
      return { amountKrw: val, currency: 'KRW' };
    }
    return { amountKrw: null, currency: 'UNKNOWN' };
  }

  // Bare KRW-like number (e.g. "넷플릭스 13,500" or "Spotify 11900")
  const bareMatch = segment.match(/(?:^|\s)(\d{1,3}(?:,\d{3})+|\d{4,6})(?:\s|$)/);
  if (bareMatch) {
    const val = Number(bareMatch[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val >= 100 && val <= MAX_PAYMENT_KRW) {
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

/**
 * 결제 줄에서 상위 AI 요금제를 알아본다. 30만원대는 기본 요금제의 1년 결제액과 겹치므로
 * 금액만으로 정하지 않고 요금제 이름이 있을 때만 인정한다.
 */
function detectHigherPlan(
  brand: BrandDef,
  text: string,
  amountKrw: number | null,
  fxRate: number,
): HigherPlanDef | undefined {
  const priceOf = (plan: HigherPlanDef) =>
    plan.usdPrice === undefined ? plan.directPriceKrw : calcDynamicKrw(plan.usdPrice, fxRate);
  const plans = brand.higherPlans ?? [];
  const named = plans.filter((plan) => plan.keywords.some((word) => text.includes(word)));
  if (amountKrw === null) return named[0];
  const gap = (plan: HigherPlanDef) => Math.abs(amountKrw - priceOf(plan)) / priceOf(plan);
  // 앱스토어 결제는 웹보다 훨씬 비쌀 수 있어서, 이름이 있으면 가장 가까운 요금제로 본다.
  const [closestNamed] = [...named].sort((a, b) => gap(a) - gap(b));
  if (closestNamed && gap(closestNamed) < 0.6) return closestNamed;
  return plans.find((plan) => plan.level === 'high' && gap(plan) <= 0.12);
}

export function parseBillingStatement(
  rawText: string,
  catalog: CatalogLedger = DEFAULT_CATALOG,
  fxRate: number = DEFAULT_FX_RATE,
): ParsedStatementResult {
  const { brandById } = buildCatalogIndex(catalog);
  const clipped = rawText.slice(0, 4000);
  const segments = stripStatementNoise(clipped)
    .replace(/apple\.com\/bill/gi, 'apple.com__SLASH__bill')
    .split(/[\n/·]+|(?<!\d),(?!\d)/)
    .map((s) => s.replace(/apple\.com__SLASH__bill/gi, 'Apple.com/bill').trim())
    .flatMap(splitMultiBrandLine)
    .map((s) => s.trim())
    .filter(Boolean);

  // 카드 문자처럼 금액과 가게 이름이 다른 줄에 있으면 서로 짝을 지어 준다.
  const lines = segments.map((segment) => {
    const matched = findAlias(segment);
    const brand = matched ? brandById[matched.brandId] : undefined;
    const amount = extractAmount(segment, fxRate);
    return {
      segment,
      brand,
      amount,
      isLooseAmount: !brand && amount.amountKrw !== null && isAmountOnly(segment),
    };
  });
  const firstLoose = lines.find(
    (line) => line.isLooseAmount || (line.brand && line.amount.amountKrw === null),
  );
  const amountComesFirst = Boolean(firstLoose?.isLooseAmount);
  const takeLooseAmount = (from: number, step: 1 | -1) => {
    for (let i = from + step; i >= 0 && i < lines.length; i += step) {
      if (lines[i].brand) return null;
      if (lines[i].isLooseAmount) {
        lines[i].isLooseAmount = false;
        return lines[i].amount;
      }
    }
    return null;
  };
  lines.forEach((line, index) => {
    if (!line.brand || line.amount.amountKrw !== null) return;
    line.amount = takeLooseAmount(index, amountComesFirst ? -1 : 1) ?? line.amount;
  });

  const byBrand = new Map<string, ParsedStatementItem>();
  const aiPlans: AiPlans = {};
  const unrecognizedLines: string[] = [];

  for (const { segment, brand, amount } of lines) {
    if (!brand) {
      // 카드사 안내 문구나 금액만 있는 줄은 놓친 구독이 아니다.
      if (!isAmountOnly(segment)) unrecognizedLines.push(segment);
      continue;
    }

    const lower = segment.toLowerCase();
    const higherPlan = detectHigherPlan(brand, lower, amount.amountKrw, fxRate);
    if (higherPlan) aiPlans[brand.id] = higherPlan.level;
    const directPriceKrw = getBrandDirectPriceKrw(
      brand.id,
      fxRate,
      applyAiPlans(catalog, aiPlans),
    );
    const isNotMonthly =
      amount.amountKrw !== null && amount.amountKrw > directPriceKrw * MAX_MONTHLY_MULTIPLE;
    const amountKrw = isNotMonthly ? null : amount.amountKrw;
    const currency = amount.currency;
    const amountNote: ParsedStatementItem['amountNote'] = isNotMonthly
      ? 'not-monthly'
      : amountKrw === null
        ? 'missing'
        : null;
    const hasKeyword = detectIosKeyword(lower, brand.id);
    const hasAmountMatch =
      amountKrw !== null &&
      !aiPlans[brand.id] &&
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
        amountNote: mergedAmount === null ? existing.amountNote : null,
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
        amountNote,
      });
    }
  }

  const plannedCatalog = applyAiPlans(catalog, aiPlans);
  const items = Array.from(byBrand.values()).map((item) =>
    item.detectedAmountKrw !== null &&
    !item.isIosInApp &&
    item.detectedAmountKrw > getBrandDirectPriceKrw(item.brandId, fxRate, plannedCatalog)
      ? { ...item, amountNote: 'above-list' as const }
      : item,
  );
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
    ...(Object.keys(aiPlans).length > 0 ? { aiPlans } : {}),
  };
}
