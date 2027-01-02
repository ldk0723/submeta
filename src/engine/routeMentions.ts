import { MEMBERSHIP_OF_APP } from './presets';
import type {
  CatalogLedger,
  OptimizeResult,
  RouteKey,
  SnapshotData,
  SnapshotQuestionRouteMentions,
  OfferDef,
} from './types';
import type { RedPenLineItem } from './redPenDiagnosis';

/** 할인 경로 이름과, 답변이 그 경로를 말했다고 볼 표현. 링크 주소는 빼고 본문만 본다. */
export const ROUTES: Record<RouteKey, { label: string; pattern: RegExp }> = {
  naver: { label: '네이버 멤버십', pattern: /네이버\s?(플러스|멤버십)/i },
  udok: { label: '유독', pattern: /유독(?=['"’”*)\s,]*(연간|구독|이용|픽|Pick|등|에서|같은))|U\+[^\n]{0,8}구독/i },
  tups: { label: 'T우주', pattern: /T\s?우주|티우주|우주\s?패스/i },
  kt: { label: 'KT구독', pattern: /(?<![A-Za-z])KT[^\n]{0,8}구독/ },
  ssg: { label: '쓱7클럽', pattern: /쓱\s?(7|세븐)/i },
  baemin: { label: '배민클럽', pattern: /배민\s?클럽/i },
  bundle: {
    label: 'OTT 결합 상품',
    pattern: /3\s?(PACK|팩)|더블\s?이용권|번들|결합\s?(상품|이용권)/i,
  },
  annual: {
    label: '연간 이용권',
    pattern: /연간\s?(이용권|권|결제|구독|할인|요금|멤버십)|1년\s?(이용)?권/,
  },
  student: { label: '학생 할인', pattern: /학생\s?(할인|요금|인증|혜택|전용|\/)|대학생/ },
};

const ROUTE_KEYS = Object.keys(ROUTES) as RouteKey[];

const ROUTE_OF_HUB: Record<string, RouteKey> = {
  '네이버 멤버십': 'naver',
  'LG U+ 유독': 'udok',
  'SKT T우주': 'tups',
  KT구독: 'kt',
  'SSG 쓱7클럽': 'ssg',
  배민클럽: 'baemin',
  '공식 3PACK': 'bundle',
  '공식 연합': 'bundle',
  '공식 연간권': 'annual',
  '공식 특가': 'annual',
  '학생 공식 인증': 'student',
};

/** 구독 자체가 할인 경로인 경우. "배민클럽이 나온 답변 중 배민클럽을 말한 답변"은 셀 뜻이 없다. */
const BRAND_IS_ROUTE: Record<string, RouteKey> = {
  'naver-membership': 'naver',
  'baemin-club': 'baemin',
};

/** 정가 웹 결제처럼 따로 찾을 할인 이름이 없으면 null. */
export function getOfferRoute(
  offer: Pick<OfferDef, 'hubName'>,
): RouteKey | null {
  return ROUTE_OF_HUB[offer.hubName] ?? null;
}

export function findRoutesInText(text: string): RouteKey[] {
  const body = text.replace(/\]\([^)\s]*\)/g, ']').replace(/https?:\/\/\S+/g, ' ');
  return ROUTE_KEYS.filter((key) => ROUTES[key].pattern.test(body));
}

/** 셀 구독의 GenRank slug. 배달앱 이름으로 나오는 멤버십도 함께 센다. */
export function getCountedSlugs(catalog: CatalogLedger): Set<string> {
  return new Set([
    ...catalog.brands.map((brand) => brand.genrankSlug),
    ...Object.keys(MEMBERSHIP_OF_APP),
  ]);
}

/** 질문 하나의 답변들을 구독별로 나눠, 그 구독이 나온 답변 수와 할인 경로를 말한 답변 수를 센다. */
export function summarizeRouteMentions(
  responses: Array<{
    response_text?: string | null;
    entities?: Array<{ slug: string }> | null;
  }>,
  brandSlugs: ReadonlySet<string>,
): SnapshotQuestionRouteMentions {
  const bySlug: SnapshotQuestionRouteMentions = {};
  for (const response of responses) {
    const text = response.response_text?.trim();
    if (!text) continue;
    const routes = findRoutesInText(text);
    const slugs = new Set((response.entities ?? []).map((entity) => entity.slug));
    for (const slug of slugs) {
      if (!brandSlugs.has(slug)) continue;
      const row = (bySlug[slug] ??= { answers: 0, routes: {} });
      row.answers += 1;
      for (const key of routes) row.routes[key] = (row.routes[key] ?? 0) + 1;
    }
  }
  return bySlug;
}

export interface RouteMentionQuestion {
  slug: string;
  text: string;
  answers: number;
  mentioned: number;
}

export interface RouteMentionEvidence {
  brandId: string;
  /** 답변에 나온 이름. 배달 멤버십은 앱 이름이다. */
  brandName: string;
  routeLabel: string;
  /** 이 구독이 나온 AI 답변 수 */
  answers: number;
  /** 그중 할인 경로 이름을 말한 답변 수 */
  mentioned: number;
  questions: RouteMentionQuestion[];
}

/** 영수증에서 실제로 깎인 구독마다, 그 할인을 AI 답변이 얼마나 말했는지 모은다. */
export function getRouteMentionEvidence(
  lineItems: RedPenLineItem[],
  result: OptimizeResult,
  snapshot: SnapshotData,
): RouteMentionEvidence[] {
  const questions = Object.values(snapshot.categories ?? {}).flatMap(
    (category) => category?.questions ?? [],
  );
  return lineItems.flatMap((line) => {
    if (line.deltaKrw <= 0) return [];
    const offer = result.chosenOffers.find((chosen) =>
      chosen.coveredBrands.includes(line.brandId),
    )?.offer;
    const route = offer && !offer.isCurrentPayment ? getOfferRoute(offer) : null;
    if (!route || BRAND_IS_ROUTE[line.brandId] === route) return [];

    const [appSlug, app] =
      Object.entries(MEMBERSHIP_OF_APP).find(
        ([slug, entry]) =>
          entry.brandId === line.brandId &&
          !questions.some((q) => q.routeMentions?.[line.genrankSlug]) &&
          questions.some((q) => q.routeMentions?.[slug]),
      ) ?? [];
    const slug = appSlug ?? line.genrankSlug;
    const counted = questions
      .flatMap((question) => {
        const row = question.routeMentions?.[slug];
        return row
          ? [
              {
                slug: question.slug,
                text: question.text,
                answers: row.answers,
                mentioned: row.routes[route] ?? 0,
              },
            ]
          : [];
      })
      .sort((a, b) => b.mentioned - a.mentioned || b.answers - a.answers);
    if (counted.length === 0) return [];
    return [
      {
        brandId: line.brandId,
        brandName: app?.name ?? line.brandName,
        routeLabel: ROUTES[route].label,
        answers: counted.reduce((sum, q) => sum + q.answers, 0),
        mentioned: counted.reduce((sum, q) => sum + q.mentioned, 0),
        questions: counted,
      },
    ];
  });
}

/** 답변의 절반 이상이 말하지 않은 할인이 몇 개인지 한 문장으로 적는다. */
export function describeMissedRoutes(evidence: RouteMentionEvidence[]): string | null {
  const missed = evidence.filter((e) => e.mentioned * 2 < e.answers).length;
  if (missed === 0) return null;
  if (evidence.length === 1) return '이 할인은 AI 답변 절반 이상이 빠뜨렸어요';
  return missed === evidence.length
    ? `할인받은 구독 ${missed}개 모두, AI 답변 절반 이상이 그 할인을 빠뜨렸어요`
    : `할인받은 구독 ${evidence.length}개 중 ${missed}개는 AI 답변 절반 이상이 그 할인을 빠뜨렸어요`;
}
