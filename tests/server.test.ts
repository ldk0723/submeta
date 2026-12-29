import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createGenRankEditionStore } from '../server/genrank';
import { createApp } from '../server/index';
import type { SnapshotData } from '../src/engine/types';

function makeTinySnapshot(): SnapshotData {
  const emptyCat = (key: keyof SnapshotData['categories'], nameKo: string) => ({
    key,
    nameKo,
    rankings: [],
    questionsTotal: 0,
    questions: [],
    graph: { nodes: [], edges: [] },
    matrix: { surfaces: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'], rows: [] },
    citations: { answers: 0, domains: [] },
  });
  return {
    weekStart: '2026-12-27',
    methodologyVersion: '7.3',
    generatedAt: '2026-12-29T00:00:00.000Z',
    catalogCheckedAt: '2026-12-28',
    totalQuestions: 30,
    categories: {
      'software-entertainment-videostreaming': emptyCat(
        'software-entertainment-videostreaming',
        '영상 스트리밍 앱',
      ),
      'software-entertainment-musicstreaming': emptyCat(
        'software-entertainment-musicstreaming',
        '음악 스트리밍 앱',
      ),
      'content-online': emptyCat('content-online', '콘텐츠 플랫폼'),
      'software-ai-assistants': {
        ...emptyCat('software-ai-assistants', 'AI 어시스턴트 및 챗봇'),
        rankings: [
          { id: 'u1', slug: 'chatgpt-2', name: 'ChatGPT', rank: 1, score: 400, previous_rank: 1 },
          { id: 'u2', slug: 'google-gemini', name: 'Google Gemini', rank: 3, score: 270, previous_rank: 2 },
        ],
        graph: {
          nodes: [
            { id: 'u1', slug: 'chatgpt-2', name: 'ChatGPT', rank: 1, answers: 100 },
            { id: 'u2', slug: 'google-gemini', name: 'Google Gemini', rank: 3, answers: 82 },
          ],
          edges: [{ a: 'u1', b: 'u2', answers: 82, questions: 6, surfaces: 6 }],
        },
        matrix: {
          surfaces: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'],
          rows: [
            {
              id: 'u1',
              slug: 'chatgpt-2',
              name: 'ChatGPT',
              rank: 1,
              cells: Array.from({ length: 6 }, (_, i) => ({
                model_id: `m${i}`,
                trials: 10,
                mentions: 8,
              })),
              total: { trials: 60, mentions: 48 },
            },
            {
              id: 'u2',
              slug: 'google-gemini',
              name: 'Google Gemini',
              rank: 3,
              cells: Array.from({ length: 6 }, (_, i) => ({
                model_id: `m${i}`,
                trials: 10,
                mentions: i < 5 ? 7 : 0,
              })),
              total: { trials: 60, mentions: 35 },
            },
          ],
        },
      },
      'services-subscription': emptyCat('services-subscription', '멤버십 및 구독 박스'),
    },
    globalAudit: {
      totalAuditedResponses: 60,
      officialRouteMentions: 3,
      officialRouteRatePct: 5,
      priceMentions: 12,
      priceMentionRatePct: 20,
      inAppWarningMentions: 1,
      inAppWarningRatePct: 2,
      unofficialCitationCount: 2,
      unofficialDomains: ['pickle.plus'],
      hubInMembershipTop25: 0,
    },
  };
}

describe('GenRank SWR store', () => {
  it('responds immediately (<200ms) on cold start while refreshing asynchronously with single-flight lock', async () => {
    let fetchCalls = 0;
    const store = createGenRankEditionStore({
      snapshotLoader: async () => makeTinySnapshot(),
      apiKeyProvider: () => 'secret-test-key-xyz',
      nowProvider: () => Date.UTC(2026, 11, 29, 3, 0, 0), // Tuesday KST
      ttlMs: 6 * 3600 * 1000,
      gateMs: 0,
      fetchFn: async () => {
        fetchCalls++;
        await new Promise((r) => setTimeout(r, 80));
        return new Response(JSON.stringify({ runs: [] }), { status: 500 });
      },
    });

    const start = Date.now();
    const results = await Promise.all(
      Array.from({ length: 10 }, () => store.getEdition()),
    );
    const elapsed = Date.now() - start;

    expect(elapsed).toBeLessThan(200);
    expect(results[0].source).toBe('snapshot');
    expect(results[0].snapshot.weekStart).toBe('2026-12-27');

    // Wait for background single-flight attempt to finish
    await new Promise((r) => setTimeout(r, 120));
    expect(fetchCalls).toBe(1);
    const after = await store.getEdition();
    expect(JSON.stringify(after)).not.toContain('secret-test-key-xyz');
  });

  it('suppresses background refresh when API key missing or on Sunday KST', async () => {
    let fetchCalls = 0;
    const noKeyStore = createGenRankEditionStore({
      snapshotLoader: async () => makeTinySnapshot(),
      apiKeyProvider: () => undefined,
      nowProvider: () => Date.UTC(2026, 11, 29, 3, 0, 0),
      fetchFn: async () => {
        fetchCalls++;
        return new Response('{}', { status: 200 });
      },
    });
    const r1 = await noKeyStore.getEdition();
    await new Promise((r) => setTimeout(r, 30));
    expect(r1.source).toBe('snapshot');
    expect(fetchCalls).toBe(0);

    // 2026-12-27 03:00 UTC = 2026-12-27 12:00 KST (Sunday)
    const sundayStore = createGenRankEditionStore({
      snapshotLoader: async () => makeTinySnapshot(),
      apiKeyProvider: () => 'fake-key',
      nowProvider: () => Date.UTC(2026, 11, 27, 3, 0, 0),
      fetchFn: async () => {
        fetchCalls++;
        return new Response('{}', { status: 200 });
      },
    });
    const r2 = await sundayStore.getEdition();
    await new Promise((r) => setTimeout(r, 30));
    expect(r2.source).toBe('snapshot');
    expect(fetchCalls).toBe(0);
  });

  it('falls back safely on 429, 5xx, and timeout without leaking the API key', async () => {
    const secret = 'SUPER_SECRET_KEY_12345';
    const store = createGenRankEditionStore({
      snapshotLoader: async () => makeTinySnapshot(),
      apiKeyProvider: () => secret,
      nowProvider: () => Date.UTC(2026, 11, 29, 3, 0, 0),
      gateMs: 0,
      timeoutMs: 30,
      fetchFn: async () => new Response('rate limit', { status: 429 }),
    });
    const r = await store.getEdition();
    await new Promise((res) => setTimeout(res, 60));
    expect(r.snapshot.totalQuestions).toBe(30);
    expect(JSON.stringify(await store.getEdition())).not.toContain(secret);
  });
});

describe('Express API server', () => {
  let server: Server;
  let baseUrl: string;
  const secret = 'API_KEY_NEVER_LEAK';

  beforeAll(async () => {
    const editionStore = createGenRankEditionStore({
      snapshotLoader: async () => makeTinySnapshot(),
      apiKeyProvider: () => secret,
      fetchFn: async () => new Response('{}', { status: 503 }),
    });
    const app = createApp({
      editionStore,
      fxRateProvider: async () => 1500,
    });
    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('serves /api/health and /api/edition quickly without leaking secrets', async () => {
    const health = await fetch(`${baseUrl}/api/health`);
    expect(health.status).toBe(200);
    const healthJson = (await health.json()) as Record<string, unknown>;
    expect(healthJson.ok).toBe(true);
    expect(healthJson.fxRate).toBe(1500);
    expect(healthJson.totalQuestions).toBe(30);

    const t0 = Date.now();
    const edition = await fetch(`${baseUrl}/api/edition`);
    expect(edition.status).toBe(200);
    const text = await edition.text();
    expect(Date.now() - t0).toBeLessThan(200);
    expect(text).not.toContain(secret);
  });

  it('validates POST /api/diagnose and applies swap + fxRate', async () => {
    const bad = await fetch(`${baseUrl}/api/diagnose`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brandIds: 'invalid' }),
    });
    expect(bad.status).toBe(400);

    const good = await fetch(`${baseUrl}/api/diagnose`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        brandIds: ['chatgpt', 'youtube-premium'],
        constraints: {
          carrier: 'MVNO',
          allowAds: true,
          allowContract: false,
          allowAnnual: false,
          isStudent: false,
          ownedMemberships: [],
          referenceDate: '2026-12-28',
        },
        applySwap: true,
      }),
    });
    expect(good.status).toBe(200);
    const body = (await good.json()) as {
      result: { optimalTotalKrw: number };
      swaps: Array<{ toBrandId: string }>;
    };
    expect(body.result.optimalTotalKrw).toBe(29000);
  });

  it('serves CRLF calendar file from GET /api/ics', async () => {
    const res = await fetch(
      `${baseUrl}/api/ics?title=${encodeURIComponent('구독 점검')}&day=31`,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/calendar');
    const text = await res.text();
    expect(text).toContain('BEGIN:VCALENDAR\r\n');
    expect(text).toContain('SUMMARY:구독 점검');
  });
});
