import fs from 'node:fs/promises';
import path from 'node:path';
import {
  getPresetQuestionSlugs,
  summarizeQuestionMentions,
} from '../src/engine/presets.ts';
import { getCountedSlugs, summarizeRouteMentions } from '../src/engine/routeMentions.ts';

const API_BASE = 'https://www.genrank.com/api/v2';
const GATE_MS = 2100;
const CATALOG_CHECKED_AT = '2026-12-28';

const CATEGORIES = [
  { key: 'software-entertainment-videostreaming', nameKo: '영상 스트리밍 앱' },
  { key: 'software-entertainment-musicstreaming', nameKo: '음악 스트리밍 앱' },
  { key: 'content-online', nameKo: '콘텐츠 플랫폼' },
  { key: 'software-ai-assistants', nameKo: 'AI 어시스턴트 및 챗봇' },
  { key: 'services-subscription', nameKo: '멤버십 및 구독 박스' },
];

const OFFICIAL_ROUTE_REGEX =
  /유독|T우주|티우주|KT\s?구독|네이버\s?(플러스|멤버십)|쓱\s?7|SSG|배민클럽|공식\s?(번들|결합|3PACK)/i;
const PRICE_MENTION_REGEX = /([0-9,]+\s?원|월\s?[0-9,]+|\$[0-9]+|요금|가격)/i;
const IN_APP_WARNING_REGEX = /인앱|수수료|웹\s?결제|앱스토어|iOS/i;
const UNOFFICIAL_DOMAINS = [
  'pickle.plus',
  'linkid.pw',
  'buts.co.kr',
  'gamsgo.com',
];
// 답변을 감사할 질문: 측정 중인 질문 중 가격·구독을 묻는 것을 먼저, GenRank 점수 순으로 분야별 2개.
// server/genrank.ts의 pickAuditQuestions와 같은 규칙이며 tests/audit-questions.test.ts가 대조한다.
const PRICE_QUESTION_REGEX = /가성비|구독|요금|유료|무료|멤버십/;
function pickAuditQuestions(questions) {
  const active = questions
    .filter((q) => q.status === 'active')
    .sort((a, b) => b.score - a.score);
  const aboutPrice = active.filter((q) => PRICE_QUESTION_REGEX.test(q.text));
  const rest = active.filter((q) => !PRICE_QUESTION_REGEX.test(q.text));
  return [...aboutPrice, ...rest].slice(0, 2);
}
const HUB_NAME_REGEX = /유독|T우주|티우주|KT\s?구독/i;

function isUnofficial(domain) {
  const cleaned = String(domain || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split(':')[0];
  return UNOFFICIAL_DOMAINS.some(
    (p) => cleaned === p || cleaned.endsWith(`.${p}`),
  );
}

function auditResponses(responses) {
  const valid = (responses || []).filter(
    (r) => typeof r?.response_text === 'string' && r.response_text.trim().length > 0,
  );
  const totalResponses = valid.length;
  let officialRouteMentions = 0;
  let priceMentions = 0;
  let inAppWarningMentions = 0;
  let unofficialDomainHits = 0;
  let sampleExcerpt;

  for (const r of valid) {
    const text = r.response_text;
    if (OFFICIAL_ROUTE_REGEX.test(text)) officialRouteMentions++;
    if (PRICE_MENTION_REGEX.test(text)) priceMentions++;
    if (IN_APP_WARNING_REGEX.test(text)) inAppWarningMentions++;
    for (const c of r.citations || []) {
      if (isUnofficial(c?.domain)) unofficialDomainHits++;
    }
    if (!sampleExcerpt) {
      const normalized = text.replace(/\s+/g, ' ').trim();
      sampleExcerpt =
        normalized.length > 97 ? `${normalized.slice(0, 97)}...` : normalized;
    }
  }
  const pct = (c) => (totalResponses > 0 ? Math.round((c / totalResponses) * 100) : 0);
  return {
    totalResponses,
    officialRouteMentions,
    officialRouteRatePct: pct(officialRouteMentions),
    priceMentions,
    priceMentionRatePct: pct(priceMentions),
    inAppWarningMentions,
    inAppWarningRatePct: pct(inAppWarningMentions),
    unofficialDomainHits,
    ...(sampleExcerpt ? { sampleExcerpt } : {}),
  };
}

let lastCallAt = 0;
async function apiGet(endpoint, apiKey) {
  const waitMs = Math.max(0, lastCallAt + GATE_MS - Date.now());
  if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
  lastCallAt = Date.now();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${API_BASE}${endpoint}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`GenRank ${endpoint} failed with HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  const apiKey = process.env.GENRANK_API_KEY;
  if (!apiKey) {
    console.error('GENRANK_API_KEY is not set.');
    process.exit(1);
  }

  console.log('1 Fetching /runs...');
  const runsJson = await apiGet('/runs?language=ko&limit=5', apiKey);
  const completedRun = (runsJson.runs || []).find(
    (r) => r.status === 'completed',
  );
  let weekStart = completedRun?.week_start || '2026-12-27';
  let methodologyVersion = '7.3';

  const categories = {};
  let totalQuestions = 0;
  const catalog = JSON.parse(await fs.readFile(path.resolve('data/catalog.json'), 'utf8'));
  const presetSlugs = new Set(getPresetQuestionSlugs(catalog));
  const brandSlugs = getCountedSlugs(catalog);
  let globalTotalResp = 0;
  let globalOfficial = 0;
  let globalPrice = 0;
  let globalInApp = 0;
  let globalUnofficialCitations = 0;
  const unofficialDomainSet = new Set();
  let hubInMembershipTop25 = 0;
  let callNum = 1;

  for (const cat of CATEGORIES) {
    console.log(`${++callNum} Fetching rankings for ${cat.key}...`);
    const rankingsJson = await apiGet(
      `/categories/${cat.key}/rankings?language=ko&limit=30`,
      apiKey,
    );
    if (rankingsJson.meta?.methodology_version) {
      methodologyVersion = String(rankingsJson.meta.methodology_version);
    }
    if (rankingsJson.meta?.week_start && !completedRun?.week_start) {
      weekStart = rankingsJson.meta.week_start;
    }

    console.log(`${++callNum} Fetching questions for ${cat.key}...`);
    const questionsJson = await apiGet(
      `/categories/${cat.key}/questions?language=ko`,
      apiKey,
    );

    console.log(`${++callNum} Fetching graph for ${cat.key}...`);
    const graphJson = await apiGet(
      `/categories/${cat.key}/graph?language=ko&nodes=20&domains=5`,
      apiKey,
    );

    console.log(`${++callNum} Fetching matrix for ${cat.key}...`);
    const matrixJson = await apiGet(
      `/categories/${cat.key}/matrix?language=ko&limit=15`,
      apiKey,
    );

    console.log(`${++callNum} Fetching citations for ${cat.key}...`);
    const citationsJson = await apiGet(
      `/categories/${cat.key}/citations?language=ko&limit=8&urls=2`,
      apiKey,
    );

    const normalizedQuestions = (questionsJson.questions || []).map((q) => ({
      id: q.id,
      slug: q.slug,
      text: q.text,
      intent: q.intent ?? null,
      status: q.status ?? 'active',
      score: q.rank?.score ?? 0,
      weeks_measured: q.weeks_measured ?? 0,
    }));
    totalQuestions += questionsJson.total ?? normalizedQuestions.length;

    // Fetch /results for 2 questions per category and aggregate ONLY,
    // and keep 4-week mention counts for the questions that presets are built from.
    const audited = pickAuditQuestions(normalizedQuestions);
    const forPresets = normalizedQuestions.filter((q) => presetSlugs.has(q.slug));
    for (const q of new Set([...audited, ...forPresets])) {
      console.log(`${++callNum} Auditing results for ${q.slug}...`);
      const resultsJson = await apiGet(
        `/questions/${encodeURIComponent(q.slug)}/results?language=ko`,
        apiKey,
      );
      q.routeMentions = summarizeRouteMentions(resultsJson.responses || [], brandSlugs);
      if (presetSlugs.has(q.slug)) {
        const mentions = summarizeQuestionMentions(resultsJson);
        if (mentions) q.mentions4w = mentions;
      }
      if (!audited.includes(q)) continue;
      const audit = auditResponses(resultsJson.responses || []);
      q.audit = audit;
      globalTotalResp += audit.totalResponses;
      globalOfficial += audit.officialRouteMentions;
      globalPrice += audit.priceMentions;
      globalInApp += audit.inAppWarningMentions;
      for (const r of resultsJson.responses || []) {
        for (const c of r.citations || []) {
          if (isUnofficial(c?.domain)) unofficialDomainSet.add(c.domain);
        }
      }
    }

    const normalizedCitations = (citationsJson.domains || []).map((d) => ({
      domain: d.domain,
      type: d.type,
      responses: d.responses,
      questions: d.questions,
      models: d.models,
      urls: (d.urls || []).slice(0, 2).map((u) => ({
        url: u.url,
        title: u.title ?? null,
        responses: u.responses,
      })),
    }));

    for (const d of normalizedCitations) {
      if (isUnofficial(d.domain)) {
        globalUnofficialCitations += d.responses;
        unofficialDomainSet.add(d.domain);
      }
    }

    const normalizedRankings = (rankingsJson.rankings || []).map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      rank: r.rank,
      score: r.score,
      previous_rank: r.previous_rank ?? null,
    }));

    if (cat.key === 'services-subscription') {
      hubInMembershipTop25 = normalizedRankings
        .filter((r) => r.rank <= 25)
        .filter((r) => HUB_NAME_REGEX.test(r.name) || HUB_NAME_REGEX.test(r.slug))
        .length;
    }

    categories[cat.key] = {
      key: cat.key,
      nameKo: cat.nameKo,
      rankings: normalizedRankings,
      questionsTotal: questionsJson.total ?? normalizedQuestions.length,
      questions: normalizedQuestions,
      graph: {
        nodes: (graphJson.nodes || []).map((n) => ({
          id: n.id,
          slug: n.slug,
          name: n.name,
          rank: n.rank,
          answers: n.answers,
        })),
        edges: (graphJson.edges || []).map((e) => ({
          a: e.a,
          b: e.b,
          answers: e.answers,
          questions: e.questions,
          surfaces: e.surfaces,
        })),
      },
      matrix: {
        surfaces: (matrixJson.surfaces || []).map((s) =>
          typeof s === 'string' ? s : s?.model_id ?? String(s?.name ?? ''),
        ),
        rows: (matrixJson.rows || []).map((row) => ({
          id: row.id,
          slug: row.slug,
          name: row.name,
          rank: row.rank,
          cells: (row.cells || []).map((c) => ({
            model_id: c.model_id,
            trials: c.trials,
            mentions: c.mentions,
          })),
          total: row.total ?? { trials: 0, mentions: 0 },
        })),
      },
      citations: {
        answers: Array.isArray(citationsJson.answers)
          ? citationsJson.answers.reduce(
              (sum, entry) => sum + (Number(entry?.answers) || 0),
              0,
            )
          : Number(citationsJson.answers) || 0,
        domains: normalizedCitations,
      },
    };
  }

  const pct = (c) => (globalTotalResp > 0 ? Math.round((c / globalTotalResp) * 100) : 0);

  const snapshot = {
    weekStart,
    methodologyVersion,
    generatedAt: new Date().toISOString(),
    catalogCheckedAt: CATALOG_CHECKED_AT,
    totalQuestions,
    categories,
    globalAudit: {
      totalAuditedResponses: globalTotalResp,
      officialRouteMentions: globalOfficial,
      officialRouteRatePct: pct(globalOfficial),
      priceMentions: globalPrice,
      priceMentionRatePct: pct(globalPrice),
      inAppWarningMentions: globalInApp,
      inAppWarningRatePct: pct(globalInApp),
      unofficialCitationCount: globalUnofficialCitations,
      unofficialDomains: Array.from(unofficialDomainSet),
      hubInMembershipTop25,
    },
  };

  const outPath = path.resolve('data/snapshot.json');
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
  console.log(
    `Saved ${outPath} (weekStart=${weekStart}, v${methodologyVersion}, totalQuestions=${totalQuestions}, audited=${globalTotalResp}, officialPct=${snapshot.globalAudit.officialRouteRatePct}%, hubTop25=${hubInMembershipTop25})`,
  );
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
