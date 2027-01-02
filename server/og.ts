import fs from 'node:fs';
import path from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import {
  computeAiModelProfiles,
  extractCrossDataDiscoveries,
} from '../src/engine/aiTax';
import { getBrandDirectPriceKrw, optimizeBundle } from '../src/engine/optimizer';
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
  eyebrow: string;
  title: string;
  metric: string;
  metricSub: string;
  footerLine: string;
}

const VALID_TOOLS = new Set<ToolKey>(['budget', 'benefits', 'split']);

const TOOL_TITLES: Record<ToolKey, { eyebrow: string; title: string }> = {
  budget: {
    eyebrow: '보조 도구 · 예산 탐색',
    title: '월 예산별 공식 구독 조합 탐색기',
  },
  benefits: {
    eyebrow: '보조 도구 · 혜택 대조',
    title: '통신사·멤버십 숨은 혜택 대조표',
  },
  split: {
    eyebrow: '보조 도구 · 정산 계산',
    title: '가족·공식 추가회원 정산 계산기',
  },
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
  const footerLine = `출처: GenRank.com · 측정 주 ${snapshot.weekStart} · 환율 ${Math.round(fxRate).toLocaleString('ko-KR')}원/$`;

  if (kind === 'home') {
    const consensus = computeAiModelProfiles(
      snapshot,
      constraints,
      catalog,
    )[0];
    const cross = extractCrossDataDiscoveries(
      snapshot,
      constraints,
      catalog,
    );
    const maxCliffPct = Math.max(
      0,
      ...cross.coMentionBundleCliffs.map((c) => c.savingsPct),
    );
    return {
      eyebrow: '감자 깎기 · 구독료 도마',
      title: '구독 명세서 올려 껍질 깎고 알감자 요금만',
      metric: `월 -${formatKrw(consensus.monthlyAiTaxKrw)}`,
      metricSub: `직구독 ${formatKrw(consensus.directTotalKrw)} → 알감자 ${formatKrw(consensus.optimalResult.optimalTotalKrw)} · 동반추천 최대 -${maxCliffPct}%`,
      footerLine,
    };
  }

  if (kind === 'categories') {
    const catCount = Object.keys(snapshot.categories).length;
    return {
      eyebrow: `분야 감사 색인 · ${catCount}개 분야`,
      title: `구독 분야 ${catCount}개 AI 추천 순위 감사`,
      metric: `질문 ${snapshot.totalQuestions}개`,
      metricSub: `감사 응답 ${snapshot.globalAudit.totalAuditedResponses}건 · 공식 언급률 ${snapshot.globalAudit.officialRouteRatePct}%`,
      footerLine,
    };
  }

  if (kind === 'brands') {
    return {
      eyebrow: `브랜드 비교 색인 · ${catalog.brands.length}종`,
      title: `한국 구독 브랜드 ${catalog.brands.length}종 최저가 비교`,
      metric: `공식 경로 ${catalog.offers.length}개`,
      metricSub: `직구독 정가 대비 결합·통신사 할인 경로 대조`,
      footerLine,
    };
  }

  if (kind === 'questions') {
    return {
      eyebrow: `질문 응답 감사 · ${snapshot.totalQuestions}개 문항`,
      title: 'AI 6모델 구독 질문 응답 감사 목록',
      metric: `공식 누락 ${Math.max(0, 100 - snapshot.globalAudit.officialRouteRatePct)}%`,
      metricSub: `응답 ${snapshot.globalAudit.totalAuditedResponses}건 · 인앱 경고 ${snapshot.globalAudit.inAppWarningRatePct}% · 비공식 인용 ${snapshot.globalAudit.unofficialCitationCount}건`,
      footerLine,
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
    const rankLabel = ranking ? `AI #${ranking.rank}` : 'AI 집계';

    const iosSuffix =
      brand.iosPriceKrw && brand.iosPriceKrw > directPriceKrw
        ? ` · iOS 인앱 +${formatKrw(brand.iosPriceKrw - directPriceKrw)}`
        : '';

    return {
      eyebrow: `${category?.nameKo ?? brand.uiCategory} · ${rankLabel}`,
      title: `${brand.name} 공식 최저 결제 경로`,
      metric:
        savingsKrw > 0
          ? `월 -${formatKrw(savingsKrw)}`
          : formatKrw(optimalPriceKrw),
      metricSub: `직구독 ${formatKrw(directPriceKrw)} → 공식 최저 ${formatKrw(optimalPriceKrw)}${iosSuffix}`,
      footerLine,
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
    const ratePct =
      totalResponses > 0
        ? Math.round((officialMentions / totalResponses) * 1000) / 10
        : 0;
    const top1Name = category.rankings[0]?.name ?? '상위 브랜드';

    return {
      eyebrow: `분야 감사 · 질문 ${category.questionsTotal}개`,
      title: `${category.nameKo} AI 추천 순위`,
      metric:
        totalResponses > 0
          ? `공식 언급 ${ratePct}%`
          : `상위 ${category.rankings.length}개 순위`,
      metricSub:
        totalResponses > 0
          ? `1위 ${top1Name} · 감사 응답 ${totalResponses}건 중 ${officialMentions}건`
          : `1위 ${top1Name} · 주간 모델 지지 비교`,
      footerLine,
    };
  }

  if (kind === 'question') {
    const found = findQuestion(snapshot, slug);
    if (!found) return null;
    const { category, question } = found;
    const audit = question.audit;

    return {
      eyebrow: `${category.nameKo} · 질문 감사`,
      title: question.text,
      metric:
        audit && audit.totalResponses > 0
          ? `공식 언급 ${audit.officialRouteRatePct}%`
          : `점수 ${question.score}`,
      metricSub:
        audit && audit.totalResponses > 0
          ? `응답 ${audit.totalResponses}건 · 가격 언급 ${audit.priceMentionRatePct}% · 인앱 경고 ${audit.inAppWarningRatePct}%`
          : `${question.weeks_measured}주차 측정 · 공식 할인 경로 대조`,
      footerLine,
    };
  }

  if (kind === 'tool') {
    if (!VALID_TOOLS.has(slug as ToolKey)) return null;
    const tool = slug as ToolKey;
    const info = TOOL_TITLES[tool];
    const consensus = computeAiModelProfiles(
      snapshot,
      constraints,
      catalog,
    )[0];

    return {
      eyebrow: info.eyebrow,
      title: info.title,
      metric: `공식 경로 ${catalog.offers.length}개`,
      metricSub: `브랜드 ${catalog.brands.length}종 · AI 1위 조합 최저 ${formatKrw(consensus.optimalResult.optimalTotalKrw)}`,
      footerLine,
    };
  }

  return null;
}

export function buildOgSvg(payload: OgPayload): string {
  const fontFamily = 'Pretendard, Noto Sans CJK KR, Noto Sans KR, sans-serif';
  const titleLines = wrapTitleLines(payload.title);
  const titleSize = titleLines.length > 1 ? 46 : 52;
  const titleBlock = titleLines
    .map(
      (line, index) =>
        `<tspan x="100" dy="${index === 0 ? 0 : 62}">${escapeXml(line)}</tspan>`,
    )
    .join('');

  const metricBoxY = titleLines.length > 1 ? 336 : 316;
  const metricTextY = metricBoxY + 72;
  const metricSubY = metricBoxY + 114;

  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">',
    '  <rect width="1200" height="630" fill="#D8B380" />',
    '  <rect x="34" y="30" width="1132" height="570" rx="22" fill="#E6C99E" stroke="#8F5F32" stroke-width="5" />',
    '  <rect x="58" y="54" width="1084" height="522" rx="14" fill="#FFFDF7" stroke="#C5A276" stroke-width="2" />',
    '  <rect x="58" y="54" width="1084" height="12" rx="6" fill="#4A2C17" />',
    '  <g transform="translate(100, 98)">',
    '    <rect x="0" y="0" width="44" height="44" rx="10" fill="#F3E5D5" stroke="#7A4B2A" stroke-width="2" />',
    '    <path d="M11 26c-2-5.8 1.7-12 7.8-12.8 6.4-.8 11.4 4.4 10.3 11.1-1 6-5.7 9.2-11 8.8-3.5-.2-5.9-3-7.1-7.1Z" fill="#F5C748" stroke="#9C6B14" stroke-width="1.5" />',
    '    <path d="M11 26c-2-5.8 1.7-12 7.8-12.8 2-.2 3.8.2 5.2 1-3 2.2-5 5.4-5.6 9.8-.4 3.2.1 6.1 1.2 8.4-4.2-.6-7.3-2.6-8.6-6.4Z" fill="#6E3C1B" />',
    '    <path d="M22.2 12.6c0-3.4 2.1-5.5 5.1-5.8-.2 2.9-2 5.1-5.1 5.8Z" fill="#1A5E36" />',
    '  </g>',
    `  <text x="160" y="131" font-family="${fontFamily}" font-size="30" font-weight="700" fill="#1E150F">감자 깎기</text>`,
    `  <text x="1100" y="128" text-anchor="end" font-family="${fontFamily}" font-size="20" font-weight="600" fill="#5B351A">${escapeXml(payload.eyebrow)}</text>`,
    '  <line x1="100" y1="164" x2="1100" y2="164" stroke="#D8CCB6" stroke-width="2" />',
    `  <text x="100" y="240" font-family="${fontFamily}" font-size="${titleSize}" font-weight="700" fill="#1E150F">${titleBlock}</text>`,
    `  <rect x="100" y="${metricBoxY}" width="1000" height="142" rx="12" fill="#F3E5D5" stroke="#7A4B2A" stroke-width="2.5" />`,
    `  <text x="132" y="${metricTextY}" font-family="${fontFamily}" font-size="58" font-weight="700" fill="#B8381E">${escapeXml(payload.metric)}</text>`,
    `  <text x="132" y="${metricSubY}" font-family="${fontFamily}" font-size="24" font-weight="600" fill="#1A5E36">${escapeXml(payload.metricSub)}</text>`,
    `  <g transform="translate(940, ${metricBoxY + 14})">`,
    '    <ellipse cx="64" cy="96" rx="46" ry="9" fill="#C9AD88" opacity="0.7" />',
    '    <path d="M18 62c-5-24 14-46 44-47 29-1 51 13 54 39 2 25-17 40-50 40-29 0-43-9-48-32Z" fill="#F5C748" stroke="#9C6B14" stroke-width="2.5" />',
    '    <path d="M18 62c-5-24 14-46 44-47 9-.5 17 1 24 4-12 9-23 20-30 36-5 13-5 27-1 37-19-2-32-10-37-30Z" fill="#6E3C1B" stroke="#3D1E0A" stroke-width="2" />',
    '    <path d="M62 15c0-10 8-17 18-18-1 10-8 17-18 18Z" fill="#1A5E36" />',
    '  </g>',
    '  <line x1="100" y1="518" x2="1100" y2="518" stroke="#D8CCB6" stroke-width="1.5" />',
    `  <text x="100" y="552" font-family="${fontFamily}" font-size="20" font-weight="500" fill="#5E5348">${escapeXml(payload.footerLine)}</text>`,
    '</svg>',
  ].join('\n');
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
