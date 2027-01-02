import {
  computeAiModelProfiles,
  extractCrossDataDiscoveries,
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
} from '../src/engine/aiTax';
import { getBrandDirectPriceKrw, optimizeBundle } from '../src/engine/optimizer';
import { getDefaultBrandIds } from '../src/engine/presets';
import type {
  CatalogLedger,
  GenRankCategoryKey,
  SnapshotCategoryData,
  SnapshotData,
  SnapshotQuestion,
  UserConstraints,
} from '../src/engine/types';
import {
  buildBrandPath,
  buildCategoryPath,
  buildQuestionPath,
  buildToolPath,
  type RouteMatch,
  type ToolKey,
} from '../src/router';

export interface PageMeta {
  title: string;
  description: string;
  canonicalUrl: string;
  ogImageUrl: string;
  ogType: 'website' | 'article';
  robots?: string;
  jsonLd: Record<string, unknown>[];
}

const TOOL_LABELS: Record<ToolKey, { name: string; shortTitle: string }> = {
  budget: {
    name: '월 예산별 공식 구독 조합 탐색기',
    shortTitle: '예산별 구독 조합',
  },
  benefits: {
    name: '통신사·멤버십 숨은 혜택 대조표',
    shortTitle: '숨은 혜택 대조',
  },
  split: {
    name: '가족·공식 추가회원 정산 계산기',
    shortTitle: '공식 정산 계산기',
  },
};

function stripTrailingSlash(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

function formatKrw(amount: number): string {
  return `${Math.round(amount).toLocaleString('ko-KR')}원`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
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

function buildBreadcrumbList(
  items: Array<{ name: string; url: string }>,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

function summarizeCategoryAudit(category: SnapshotCategoryData): {
  totalResponses: number;
  officialMentions: number;
  officialRatePct: number;
} {
  let totalResponses = 0;
  let officialMentions = 0;
  for (const question of category.questions) {
    const audit = question.audit;
    if (!audit || audit.totalResponses <= 0) continue;
    totalResponses += audit.totalResponses;
    officialMentions += audit.officialRouteMentions;
  }
  const officialRatePct =
    totalResponses > 0
      ? Math.round((officialMentions / totalResponses) * 1000) / 10
      : 0;
  return { totalResponses, officialMentions, officialRatePct };
}

function findQuestionWithCategory(
  snapshot: SnapshotData,
  slug: string,
): { category: SnapshotCategoryData; question: SnapshotQuestion } | null {
  for (const category of Object.values(snapshot.categories)) {
    const question = category.questions.find((q) => q.slug === slug);
    if (question) return { category, question };
  }
  return null;
}

function buildNotFoundMeta(
  cleanOrigin: string,
  pathname: string,
  snapshot: SnapshotData,
  catalog: CatalogLedger,
): PageMeta {
  const safePath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return {
    title: '페이지를 찾을 수 없습니다 | 감자 깎기',
    description: `요청한 경로가 존재하지 않습니다. 측정 주 ${snapshot.weekStart} 기준 ${catalog.brands.length}개 브랜드와 ${snapshot.totalQuestions}개 질문 감사 결과를 첫 화면에서 확인할 수 있습니다.`,
    canonicalUrl: `${cleanOrigin}${safePath}`,
    ogImageUrl: `${cleanOrigin}/og.png`,
    ogType: 'website',
    robots: 'noindex',
    jsonLd: [],
  };
}

const ALLOWED_PROTOCOLS = new Set(['http', 'https']);

function normalizeProtocol(raw: string | undefined): 'http' | 'https' | null {
  if (!raw) return null;
  const candidate = raw.split(',')[0]?.trim().replace(/:$/, '').toLowerCase();
  if (candidate && ALLOWED_PROTOCOLS.has(candidate)) {
    return candidate as 'http' | 'https';
  }
  return null;
}

function isValidPort(port: string | undefined): boolean {
  if (!port) return true;
  if (!/^[1-9]\d{0,4}$/.test(port)) return false;
  const num = Number(port);
  return num >= 1 && num <= 65535;
}

function isValidHost(host: string): boolean {
  if (!host || host.includes('..') || host.includes(',')) return false;
  const ipv6Match = host.match(/^\[([0-9a-fA-F:]+)\](?::(\d{1,5}))?$/);
  if (ipv6Match) {
    if (!isValidPort(ipv6Match[2])) return false;
    try {
      new URL(`http://${host}`);
      return true;
    } catch {
      return false;
    }
  }
  const hostMatch = host.match(
    /^([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*)(?::(\d{1,5}))?$/,
  );
  if (!hostMatch) return false;
  return isValidPort(hostMatch[2]);
}

export function resolveOrigin(
  req: { protocol: string; get: (h: string) => string | undefined },
  envOrigin?: string,
): string {
  const trimmedEnv = envOrigin ? stripTrailingSlash(envOrigin) : '';
  if (trimmedEnv) {
    return trimmedEnv;
  }

  const forwardedProto =
    req.get('x-forwarded-proto') || req.get('X-Forwarded-Proto');
  const proto =
    normalizeProtocol(forwardedProto) ??
    normalizeProtocol(req.protocol) ??
    'https';

  const rawHost = req.get('host') || req.get('Host') || '';
  const candidateHost = rawHost.trim();
  const host = isValidHost(candidateHost) ? candidateHost : 'localhost';

  return `${proto}://${host}`;
}

export function escapeJsonForHtml(value: unknown): string {
  const json = JSON.stringify(value) ?? 'null';
  return json
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function buildPageMeta(args: {
  route: RouteMatch;
  origin: string;
  snapshot: SnapshotData;
  catalog: CatalogLedger;
  fxRate: number;
  referenceDate: string;
}): PageMeta {
  const { route, snapshot, catalog, fxRate, referenceDate } = args;
  const cleanOrigin = stripTrailingSlash(args.origin);
  const constraints = buildDefaultConstraints(fxRate, referenceDate);

  switch (route.kind) {
    case 'home': {
      const basic = optimizeBundle(
        getDefaultBrandIds(snapshot, catalog),
        constraints,
        catalog,
        snapshot,
      );
      const cross = extractCrossDataDiscoveries(
        snapshot,
        constraints,
        catalog,
      );
      const directKrw = formatKrw(basic.directTotalKrw);
      const optimalKrw = formatKrw(basic.optimalTotalKrw);
      const taxKrw = formatKrw(basic.directTotalKrw - basic.optimalTotalKrw);
      const topCliff = cross.coMentionBundleCliffs[0];
      const cliffPhrase = topCliff
        ? ` 동반추천 ${topCliff.brandAName}+${topCliff.brandBName}는 공식 결합 시 -${topCliff.savingsPct}%입니다.`
        : '';
      const description = `측정 주 ${snapshot.weekStart} 기준 영상·음악·멤버십·AI 기본 조합 ${directKrw}을 깎아 알감자 최적 ${optimalKrw}(결합 누락 껍질 ${taxKrw}/월)로 줄이고 6개 AI 모델 추천과 3개월 구독 로테이션을 비교합니다.${cliffPhrase}`;

      return {
        title: `감자 깎기 — ${directKrw} → 알감자 최적 ${optimalKrw} 구독료 깎기`,
        description,
        canonicalUrl: `${cleanOrigin}/`,
        ogImageUrl: `${cleanOrigin}/og.png`,
        ogType: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: '감자 깎기',
            url: `${cleanOrigin}/`,
            description,
            applicationCategory: 'FinanceApplication',
            operatingSystem: 'Web',
            inLanguage: 'ko-KR',
            dateModified: snapshot.weekStart,
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'KRW',
            },
          },
        ],
      };
    }

    case 'categories': {
      const categoryCount = Object.keys(snapshot.categories).length;
      const audit = snapshot.globalAudit;
      const description = `측정 주 ${snapshot.weekStart} 기준 GenRank ${categoryCount}개 구독 분야, ${snapshot.totalQuestions}개 질문, 감사 응답 ${audit.totalAuditedResponses}건의 공식 할인 언급률(${audit.officialRouteRatePct}%)과 브랜드 순위를 정리했습니다.`;
      const canonicalUrl = `${cleanOrigin}/categories`;

      return {
        title: `구독 분야 ${categoryCount}개 · 질문 ${snapshot.totalQuestions}개 AI 추천 감사 | 감자 깎기`,
        description,
        canonicalUrl,
        ogImageUrl: `${cleanOrigin}/og/categories.png`,
        ogType: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `구독 분야 ${categoryCount}개 감사 색인`,
            url: canonicalUrl,
            description,
            inLanguage: 'ko-KR',
          },
          buildBreadcrumbList([
            { name: '감자 깎기', url: `${cleanOrigin}/` },
            { name: '분야', url: canonicalUrl },
          ]),
        ],
      };
    }

    case 'category': {
      if (
        !Object.prototype.hasOwnProperty.call(
          snapshot.categories,
          route.categoryKey,
        )
      ) {
        return buildNotFoundMeta(
          cleanOrigin,
          buildCategoryPath(route.categoryKey),
          snapshot,
          catalog,
        );
      }
      const category = snapshot.categories[route.categoryKey];
      const audit = summarizeCategoryAudit(category);
      const top1Name = category.rankings[0]?.name ?? '상위 브랜드';
      const auditPhrase =
        audit.totalResponses > 0
          ? `응답 ${audit.totalResponses}건 중 공식 경유 언급 ${audit.officialMentions}건(${audit.officialRatePct}%)`
          : `상위 ${category.rankings.length}개 브랜드 순위 수록`;
      const description = `${category.nameKo} 측정 주 ${snapshot.weekStart} 기준 질문 ${category.questionsTotal}개, 1위 ${top1Name}, ${auditPhrase}. 모델별 언급 매트릭스와 인용 도메인을 확인하세요.`;
      const canonicalUrl = `${cleanOrigin}${buildCategoryPath(route.categoryKey)}`;
      const ogImageUrl = `${cleanOrigin}/og/category/${encodeURIComponent(route.categoryKey)}.png`;

      return {
        title: `${category.nameKo} AI 추천 순위·공식 할인 감사 (${snapshot.weekStart}) | 감자 깎기`,
        description,
        canonicalUrl,
        ogImageUrl,
        ogType: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `${category.nameKo} AI 추천 순위 및 공식 할인 감사`,
            url: canonicalUrl,
            description,
            inLanguage: 'ko-KR',
            isBasedOn: genrankCategoryUrl(route.categoryKey),
          },
          buildBreadcrumbList([
            { name: '감자 깎기', url: `${cleanOrigin}/` },
            { name: '분야', url: `${cleanOrigin}/categories` },
            { name: category.nameKo, url: canonicalUrl },
          ]),
        ],
      };
    }

    case 'brands': {
      const canonicalUrl = `${cleanOrigin}/brands`;
      const description = `측정 주 ${snapshot.weekStart} 기준 한국 구독 브랜드 ${catalog.brands.length}종의 직구독 정가와 공식 할인 경로 ${catalog.offers.length}개, GenRank 주간 순위 변동을 대조합니다.`;

      return {
        title: `구독 브랜드 ${catalog.brands.length}종 공식 최저가·AI 순위 비교 | 감자 깎기`,
        description,
        canonicalUrl,
        ogImageUrl: `${cleanOrigin}/og.png`,
        ogType: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `구독 브랜드 ${catalog.brands.length}종 비교`,
            url: canonicalUrl,
            description,
            inLanguage: 'ko-KR',
          },
          buildBreadcrumbList([
            { name: '감자 깎기', url: `${cleanOrigin}/` },
            { name: '브랜드', url: canonicalUrl },
          ]),
        ],
      };
    }

    case 'brand': {
      const brand = catalog.brands.find((b) => b.id === route.brandId);
      if (!brand) {
        return buildNotFoundMeta(
          cleanOrigin,
          buildBrandPath(route.brandId),
          snapshot,
          catalog,
        );
      }
      const category = snapshot.categories[brand.genrankCategoryKey];
      const ranking = category?.rankings.find(
        (r) => r.slug === brand.genrankSlug,
      );
      const matrixRow = category?.matrix.rows.find(
        (r) => r.slug === brand.genrankSlug,
      );
      const totalModels = category?.matrix.surfaces.length ?? 0;
      const supportedModels =
        matrixRow?.cells.filter((c) => c.trials > 0 && c.mentions > 0).length ??
        0;
      const directPriceKrw = getBrandDirectPriceKrw(brand.id, fxRate, catalog);
      const optimized = optimizeBundle(
        [brand.id],
        constraints,
        catalog,
        snapshot,
      );
      const optimalPriceKrw = optimized.optimalTotalKrw;
      const savingsKrw = Math.max(0, directPriceKrw - optimalPriceKrw);
      const rankPhrase = ranking ? `AI #${ranking.rank}` : 'AI 집계 대상';
      const iosExtra =
        brand.iosPriceKrw && brand.iosPriceKrw > directPriceKrw
          ? ` iOS 인앱 결제 차액은 +${formatKrw(brand.iosPriceKrw - directPriceKrw)}입니다.`
          : '';
      const description = `${brand.name} 측정 주 ${snapshot.weekStart} ${rankPhrase}(${supportedModels}/${totalModels} 모델 지지). 웹 직구독 ${formatKrw(directPriceKrw)} 대비 공식 최저 ${formatKrw(optimalPriceKrw)}(월 ${formatKrw(savingsKrw)} 절약).${iosExtra}`;
      const canonicalUrl = `${cleanOrigin}${buildBrandPath(brand.id)}`;
      const ogImageUrl = `${cleanOrigin}/og/brand/${encodeURIComponent(brand.id)}.png`;

      return {
        title: `${brand.name} 구독 최저가 ${formatKrw(optimalPriceKrw)} · ${rankPhrase} | 감자 깎기`,
        description,
        canonicalUrl,
        ogImageUrl,
        ogType: 'article',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: brand.name,
            url: canonicalUrl,
            description,
            applicationCategory: category?.nameKo ?? brand.uiCategory,
            inLanguage: 'ko-KR',
            sameAs: [brand.officialUrl, genrankEntityUrl(brand.genrankSlug)],
            offers: {
              '@type': 'Offer',
              price: String(optimalPriceKrw),
              priceCurrency: 'KRW',
              url: brand.officialUrl,
            },
          },
          buildBreadcrumbList([
            { name: '감자 깎기', url: `${cleanOrigin}/` },
            { name: '브랜드', url: `${cleanOrigin}/brands` },
            { name: brand.name, url: canonicalUrl },
          ]),
        ],
      };
    }

    case 'questions': {
      const canonicalUrl = `${cleanOrigin}/questions`;
      const audit = snapshot.globalAudit;
      const description = `측정 주 ${snapshot.weekStart} 기준 GenRank 질문 ${snapshot.totalQuestions}개와 감사 응답 ${audit.totalAuditedResponses}건의 공식 경유 언급 ${audit.officialRouteMentions}건(${audit.officialRouteRatePct}%), 가격 언급 ${audit.priceMentionRatePct}% 결과를 공개합니다.`;

      return {
        title: `GenRank 질문 ${snapshot.totalQuestions}개 응답 감사 목록 | 감자 깎기`,
        description,
        canonicalUrl,
        ogImageUrl: `${cleanOrigin}/og/questions.png`,
        ogType: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `GenRank 질문 ${snapshot.totalQuestions}개 응답 감사 목록`,
            url: canonicalUrl,
            description,
            inLanguage: 'ko-KR',
          },
          buildBreadcrumbList([
            { name: '감자 깎기', url: `${cleanOrigin}/` },
            { name: '질문', url: canonicalUrl },
          ]),
        ],
      };
    }

    case 'question': {
      const found = findQuestionWithCategory(snapshot, route.slug);
      if (!found) {
        return buildNotFoundMeta(
          cleanOrigin,
          buildQuestionPath(route.slug),
          snapshot,
          catalog,
        );
      }
      const { category, question } = found;
      const audit = question.audit;
      const auditSummary =
        audit && audit.totalResponses > 0
          ? `응답 ${audit.totalResponses}건 중 공식 경유 언급 ${audit.officialRouteMentions}건(${audit.officialRouteRatePct}%), 가격 언급 ${audit.priceMentionRatePct}%, 인앱 경고 ${audit.inAppWarningRatePct}%, 비공식 도메인 ${audit.unofficialDomainHits}건.`
          : `${category.nameKo} 분야 측정 ${question.weeks_measured}주차 질문(점수 ${question.score}).`;
      const description = `${question.text} — 측정 주 ${snapshot.weekStart} 감사 결과: ${auditSummary}`;
      const canonicalUrl = `${cleanOrigin}${buildQuestionPath(question.slug)}`;
      const ogImageUrl = `${cleanOrigin}/og/question/${encodeURIComponent(question.slug)}.png`;

      return {
        title: `${question.text} — 공식 할인 언급 감사 | 감자 깎기`,
        description,
        canonicalUrl,
        ogImageUrl,
        ogType: 'article',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'QAPage',
            url: canonicalUrl,
            inLanguage: 'ko-KR',
            isBasedOn: genrankQuestionUrl(question.slug),
            mainEntity: {
              '@type': 'Question',
              name: question.text,
              text: question.text,
              answerCount: 1,
              acceptedAnswer: {
                '@type': 'Answer',
                text: auditSummary,
                url: canonicalUrl,
              },
            },
          },
          buildBreadcrumbList([
            { name: '감자 깎기', url: `${cleanOrigin}/` },
            { name: '질문', url: `${cleanOrigin}/questions` },
            { name: question.text, url: canonicalUrl },
          ]),
        ],
      };
    }

    case 'tool': {
      const toolInfo = TOOL_LABELS[route.tool];
      const canonicalUrl = `${cleanOrigin}${buildToolPath(route.tool)}`;
      const ogImageUrl = `${cleanOrigin}/og/tool/${route.tool}.png`;
      const consensus = computeAiModelProfiles(
        snapshot,
        constraints,
        catalog,
      )[0];

      let description: string;
      if (route.tool === 'budget') {
        description = `측정 주 ${snapshot.weekStart} 기준 브랜드 ${catalog.brands.length}종과 공식 경로 ${catalog.offers.length}개로 월 예산 안에 들어오는 구독 조합을 찾습니다. AI 1위 4분야 공식 최저 기준은 ${formatKrw(consensus.optimalResult.optimalTotalKrw)}입니다.`;
      } else if (route.tool === 'benefits') {
        description = `측정 주 ${snapshot.weekStart} 기준 ${catalog.offers.length}개 공식 결합·할인 경로와 ${catalog.brands.length}개 구독 브랜드의 통신사·멤버십 중복 혜택을 대조해 추가 절감액을 계산합니다.`;
      } else {
        description = `측정 주 ${snapshot.weekStart} 기준 ${catalog.brands.length}개 브랜드의 공식 가족·추가회원 요금과 추천 카드 ${catalog.advisoryCards.length}종 혜택을 반영해 1인당 월 정산액을 계산합니다.`;
      }

      return {
        title: `${toolInfo.name} (${snapshot.weekStart}) | 감자 깎기`,
        description,
        canonicalUrl,
        ogImageUrl,
        ogType: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: `${toolInfo.name} — 감자 깎기`,
            url: canonicalUrl,
            description,
            applicationCategory: 'FinanceApplication',
            operatingSystem: 'Web',
            inLanguage: 'ko-KR',
            dateModified: snapshot.weekStart,
            offers: {
              '@type': 'Offer',
              price: '0',
              priceCurrency: 'KRW',
            },
          },
          buildBreadcrumbList([
            { name: '감자 깎기', url: `${cleanOrigin}/` },
            { name: toolInfo.shortTitle, url: canonicalUrl },
          ]),
        ],
      };
    }

    case 'not-found': {
      return buildNotFoundMeta(cleanOrigin, route.pathname, snapshot, catalog);
    }
  }
}

export function renderHeadTags(meta: PageMeta): string {
  const tags: string[] = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />`,
  ];

  if (meta.robots) {
    tags.push(`<meta name="robots" content="${escapeHtml(meta.robots)}" />`);
  }

  tags.push(
    `<meta property="og:type" content="${escapeHtml(meta.ogType)}" />`,
    `<meta property="og:site_name" content="감자 깎기" />`,
    `<meta property="og:locale" content="ko_KR" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />`,
    `<meta property="og:image" content="${escapeHtml(meta.ogImageUrl)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(meta.ogImageUrl)}" />`,
  );

  for (const schema of meta.jsonLd) {
    tags.push(
      `<script type="application/ld+json">${escapeJsonForHtml(schema)}</script>`,
    );
  }

  return tags.join('\n');
}

export function buildRobotsTxt(origin: string): string {
  const cleanOrigin = stripTrailingSlash(origin);
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${cleanOrigin}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildSitemapXml(
  origin: string,
  snapshot: SnapshotData,
  catalog: CatalogLedger,
): string {
  const cleanOrigin = stripTrailingSlash(origin);
  const lastmod = escapeXml(snapshot.weekStart);

  const paths: string[] = [
    '/',
    '/categories',
    '/brands',
    '/questions',
    buildToolPath('budget'),
    buildToolPath('benefits'),
    buildToolPath('split'),
  ];

  for (const categoryKey of Object.keys(
    snapshot.categories,
  ) as GenRankCategoryKey[]) {
    paths.push(buildCategoryPath(categoryKey));
  }

  for (const brand of catalog.brands) {
    paths.push(buildBrandPath(brand.id));
  }

  for (const category of Object.values(snapshot.categories)) {
    for (const question of category.questions) {
      paths.push(buildQuestionPath(question.slug));
    }
  }

  const entries = paths
    .map(
      (pathname) =>
        `  <url>\n    <loc>${escapeXml(`${cleanOrigin}${pathname}`)}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`,
    )
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    '</urlset>',
    '',
  ].join('\n');
}
