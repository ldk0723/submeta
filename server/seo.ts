import {
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
} from '../src/engine/aiTax';
import { isOfferOpen } from '../src/engine/catalog';
import { getBrandDirectPriceKrw, optimizeBundle } from '../src/engine/optimizer';
import { getDefaultBrandIds } from '../src/engine/presets';
import { getLowerTierLabel } from '../src/engine/savingsSplit';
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

const TOOL_LABELS: Record<ToolKey, { name: string; title: string }> = {
  budget: { name: '예산 맞추기', title: '월 예산으로 구독 고르기, AI·OTT·음악 조합 찾기' },
  benefits: { name: '숨은 혜택', title: '통신사·네이버 멤버십 구독 할인 찾기' },
  split: { name: '나눠 내기', title: '구독료 나눠 내기 계산기, 가족 한 사람 몫은?' },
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
} {
  let totalResponses = 0;
  let officialMentions = 0;
  for (const question of category.questions) {
    const audit = question.audit;
    if (!audit || audit.totalResponses <= 0) continue;
    totalResponses += audit.totalResponses;
    officialMentions += audit.officialRouteMentions;
  }
  return { totalResponses, officialMentions };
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
    title: '없는 화면이에요 | 감자 깎기',
    description: `주소가 바뀌었거나 잘못 적혔을 수 있어요. 첫 화면에서 구독 ${catalog.brands.length}개의 요금과 GenRank 질문 ${snapshot.totalQuestions}개를 볼 수 있어요.`,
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
  const openOfferCount = catalog.offers.filter((offer) => isOfferOpen(offer, referenceDate)).length;

  switch (route.kind) {
    case 'home': {
      const basic = optimizeBundle(
        getDefaultBrandIds(snapshot, catalog),
        constraints,
        catalog,
        snapshot,
      );
      const description = `영상, 음악, 멤버십, AI 구독을 월 ${formatKrw(basic.directTotalKrw)}에서 ${formatKrw(basic.optimalTotalKrw)}으로 줄이는 예시부터 보여 드려요. 넷플릭스, 유튜브, ChatGPT 등 구독 ${catalog.brands.length}개의 공식 할인을 내 통신사에 맞춰 무료로 계산해 보세요.`;

      return {
        title: '구독료 줄이기, 넷플릭스·유튜브 할인 비교 | 감자 깎기',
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
      const description = `AI가 ${snapshot.weekStart} 주에 가장 많이 추천한 AI, 영상, 음악, 독서, 멤버십 구독 순위예요. 질문 ${snapshot.totalQuestions}개로 낸 GenRank 순위와 구독마다 가장 싼 공식 가격을 같이 보고 골라 보세요.`;
      const canonicalUrl = `${cleanOrigin}/categories`;

      return {
        title: `AI가 추천한 구독 순위, ${categoryCount}개 분야 비교 | 감자 깎기`,
        description,
        canonicalUrl,
        ogImageUrl: `${cleanOrigin}/og/categories.png`,
        ogType: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `AI가 추천한 구독 순위 ${categoryCount}개 분야`,
            url: canonicalUrl,
            description,
            inLanguage: 'ko-KR',
          },
          buildBreadcrumbList([
            { name: '감자 깎기', url: `${cleanOrigin}/` },
            { name: '분야별 순위', url: canonicalUrl },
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
      const top1Name = category.rankings[0]?.name ?? '없음';
      const missedAnswers = audit.totalResponses - audit.officialMentions;
      const auditPhrase =
        audit.totalResponses > 0
          ? ` AI 답변 ${audit.totalResponses}개 중 ${missedAnswers}개는 공식 할인을 알려주지 않았어요.`
          : '';
      const description = `${category.nameKo} 분야에서 AI가 가장 많이 추천한 구독은? ${snapshot.weekStart} 주 1위는 ${top1Name}. 질문 ${category.questionsTotal}개로 낸 순위와 한 달 요금을 비교해요.${auditPhrase}`;
      const canonicalUrl = `${cleanOrigin}${buildCategoryPath(route.categoryKey)}`;
      const ogImageUrl = `${cleanOrigin}/og/category/${encodeURIComponent(route.categoryKey)}.png`;

      return {
        title: `${category.nameKo} 추천 순위와 요금 비교 | 감자 깎기`,
        description,
        canonicalUrl,
        ogImageUrl,
        ogType: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `${category.nameKo} 추천 순위와 요금 비교`,
            url: canonicalUrl,
            description,
            inLanguage: 'ko-KR',
            isBasedOn: genrankCategoryUrl(route.categoryKey),
          },
          buildBreadcrumbList([
            { name: '감자 깎기', url: `${cleanOrigin}/` },
            { name: '분야별 순위', url: `${cleanOrigin}/categories` },
            { name: category.nameKo, url: canonicalUrl },
          ]),
        ],
      };
    }

    case 'brands': {
      const canonicalUrl = `${cleanOrigin}/brands`;
      const description = `넷플릭스, 티빙, 유튜브, 멜론, ChatGPT 등 구독 ${catalog.brands.length}개의 정가와 공식 할인 상품 ${openOfferCount}개를 비교해요. 통신사 할인, 묶음 할인, 학생 할인까지 넣으면 한 달에 얼마인지 확인해 보세요.`;

      return {
        title: `구독료 비교, 넷플릭스부터 ChatGPT까지 ${catalog.brands.length}개 | 감자 깎기`,
        description,
        canonicalUrl,
        ogImageUrl: `${cleanOrigin}/og.png`,
        ogType: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `구독 ${catalog.brands.length}개 요금 비교`,
            url: canonicalUrl,
            description,
            inLanguage: 'ko-KR',
          },
          buildBreadcrumbList([
            { name: '감자 깎기', url: `${cleanOrigin}/` },
            { name: '구독별 요금', url: canonicalUrl },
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
      const lowerTier = optimized.chosenOffers
        .map(({ offer }) => getLowerTierLabel(offer, brand))
        .find(Boolean);
      const pricePhrase =
        savingsKrw > 0
          ? `정가 월 ${formatKrw(directPriceKrw)}, 한 달씩 결제할 때 가장 싼 공식 가격은 월 ${formatKrw(optimalPriceKrw)}이에요${lowerTier ? `(${lowerTier} 요금제)` : ''}.`
          : `정가는 월 ${formatKrw(directPriceKrw)}이고, 한 달씩 결제할 때는 공식 홈페이지가 가장 싸요.`;
      const iosExtra =
        brand.iosPriceKrw && brand.iosPriceKrw > directPriceKrw
          ? ` 아이폰 앱에서 결제하면 ${formatKrw(brand.iosPriceKrw - directPriceKrw)}을 더 내요.`
          : '';
      const rankPhrase = ranking
        ? ` AI ${totalModels}개 중 ${supportedModels}개가 추천했고 ${category.nameKo} 분야 ${ranking.rank}위예요.`
        : '';
      const description = `${brand.name} ${pricePhrase}${iosExtra}${rankPhrase}`;
      const canonicalUrl = `${cleanOrigin}${buildBrandPath(brand.id)}`;
      const ogImageUrl = `${cleanOrigin}/og/brand/${encodeURIComponent(brand.id)}.png`;

      return {
        title: savingsKrw > 0
            ? `${brand.name} 구독료 할인, 월 ${formatKrw(optimalPriceKrw)}(월간 결제) | 감자 깎기`
            : `${brand.name} 구독료 월 ${formatKrw(optimalPriceKrw)}, 할인 확인 | 감자 깎기`,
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
            { name: '구독별 요금', url: `${cleanOrigin}/brands` },
            { name: brand.name, url: canonicalUrl },
          ]),
        ],
      };
    }

    case 'questions': {
      const canonicalUrl = `${cleanOrigin}/questions`;
      const audit = snapshot.globalAudit;
      const description = `구독 추천을 물은 AI 답변 ${audit.totalAuditedResponses}개를 읽어 보니 ${audit.totalAuditedResponses - audit.officialRouteMentions}개는 통신사나 묶음 할인을 알려주지 않았어요. GenRank 질문 ${snapshot.totalQuestions}개와 답변마다 빠뜨린 할인을 확인해 보세요.`;

      return {
        title: `AI가 빠뜨린 구독 할인, 답변 ${audit.totalAuditedResponses}개 확인 | 감자 깎기`,
        description,
        canonicalUrl,
        ogImageUrl: `${cleanOrigin}/og/questions.png`,
        ogType: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: `GenRank 질문 ${snapshot.totalQuestions}개와 AI 답변 확인 결과`,
            url: canonicalUrl,
            description,
            inLanguage: 'ko-KR',
          },
          buildBreadcrumbList([
            { name: '감자 깎기', url: `${cleanOrigin}/` },
            { name: 'AI 답변 확인', url: canonicalUrl },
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
      const answerSummary =
        audit && audit.totalResponses > 0
          ? `AI 답변 ${audit.totalResponses}개 중 ${audit.officialRouteMentions}개가 공식 할인 상품을, ${audit.priceMentions}개가 가격을 말했어요.`
          : `GenRank가 ${question.weeks_measured}주 동안 AI에게 물은 ${category.nameKo} 분야 질문이에요.`;
      const description = `“${question.text}” ${answerSummary} 이 분야에서 AI가 많이 추천한 구독과 가장 싼 공식 가격을 ${snapshot.weekStart} 주 순위로 확인해 보세요.`;
      const canonicalUrl = `${cleanOrigin}${buildQuestionPath(question.slug)}`;
      const ogImageUrl = `${cleanOrigin}/og/question/${encodeURIComponent(question.slug)}.png`;

      return {
        title: `${question.text} | 감자 깎기`,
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
                text: answerSummary,
                url: canonicalUrl,
              },
            },
          },
          buildBreadcrumbList([
            { name: '감자 깎기', url: `${cleanOrigin}/` },
            { name: 'AI 답변 확인', url: `${cleanOrigin}/questions` },
            { name: question.text, url: canonicalUrl },
          ]),
        ],
      };
    }

    case 'tool': {
      const toolInfo = TOOL_LABELS[route.tool];
      const canonicalUrl = `${cleanOrigin}${buildToolPath(route.tool)}`;
      const ogImageUrl = `${cleanOrigin}/og/tool/${route.tool}.png`;

      let description: string;
      if (route.tool === 'budget') {
        description = `한 달 예산을 정하면 AI가 많이 추천한 구독 ${catalog.brands.length}개 중에서 그 안에 들어오는 조합을 찾아 줘요. 1만 원부터 20만 원까지, AI와 영상, 음악, 독서 구독을 할인 가격으로 맞춰 보세요.`;
      } else if (route.tool === 'benefits') {
        description = `SKT, KT, LG U+, 알뜰폰과 네이버 멤버십, 쿠팡 와우, 대학생 할인으로 싸지는 구독을 찾아 줘요. 공식 할인 상품 ${openOfferCount}개를 내 조건에 맞춰 많이 아끼는 순서로 보여 드려요.`;
      } else {
        description =
          '넷플릭스, 티빙, 웨이브, 디즈니+처럼 가족이 함께 볼 수 있는 구독료를 2명이 나누면 한 사람이 얼마를 내는지 계산해요. 혼자 쓰는 구독은 나누지 않고, 단톡방에 보낼 글도 만들어 드려요.';
      }

      return {
        title: `${toolInfo.title} | 감자 깎기`,
        description,
        canonicalUrl,
        ogImageUrl,
        ogType: 'website',
        jsonLd: [
          {
            '@context': 'https://schema.org',
            '@type': 'WebApplication',
            name: `${toolInfo.name}, 감자 깎기`,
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
            { name: toolInfo.name, url: canonicalUrl },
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
