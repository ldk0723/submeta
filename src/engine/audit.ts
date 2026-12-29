import type { AuditSummary, SnapshotData } from './types';

export const OFFICIAL_ROUTE_REGEX =
  /유독|T우주|티우주|KT\s?구독|네이버\s?(플러스|멤버십)|쓱\s?7|SSG|배민클럽|공식\s?(번들|결합|3PACK)/i;

export const PRICE_MENTION_REGEX = /([0-9,]+\s?원|월\s?[0-9,]+|\$[0-9]+|요금|가격)/i;

export const IN_APP_WARNING_REGEX = /인앱|수수료|웹\s?결제|앱스토어|iOS/i;

export const UNOFFICIAL_SHARING_DOMAINS = [
  'pickle.plus',
  'linkid.pw',
  'buts.co.kr',
  'gamsgo.com',
];

const HUB_NAME_REGEX = /유독|T우주|티우주|KT\s?구독/i;

export function isUnofficialDomain(domain: string): boolean {
  const cleaned = domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0];
  return UNOFFICIAL_SHARING_DOMAINS.some(
    (pattern) => cleaned === pattern || cleaned.endsWith(`.${pattern}`),
  );
}

/**
 * GenRank /questions/{slug}/results 응답 텍스트에서 공식 경유·가격·인앱 경고 빈도를 집계한다.
 * 원문 전체는 보관하지 않으며, 100자 이내 짧은 발췌만 반환한다.
 */
export function auditQuestionResults(
  responses: Array<{
    model_id: string;
    response_text?: string | null;
    citations?: Array<{ domain: string; url: string }>;
  }>,
): AuditSummary {
  const valid = responses.filter(
    (r) => typeof r.response_text === 'string' && r.response_text.trim().length > 0,
  );
  const totalResponses = valid.length;
  let officialRouteMentions = 0;
  let priceMentions = 0;
  let inAppWarningMentions = 0;
  let unofficialDomainHits = 0;
  let sampleExcerpt: string | undefined;

  for (const r of valid) {
    const text = r.response_text!;
    if (OFFICIAL_ROUTE_REGEX.test(text)) officialRouteMentions++;
    if (PRICE_MENTION_REGEX.test(text)) priceMentions++;
    if (IN_APP_WARNING_REGEX.test(text)) inAppWarningMentions++;

    if (r.citations) {
      for (const c of r.citations) {
        if (isUnofficialDomain(c.domain)) unofficialDomainHits++;
      }
    }

    if (!sampleExcerpt) {
      const normalized = text.replace(/\s+/g, ' ').trim();
      sampleExcerpt =
        normalized.length > 97
          ? `${normalized.slice(0, 97)}...`
          : normalized;
    }
  }

  const pct = (count: number) =>
    totalResponses > 0 ? Math.round((count / totalResponses) * 100) : 0;

  return {
    totalResponses,
    officialRouteMentions,
    officialRouteRatePct: pct(officialRouteMentions),
    priceMentions,
    priceMentionRatePct: pct(priceMentions),
    inAppWarningMentions,
    inAppWarningRatePct: pct(inAppWarningMentions),
    unofficialDomainHits,
    sampleExcerpt,
  };
}

export function auditUnofficialCitations(snapshot: SnapshotData): {
  unofficialCount: number;
  domains: string[];
  hubInTop25: number;
} {
  let unofficialCount = 0;
  const domainSet = new Set<string>();

  for (const cat of Object.values(snapshot.categories)) {
    for (const d of cat.citations.domains) {
      if (isUnofficialDomain(d.domain)) {
        unofficialCount += d.responses;
        domainSet.add(d.domain);
      }
    }
  }

  const membershipCat = snapshot.categories['services-subscription'];
  const top25 = (membershipCat?.rankings ?? []).filter((r) => r.rank <= 25);
  const hubInTop25 = top25.filter(
    (r) => HUB_NAME_REGEX.test(r.name) || HUB_NAME_REGEX.test(r.slug),
  ).length;

  return {
    unofficialCount,
    domains: Array.from(domainSet),
    hubInTop25,
  };
}
