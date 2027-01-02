import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import { isOfferOpen } from '../src/engine/catalog';
import { getBrandDirectPriceKrw, optimizeBundle } from '../src/engine/optimizer';
import {
  FLESH_STOPS,
  POTATO_BODY,
  POTATO_EYES,
  SKIN_STOPS,
  unpeeledPath,
} from '../src/engine/potatoShape';
import { getDefaultBrandIds } from '../src/engine/presets';
import type {
  CatalogLedger,
  GenRankCategoryKey,
  SnapshotCategoryData,
  SnapshotData,
  SnapshotQuestion,
  UserConstraints,
} from '../src/engine/types';
import type { ToolKey } from '../src/router';

export type OgKind =
  | 'home'
  | 'categories'
  | 'brands'
  | 'questions'
  | 'brand'
  | 'category'
  | 'question'
  | 'tool';

export interface OgPayload {
  title: string;
  metric: string;
  metricSub: string;
  footerLine: string;
  /** 그림 속 감자가 벗겨진 정도(0~100). 할인율이나 비율에 맞춘다. */
  peeledPct?: number;
}

const VALID_TOOLS = new Set<ToolKey>(['budget', 'benefits', 'split']);

const TOOL_TITLES: Record<ToolKey, string> = {
  budget: '한 달 예산 안에서 구독 고르기',
  benefits: '내가 이미 받을 수 있는 할인 찾기',
  split: '가족과 나눠 내면 한 사람 몫은?',
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatKrw(amount: number): string {
  return `${Math.round(amount).toLocaleString('ko-KR')}원`;
}

function buildDefaultConstraints(
  fxRate: number,
  referenceDate: string,
): UserConstraints {
  return {
    carrier: 'MVNO',
    allowAds: true,
    allowContract: false,
    allowAnnual: false,
    isStudent: false,
    ownedMemberships: [],
    referenceDate,
    fxRate,
    uplusVip: false,
  };
}

function estimateDisplayWidth(text: string): number {
  let width = 0;
  for (const ch of text) {
    width += ch.charCodeAt(0) > 127 ? 1.8 : 1;
  }
  return width;
}

function truncateWithEllipsis(text: string, maxUnits: number): string {
  const ellipsis = '…';
  const ellipsisWidth = estimateDisplayWidth(ellipsis);
  const trimmed = text.trimEnd();
  if (estimateDisplayWidth(trimmed) + ellipsisWidth <= maxUnits) {
    return `${trimmed}${ellipsis}`;
  }
  const chars = Array.from(trimmed);
  while (chars.length > 0) {
    chars.pop();
    const candidate = chars.join('').trimEnd();
    if (estimateDisplayWidth(candidate) + ellipsisWidth <= maxUnits) {
      return `${candidate}${ellipsis}`;
    }
  }
  return ellipsis;
}

function wrapTitleLines(title: string, maxUnits = 34): string[] {
  if (estimateDisplayWidth(title) <= maxUnits) {
    return [title];
  }

  const words = title.split(/\s+/).filter(Boolean);
  if (words.length <= 1) {
    return [truncateWithEllipsis(title, maxUnits)];
  }

  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && estimateDisplayWidth(candidate) > maxUnits) {
      lines.push(current);
      if (lines.length === 2) {
        lines[1] = truncateWithEllipsis(lines[1], maxUnits);
        return lines;
      }
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) {
    if (lines.length === 1 && estimateDisplayWidth(current) > maxUnits) {
      lines.push(truncateWithEllipsis(current, maxUnits));
    } else if (lines.length >= 2) {
      lines[1] = truncateWithEllipsis(lines[1], maxUnits);
    } else {
      lines.push(current);
    }
  }
  return lines.slice(0, 2);
}

function findQuestion(
  snapshot: SnapshotData,
  slug: string,
): { category: SnapshotCategoryData; question: SnapshotQuestion } | null {
  for (const category of Object.values(snapshot.categories)) {
    const question = category.questions.find((q) => q.slug === slug);
    if (question) return { category, question };
  }
  return null;
}

function resolveFontFiles(explicitFiles?: string[]): string[] {
  const candidates = explicitFiles ?? [
    path.resolve(process.cwd(), 'server/assets/og-font.otf'),
    path.resolve(process.cwd(), 'server/assets/og-font.ttf'),
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
    '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',
  ];
  return candidates.filter((filePath) => fs.existsSync(filePath));
}

function getCutPct(beforeKrw: number, afterKrw: number): number {
  return beforeKrw > 0 ? Math.max(0, (1 - afterKrw / beforeKrw) * 100) : 0;
}

function buildOgPayload(args: {
  kind: OgKind;
  slug?: string;
  snapshot: SnapshotData;
  catalog: CatalogLedger;
  fxRate: number;
  referenceDate: string;
}): OgPayload | null {
  const { kind, slug, snapshot, catalog, fxRate, referenceDate } = args;
  const constraints = buildDefaultConstraints(fxRate, referenceDate);
  const openOfferCount = catalog.offers.filter((offer) => isOfferOpen(offer, referenceDate)).length;
  const footerLine = `출처: GenRank.com, 측정 주 ${snapshot.weekStart}. 요금 계산: 감자 깎기`;

  if (kind === 'home') {
    const basic = optimizeBundle(
      getDefaultBrandIds(snapshot, catalog),
      constraints,
      catalog,
      snapshot,
    );
    return {
      title: '내 구독료, 껍질만 깎아요',
      metric: `월 -${formatKrw(basic.directTotalKrw - basic.optimalTotalKrw)}`,
      metricSub: `예시 조합 ${formatKrw(basic.directTotalKrw)}을 ${formatKrw(basic.optimalTotalKrw)}으로`,
      footerLine,
      peeledPct: getCutPct(basic.directTotalKrw, basic.optimalTotalKrw),
    };
  }

  const audit = snapshot.globalAudit;
  const missedAnswers = audit.totalAuditedResponses - audit.officialRouteMentions;

  if (kind === 'categories') {
    const catCount = Object.keys(snapshot.categories).length;
    return {
      title: 'AI는 어떤 구독을 가장 많이 추천할까요?',
      metric: `${catCount}개 분야 순위`,
      metricSub: `AI에게 물은 질문 ${snapshot.totalQuestions}개로 낸 순위예요`,
      footerLine,
      peeledPct: 0,
    };
  }

  if (kind === 'brands') {
    return {
      title: `구독 ${catalog.brands.length}개, 얼마까지 깎일까요?`,
      metric: `공식 상품 ${openOfferCount}개 비교`,
      metricSub: '정가와 통신사, 묶음, 학생 할인을 같이 봐요',
      footerLine,
    };
  }

  if (kind === 'questions') {
    return {
      title: 'AI가 빠뜨린 구독 할인',
      metric: `${audit.totalAuditedResponses}개 중 ${missedAnswers}개`,
      metricSub: '공식 할인을 알려주지 않은 AI 답변이에요',
      footerLine,
      peeledPct: audit.officialRouteRatePct,
    };
  }

  if (!slug) {
    return null;
  }

  if (kind === 'brand') {
    const brand = catalog.brands.find((b) => b.id === slug);
    if (!brand) return null;
    const category = snapshot.categories[brand.genrankCategoryKey];
    const ranking = category?.rankings.find(
      (r) => r.slug === brand.genrankSlug,
    );
    const directPriceKrw = getBrandDirectPriceKrw(brand.id, fxRate, catalog);
    const optimized = optimizeBundle(
      [brand.id],
      constraints,
      catalog,
      snapshot,
    );
    const optimalPriceKrw = optimized.optimalTotalKrw;
    const savingsKrw = Math.max(0, directPriceKrw - optimalPriceKrw);
    const rankPhrase = ranking
      ? `${category.nameKo} AI 추천 ${ranking.rank}위`
      : '이번 주 순위 없음';

    return {
      title: `${brand.name} 구독료, 얼마까지 깎일까요?`,
      metric: savingsKrw > 0 ? `월 -${formatKrw(savingsKrw)}` : `월 ${formatKrw(optimalPriceKrw)}`,
      metricSub:
        savingsKrw > 0
          ? `정가 ${formatKrw(directPriceKrw)}을 ${formatKrw(optimalPriceKrw)}으로. ${rankPhrase}`
          : `공식 홈페이지가 가장 싸요. ${rankPhrase}`,
      footerLine,
      peeledPct: getCutPct(directPriceKrw, optimalPriceKrw),
    };
  }

  if (kind === 'category') {
    if (!Object.prototype.hasOwnProperty.call(snapshot.categories, slug)) {
      return null;
    }
    const category = snapshot.categories[slug as GenRankCategoryKey];
    let totalResponses = 0;
    let officialMentions = 0;
    for (const q of category.questions) {
      if (!q.audit || q.audit.totalResponses <= 0) continue;
      totalResponses += q.audit.totalResponses;
      officialMentions += q.audit.officialRouteMentions;
    }
    const top1Name = category.rankings[0]?.name ?? '순위 없음';

    return {
      title: `${category.nameKo}, AI가 가장 많이 추천한 구독은?`,
      metric: top1Name,
      metricSub:
        totalResponses > 0
          ? `답변 ${totalResponses}개 중 ${officialMentions}개만 공식 할인을 알려줬어요`
          : `이번 주 순위 ${category.rankings.length}개를 볼 수 있어요`,
      footerLine,
      peeledPct: totalResponses > 0 ? (officialMentions / totalResponses) * 100 : 0,
    };
  }

  if (kind === 'question') {
    const found = findQuestion(snapshot, slug);
    if (!found) return null;
    const { category, question } = found;
    const answers = question.audit;

    return {
      title: question.text,
      metric:
        answers && answers.totalResponses > 0
          ? `${answers.totalResponses}개 중 ${answers.officialRouteMentions}개`
          : category.nameKo,
      metricSub:
        answers && answers.totalResponses > 0
          ? '공식 할인을 알려준 AI 답변이에요'
          : `${question.weeks_measured}주 동안 AI에게 물은 질문이에요`,
      footerLine,
      peeledPct: answers?.officialRouteRatePct ?? 0,
    };
  }

  if (kind === 'tool') {
    if (!VALID_TOOLS.has(slug as ToolKey)) return null;
    const tool = slug as ToolKey;
    return {
      title: TOOL_TITLES[tool],
      metric: `공식 상품 ${openOfferCount}개`,
      metricSub: `구독 ${catalog.brands.length}개의 요금으로 계산해요`,
      footerLine,
    };
  }

  return null;
}

/** 화면과 같은 감자. pct만큼 껍질이 벗겨져 있다. */
function renderPotato(x: number, y: number, width: number, pct: number, id: string): string {
  const scale = (width / 340).toFixed(3);
  return [
    `<g transform="translate(${x}, ${y}) scale(${scale}) translate(-30, -38)">`,
    `<clipPath id="${id}"><path d="${unpeeledPath(pct)}" /></clipPath>`,
    `<path d="${POTATO_BODY}" fill="url(#flesh)" />`,
    `<g clip-path="url(#${id})">`,
    `<path d="${POTATO_BODY}" fill="url(#skin)" />`,
    ...POTATO_EYES.map(
      ([cx, cy, rx, ry, tilt]) =>
        `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#5A361B" opacity="0.62" transform="rotate(${tilt} ${cx} ${cy})" />`,
    ),
    '</g></g>',
  ].join('');
}

function renderGradient(id: string, stops: Array<[number, string]>): string {
  return `<radialGradient id="${id}" cx="34%" cy="24%" r="82%">${stops
    .map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}" />`)
    .join('')}</radialGradient>`;
}

export function buildOgSvg(payload: OgPayload): string {
  const fontFamily = 'Pretendard, Noto Sans CJK KR, Noto Sans KR, sans-serif';
  const text = (x: number, y: number, size: number, weight: number, color: string, body: string) =>
    `  <text x="${x}" y="${y}" font-family="${fontFamily}" font-size="${size}" font-weight="${weight}" fill="${color}">${body}</text>`;
  const lines = (values: string[], x: number, gap: number) =>
    values
      .map((line, index) => `<tspan x="${x}" dy="${index === 0 ? 0 : gap}">${escapeXml(line)}</tspan>`)
      .join('');

  const titleLines = wrapTitleLines(payload.title, 38);
  const metricSize = estimateDisplayWidth(payload.metric) > 20 ? 54 : 76;
  // 라임은 깎인 금액에만 쓴다.
  const showsSaving = /-[\d,.]+원/.test(payload.metric);
  const metricWidth = estimateDisplayWidth(payload.metric) * metricSize * 0.52 + 44;
  const pct = payload.peeledPct ?? 45;

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">',
    `  <defs>${renderGradient('skin', SKIN_STOPS)}${renderGradient('flesh', FLESH_STOPS)}</defs>`,
    '  <rect width="1200" height="630" fill="#FCF5E3" />',
    `  ${renderPotato(80, 62, 62, 55, 'logo')}`,
    text(158, 97, 32, 700, '#3A2415', '감자 깎기'),
    text(80, 212, 54, 700, '#3A2415', lines(titleLines, 80, 68)),
    showsSaving
      ? `  <rect x="80" y="348" width="${metricWidth.toFixed(0)}" height="102" rx="20" fill="#C9F24B" />`
      : '',
    text(showsSaving ? 102 : 80, 426, metricSize, 700, '#3A2415', escapeXml(payload.metric)),
    text(80, 498, 28, 600, '#6B4B2E', lines(wrapTitleLines(payload.metricSub, 46), 80, 38)),
    `  ${renderPotato(762, 300, 360, pct, 'hero')}`,
    text(80, 590, 20, 500, '#80603F', escapeXml(payload.footerLine)),
    '</svg>',
  ]
    .filter(Boolean)
    .join('\n');
}

export function createOgRenderer(options?: {
  fontFiles?: string[];
  maxCacheEntries?: number;
  loadSystemFonts?: boolean;
}): {
  renderPng(args: {
    kind: OgKind;
    slug?: string;
    snapshot: SnapshotData;
    catalog: CatalogLedger;
    fxRate: number;
    referenceDate: string;
  }): Buffer | null;
} {
  const maxCacheEntries = options?.maxCacheEntries ?? 100;
  const loadSystemFonts = options?.loadSystemFonts ?? true;
  const fontFiles = resolveFontFiles(options?.fontFiles);
  const hasBundledFont = fontFiles.some(
    (f) => f.endsWith('og-font.otf') || f.endsWith('og-font.ttf'),
  );
  const hasNotoCjk = fontFiles.some((f) => f.includes('NotoSansCJK'));
  const defaultFontFamily = hasBundledFont
    ? 'Pretendard'
    : hasNotoCjk
      ? 'Noto Sans CJK KR'
      : undefined;
  const cache = new Map<string, Buffer>();

  return {
    renderPng(args) {
      const { kind, slug, snapshot, fxRate } = args;
      const cacheKey = `${kind}:${slug ?? 'home'}:${snapshot.weekStart}:${Math.round(fxRate / 10) * 10}`;
      const cached = cache.get(cacheKey);
      if (cached) {
        cache.delete(cacheKey);
        cache.set(cacheKey, cached);
        return cached;
      }

      const payload = buildOgPayload(args);
      if (!payload) {
        return null;
      }

      const svg = buildOgSvg(payload);
      const resvg = new Resvg(svg, {
        fitTo: { mode: 'width', value: 1200 },
        font: {
          fontFiles,
          loadSystemFonts,
          ...(defaultFontFamily ? { defaultFontFamily } : {}),
        },
      });
      const pngBuffer = Buffer.from(resvg.render().asPng());

      if (maxCacheEntries > 0) {
        if (cache.size >= maxCacheEntries) {
          const oldestKey = cache.keys().next().value;
          if (oldestKey !== undefined) {
            cache.delete(oldestKey);
          }
        }
        cache.set(cacheKey, pngBuffer);
      }

      return pngBuffer;
    },
  };
}
