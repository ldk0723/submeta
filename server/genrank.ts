import fs from 'node:fs/promises';
import path from 'node:path';
import {
  auditQuestionResults,
  isUnofficialDomain,
} from '../src/engine/audit';
import { CATALOG_CHECKED_AT, DEFAULT_CATALOG } from '../src/engine/catalog';
import {
  getPresetQuestionSlugs,
  summarizeQuestionMentions,
} from '../src/engine/presets';
import { getCountedSlugs, summarizeRouteMentions } from '../src/engine/routeMentions';
import type {
  GenRankCategoryKey,
  SnapshotCategoryData,
  SnapshotData,
} from '../src/engine/types';

const API_BASE = 'https://www.genrank.com/api/v2';
const DEFAULT_TTL_MS = 6 * 60 * 60 * 1000;
const DEFAULT_GATE_MS = 2100;
const DEFAULT_TIMEOUT_MS = 8000;

const CATEGORIES: Array<{ key: GenRankCategoryKey; nameKo: string }> = [
  { key: 'software-entertainment-videostreaming', nameKo: '영상 스트리밍 앱' },
  { key: 'software-entertainment-musicstreaming', nameKo: '음악 스트리밍 앱' },
  { key: 'content-online', nameKo: '콘텐츠 플랫폼' },
  { key: 'software-ai-assistants', nameKo: 'AI 어시스턴트 및 챗봇' },
  { key: 'services-subscription', nameKo: '멤버십 및 구독 박스' },
];

const HUB_NAME_REGEX = /유독|T우주|티우주|KT\s?구독/i;

/**
 * 답변을 감사할 질문: 측정 중인 질문 중 가격·구독을 묻는 것을 먼저, GenRank 점수 순으로 분야별 2개.
 * scripts/refresh-snapshot.mjs와 같은 규칙이며 tests/audit-questions.test.ts가 대조한다.
 */
const PRICE_QUESTION_REGEX = /가성비|구독|요금|유료|무료|멤버십/;
export function pickAuditQuestions<
  T extends { text: string; status: string; score: number },
>(questions: T[]): T[] {
  const active = questions
    .filter((q) => q.status === 'active')
    .sort((a, b) => b.score - a.score);
  const aboutPrice = active.filter((q) => PRICE_QUESTION_REGEX.test(q.text));
  const rest = active.filter((q) => !PRICE_QUESTION_REGEX.test(q.text));
  return [...aboutPrice, ...rest].slice(0, 2);
}

export type EditionSource = 'snapshot' | 'live' | 'fallback';

export interface EditionResult {
  snapshot: SnapshotData;
  source: EditionSource;
  stale: boolean;
  lastRefreshedAt: string | null;
}

export interface GenRankStoreOptions {
  snapshotLoader?: () => Promise<SnapshotData>;
  apiKeyProvider?: () => string | undefined;
  nowProvider?: () => number;
  fetchFn?: typeof fetch;
  ttlMs?: number;
  gateMs?: number;
  timeoutMs?: number;
}

function isSundayKst(nowMs: number): boolean {
  const kstDate = new Date(nowMs + 9 * 60 * 60 * 1000);
  return kstDate.getUTCDay() === 0;
}

async function defaultSnapshotLoader(): Promise<SnapshotData> {
  const snapshotPath = path.resolve(process.cwd(), 'data/snapshot.json');
  const raw = await fs.readFile(snapshotPath, 'utf8');
  return JSON.parse(raw) as SnapshotData;
}

/**
 * GENRANK_API_KEY는 오직 이 파일(server/genrank.ts)에서만 process.env로 읽는다.
 */
function defaultApiKeyProvider(): string | undefined {
  return process.env.GENRANK_API_KEY;
}

export function createGenRankEditionStore(options: GenRankStoreOptions = {}) {
  const snapshotLoader = options.snapshotLoader ?? defaultSnapshotLoader;
  const apiKeyProvider = options.apiKeyProvider ?? defaultApiKeyProvider;
  const nowProvider = options.nowProvider ?? (() => Date.now());
  const fetchFn = options.fetchFn ?? fetch;
  const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
  const gateMs = options.gateMs ?? DEFAULT_GATE_MS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let cachedSnapshot: SnapshotData | null = null;
  let source: EditionSource = 'snapshot';
  let lastLiveSuccessMs = 0;
  let lastAttemptMs = 0;
  let inflightRefresh: Promise<void> | null = null;
  let lastCallMs = 0;

  async function apiGet(endpoint: string, apiKey: string): Promise<unknown> {
    if (gateMs > 0) {
      const waitMs = Math.max(0, lastCallMs + gateMs - nowProvider());
      if (waitMs > 0) {
        await new Promise((r) => setTimeout(r, waitMs));
      }
    }
    lastCallMs = nowProvider();

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchFn(`${API_BASE}${endpoint}`, {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`GenRank upstream error: HTTP ${res.status}`);
      }
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function refreshFromLive(apiKey: string): Promise<SnapshotData> {
    const runsJson = (await apiGet('/runs?language=ko&limit=5', apiKey)) as {
      runs?: Array<{ status?: string; week_start?: string }>;
    };
    const completedRun = (runsJson.runs ?? []).find(
      (r) => r.status === 'completed',
    );
    let weekStart = completedRun?.week_start ?? '2026-12-27';
    let methodologyVersion = '7.3';

    const categories = {} as Record<GenRankCategoryKey, SnapshotCategoryData>;
    let totalQuestions = 0;
    const presetSlugs = new Set(getPresetQuestionSlugs(DEFAULT_CATALOG));
    const brandSlugs = getCountedSlugs(DEFAULT_CATALOG);
    let globalTotalResp = 0;
    let globalOfficial = 0;
    let globalPrice = 0;
    let globalInApp = 0;
    let globalUnofficial = 0;
    const unofficialDomainSet = new Set<string>();
    let hubInMembershipTop25 = 0;

    for (const cat of CATEGORIES) {
      const rankingsJson = (await apiGet(
        `/categories/${cat.key}/rankings?language=ko&limit=30`,
        apiKey,
      )) as {
        meta?: { methodology_version?: string; week_start?: string };
        rankings?: SnapshotCategoryData['rankings'];
      };
      if (rankingsJson.meta?.methodology_version) {
        methodologyVersion = String(rankingsJson.meta.methodology_version);
      }
      if (rankingsJson.meta?.week_start && !completedRun?.week_start) {
        weekStart = rankingsJson.meta.week_start;
      }

      const questionsJson = (await apiGet(
        `/categories/${cat.key}/questions?language=ko`,
        apiKey,
      )) as {
        total?: number;
        questions?: Array<{
          id: string;
          slug: string;
          text: string;
          intent?: string | null;
          status?: string;
          rank?: { score?: number };
          weeks_measured?: number;
        }>;
      };

      const graphJson = (await apiGet(
        `/categories/${cat.key}/graph?language=ko&nodes=20&domains=5`,
        apiKey,
      )) as {
        nodes?: SnapshotCategoryData['graph']['nodes'];
        edges?: SnapshotCategoryData['graph']['edges'];
      };

      const matrixJson = (await apiGet(
        `/categories/${cat.key}/matrix?language=ko&limit=15`,
        apiKey,
      )) as {
        surfaces?: string[];
        rows?: SnapshotCategoryData['matrix']['rows'];
      };

      const citationsJson = (await apiGet(
        `/categories/${cat.key}/citations?language=ko&limit=8&urls=2`,
        apiKey,
      )) as {
        answers?: number;
        domains?: SnapshotCategoryData['citations']['domains'];
      };

      const normalizedQuestions: SnapshotCategoryData['questions'] = (
        questionsJson.questions ?? []
      ).map((q) => ({
        id: q.id,
        slug: q.slug,
        text: q.text,
        intent: q.intent ?? null,
        status: q.status ?? 'active',
        score: q.rank?.score ?? 0,
        weeks_measured: q.weeks_measured ?? 0,
      }));
      totalQuestions += questionsJson.total ?? normalizedQuestions.length;

      const audited = pickAuditQuestions(normalizedQuestions);
      const forPresets = normalizedQuestions.filter((q) => presetSlugs.has(q.slug));
      for (const q of new Set([...audited, ...forPresets])) {
        const resultsJson = (await apiGet(
          `/questions/${encodeURIComponent(q.slug)}/results?language=ko`,
          apiKey,
        )) as {
          responses?: Array<{
            model_id: string;
            response_text?: string;
            entities?: Array<{ slug: string }>;
            citations?: Array<{ domain: string; url: string }>;
          }>;
        } & Parameters<typeof summarizeQuestionMentions>[0];
        q.routeMentions = summarizeRouteMentions(
          resultsJson.responses ?? [],
          brandSlugs,
        );
        if (presetSlugs.has(q.slug)) {
          const mentions = summarizeQuestionMentions(resultsJson);
          if (mentions) q.mentions4w = mentions;
        }
        if (!audited.includes(q)) continue;
        const audit = auditQuestionResults(resultsJson.responses ?? []);
        q.audit = audit;
        globalTotalResp += audit.totalResponses;
        globalOfficial += audit.officialRouteMentions;
        globalPrice += audit.priceMentions;
        globalInApp += audit.inAppWarningMentions;
        for (const r of resultsJson.responses ?? []) {
          for (const c of r.citations ?? []) {
            if (isUnofficialDomain(c.domain)) unofficialDomainSet.add(c.domain);
          }
        }
      }

      const normalizedCitations = (citationsJson.domains ?? []).map((d) => ({
        domain: d.domain,
        type: d.type,
        responses: d.responses,
        questions: d.questions,
        models: d.models,
        urls: (d.urls ?? []).slice(0, 2).map((u) => ({
          url: u.url,
          title: u.title ?? null,
          responses: u.responses,
        })),
      }));
      for (const d of normalizedCitations) {
        if (isUnofficialDomain(d.domain)) {
          globalUnofficial += d.responses;
          unofficialDomainSet.add(d.domain);
        }
      }

      const normalizedRankings = (rankingsJson.rankings ?? []).map((r) => ({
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
          .filter(
            (r) => HUB_NAME_REGEX.test(r.name) || HUB_NAME_REGEX.test(r.slug),
          ).length;
      }

      categories[cat.key] = {
        key: cat.key,
        nameKo: cat.nameKo,
        rankings: normalizedRankings,
        questionsTotal: questionsJson.total ?? normalizedQuestions.length,
        questions: normalizedQuestions,
        graph: {
          nodes: (graphJson.nodes ?? []).map((n) => ({
            id: n.id,
            slug: n.slug,
            name: n.name,
            rank: n.rank,
            answers: n.answers,
          })),
          edges: (graphJson.edges ?? []).map((e) => ({
            a: e.a,
            b: e.b,
            answers: e.answers,
            questions: e.questions,
            surfaces: e.surfaces,
          })),
        },
        matrix: {
          surfaces: (matrixJson.surfaces ?? []).map((s: unknown) =>
            typeof s === 'string'
              ? s
              : String((s as { model_id?: string; name?: string })?.model_id ?? (s as { name?: string })?.name ?? ''),
          ),
          rows: (matrixJson.rows ?? []).map((row) => ({
            id: row.id,
            slug: row.slug,
            name: row.name,
            rank: row.rank,
            cells: (row.cells ?? []).map((c) => ({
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
                (sum: number, entry: unknown) =>
                  sum + (Number((entry as { answers?: number })?.answers) || 0),
                0,
              )
            : Number(citationsJson.answers) || 0,
          domains: normalizedCitations,
        },
      };
    }

    const pct = (c: number) =>
      globalTotalResp > 0 ? Math.round((c / globalTotalResp) * 100) : 0;

    return {
      weekStart,
      methodologyVersion,
      generatedAt: new Date(nowProvider()).toISOString(),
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
        unofficialCitationCount: globalUnofficial,
        unofficialDomains: Array.from(unofficialDomainSet),
        hubInMembershipTop25,
      },
    };
  }

  function triggerBackgroundRefresh() {
    if (inflightRefresh) return;
    const now = nowProvider();
    if (isSundayKst(now)) return;
    const apiKey = apiKeyProvider()?.trim();
    if (!apiKey) return;
    if (lastAttemptMs > 0 && now - lastAttemptMs < ttlMs) return;

    lastAttemptMs = now;
    inflightRefresh = refreshFromLive(apiKey)
      .then((live) => {
        cachedSnapshot = live;
        source = 'live';
        lastLiveSuccessMs = nowProvider();
      })
      .catch(() => {
        if (source !== 'live') {
          source = cachedSnapshot ? 'fallback' : 'snapshot';
        }
      })
      .finally(() => {
        inflightRefresh = null;
      });
  }

  async function ensureSnapshotLoaded(): Promise<SnapshotData> {
    if (!cachedSnapshot) {
      cachedSnapshot = await snapshotLoader();
      source = 'snapshot';
    }
    return cachedSnapshot;
  }

  return {
    async getEdition(): Promise<EditionResult> {
      const snapshot = await ensureSnapshotLoaded();
      const now = nowProvider();
      const stale =
        lastLiveSuccessMs === 0 || now - lastLiveSuccessMs >= ttlMs;

      if (stale) {
        triggerBackgroundRefresh();
      }

      return {
        snapshot,
        source,
        stale,
        lastRefreshedAt:
          lastLiveSuccessMs > 0
            ? new Date(lastLiveSuccessMs).toISOString()
            : snapshot.generatedAt,
      };
    },
  };
}
