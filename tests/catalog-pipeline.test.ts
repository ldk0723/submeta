import fs from 'node:fs';
import path from 'node:path';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import catalogJson from '../data/catalog.json';
import { createCatalogStore } from '../server/catalogStore';
import { createGenRankEditionStore } from '../server/genrank';
import { createApp } from '../server/index';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { validateCatalogLedger } from '../src/engine/catalogSchema';
import { computeFlexibilityScores } from '../src/engine/flexibility';
import { optimizeBundle } from '../src/engine/optimizer';
import { findSwapSuggestions } from '../src/engine/swap';
import type { CatalogLedger, SnapshotData, UserConstraints } from '../src/engine/types';
import {
  diffUrlSnapshot,
  extractPriceTokens,
} from '../scripts/watchdog-lib.mjs';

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
      'software-ai-assistants': emptyCat(
        'software-ai-assistants',
        'AI 어시스턴트 및 챗봇',
      ),
      'services-subscription': emptyCat(
        'services-subscription',
        '멤버십 및 구독 박스',
      ),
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

function cloneLedger(base: CatalogLedger): CatalogLedger {
  return JSON.parse(JSON.stringify(base)) as CatalogLedger;
}

describe('catalogSchema validation', () => {
  it('accepts the real data/catalog.json ledger', () => {
    const res = validateCatalogLedger(catalogJson);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.ledger.brands).toHaveLength(23);
      expect(res.ledger.offers.length).toBeGreaterThanOrEqual(40);
      expect(res.ledger.catalogCheckedAt).toBe('2026-12-28');
    }
  });

  it('rejects bad schemaVersion, invalid dates, duplicate IDs, unknown brand refs, non-HTTPS URLs, and negative prices', () => {
    const badVersion = cloneLedger(DEFAULT_CATALOG);
    (badVersion as unknown as { schemaVersion: number }).schemaVersion = 99;
    expect(validateCatalogLedger(badVersion).ok).toBe(false);

    const badDate = cloneLedger(DEFAULT_CATALOG);
    badDate.catalogCheckedAt = '2026/12/28';
    expect(validateCatalogLedger(badDate).ok).toBe(false);

    const dupBrand = cloneLedger(DEFAULT_CATALOG);
    dupBrand.brands.push({ ...dupBrand.brands[0] });
    expect(validateCatalogLedger(dupBrand).ok).toBe(false);

    const dupOffer = cloneLedger(DEFAULT_CATALOG);
    dupOffer.offers.push({ ...dupOffer.offers[0] });
    expect(validateCatalogLedger(dupOffer).ok).toBe(false);

    const dupCard = cloneLedger(DEFAULT_CATALOG);
    dupCard.advisoryCards.push({ ...dupCard.advisoryCards[0] });
    expect(validateCatalogLedger(dupCard).ok).toBe(false);

    const badRef = cloneLedger(DEFAULT_CATALOG);
    badRef.offers[0].covers = ['no-such-brand'];
    expect(validateCatalogLedger(badRef).ok).toBe(false);

    const badBrandUrl = cloneLedger(DEFAULT_CATALOG);
    badBrandUrl.brands[0].officialUrl = 'http://insecure.example.com';
    expect(validateCatalogLedger(badBrandUrl).ok).toBe(false);

    const badOfferUrl = cloneLedger(DEFAULT_CATALOG);
    badOfferUrl.offers[0].sourceUrl = 'http://insecure.example.com';
    expect(validateCatalogLedger(badOfferUrl).ok).toBe(false);

    const negOfferPrice = cloneLedger(DEFAULT_CATALOG);
    negOfferPrice.offers[0].priceKrw = -100;
    expect(validateCatalogLedger(negOfferPrice).ok).toBe(false);

    const nanBrandPrice = cloneLedger(DEFAULT_CATALOG);
    (nanBrandPrice.brands[0] as unknown as { directPriceKrw: number }).directPriceKrw = Number.NaN;
    expect(validateCatalogLedger(nanBrandPrice).ok).toBe(false);
  });
});

describe('engine catalog override', () => {
  it('uses an injected CatalogLedger without mutating DEFAULT_CATALOG', () => {
    const constraints: UserConstraints = {
      carrier: 'MVNO',
      allowAds: false,
      allowContract: false,
      allowAnnual: false,
      isStudent: false,
      ownedMemberships: [],
      referenceDate: '2026-12-28',
      fxRate: 1450,
    };

    const baseRes = optimizeBundle(['ridi-select'], constraints);
    const modified = cloneLedger(DEFAULT_CATALOG);
    const ridiOffer = modified.offers.find((o) => o.covers.includes('ridi-select'));
    expect(ridiOffer).toBeDefined();
    if (ridiOffer) {
      ridiOffer.priceKrw += 1000;
    }

    const nextRes = optimizeBundle(['ridi-select'], constraints, modified);
    expect(nextRes.optimalTotalKrw).toBe(baseRes.optimalTotalKrw + 1000);

    // DEFAULT_CATALOG must remain untouched
    const verifyBase = optimizeBundle(['ridi-select'], constraints);
    expect(verifyBase.optimalTotalKrw).toBe(baseRes.optimalTotalKrw);

    // swap & flexibility accept optional catalog without throwing
    const snap = makeTinySnapshot();
    expect(Array.isArray(findSwapSuggestions(['ridi-select'], constraints, snap, modified))).toBe(true);
    const flex = computeFlexibilityScores(snap, constraints, modified);
    expect(flex).toHaveLength(23);
  });
});

describe('server SWR catalogStore & API endpoints', () => {
  it('responds immediately (<100ms) with local ledger on cold start and deduplicates concurrent refreshes', async () => {
    let fetchCalls = 0;
    const updated = cloneLedger(DEFAULT_CATALOG);
    updated.catalogCheckedAt = '2027-01-05';
    const ridiOffer = updated.offers.find((o) => o.covers.includes('ridi-select'));
    if (ridiOffer) ridiOffer.priceKrw = 3900;

    const store = createCatalogStore({
      remoteUrl: 'https://example.com/catalog.json',
      localLedger: DEFAULT_CATALOG,
      ttlMs: 6 * 3600 * 1000,
      backoffMs: 1000,
      fetchFn: async () => {
        fetchCalls++;
        await new Promise((r) => setTimeout(r, 80));
        return new Response(JSON.stringify(updated), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    });

    const start = Date.now();
    const batch = await Promise.all(
      Array.from({ length: 10 }, () => store.getCatalog()),
    );
    const elapsed = Date.now() - start;

    expect(elapsed).toBeLessThan(100);
    expect(batch[0].source).toBe('local');
    expect(batch[0].ledger.catalogCheckedAt).toBe('2026-12-28');

    // Wait for background SWR fetch to finish
    await new Promise((r) => setTimeout(r, 150));
    expect(fetchCalls).toBe(1);

    const after = await store.getCatalog();
    expect(after.source).toBe('remote');
    expect(after.ledger.catalogCheckedAt).toBe('2027-01-05');
  });

  it('safely keeps local ledger when remote fetch fails or returns invalid schema', async () => {
    const store404 = createCatalogStore({
      remoteUrl: 'https://example.com/missing.json',
      localLedger: DEFAULT_CATALOG,
      fetchFn: async () => new Response('not found', { status: 404 }),
    });
    await store404.getCatalog();
    await new Promise((r) => setTimeout(r, 40));
    expect((await store404.getCatalog()).source).toBe('local');

    const storeBadJson = createCatalogStore({
      remoteUrl: 'https://example.com/bad.json',
      localLedger: DEFAULT_CATALOG,
      fetchFn: async () =>
        new Response(JSON.stringify({ schemaVersion: 999 }), { status: 200 }),
    });
    await storeBadJson.getCatalog();
    await new Promise((r) => setTimeout(r, 40));
    expect((await storeBadJson.getCatalog()).source).toBe('local');
  });

  describe('Express /api/catalog, /api/health, and /api/diagnose integration', () => {
    let server: Server;
    let baseUrl: string;

    beforeAll(async () => {
      const updated = cloneLedger(DEFAULT_CATALOG);
      updated.catalogCheckedAt = '2027-01-12';
      const ridiOffer = updated.offers.find((o) => o.covers.includes('ridi-select'));
      if (ridiOffer) ridiOffer.priceKrw = 3500;

      const catalogStore = createCatalogStore({
        remoteUrl: 'https://example.com/live-catalog.json',
        localLedger: DEFAULT_CATALOG,
        fetchFn: async () =>
          new Response(JSON.stringify(updated), {
            status: 200,
            headers: { 'content-type': 'application/json' },
          }),
      });
      await catalogStore.getCatalog();
      await new Promise((r) => setTimeout(r, 50));

      const app = createApp({
        catalogStore,
        editionStore: createGenRankEditionStore({
          snapshotLoader: async () => makeTinySnapshot(),
          apiKeyProvider: () => '',
        }),
        fxRateProvider: async () => 1450,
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

    it('serves updated remote catalog across /api/catalog, /api/health, and /api/diagnose', async () => {
      const catRes = await fetch(`${baseUrl}/api/catalog`);
      expect(catRes.status).toBe(200);
      const catBody = await catRes.json();
      expect(catBody.source).toBe('remote');
      expect(catBody.ledger.catalogCheckedAt).toBe('2027-01-12');

      const healthRes = await fetch(`${baseUrl}/api/health`);
      expect(healthRes.status).toBe(200);
      const healthBody = await healthRes.json();
      expect(healthBody.catalogCheckedAt).toBe('2027-01-12');
      expect(healthBody.catalogSource).toBe('remote');

      const diagRes = await fetch(`${baseUrl}/api/diagnose`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          brandIds: ['ridi-select'],
          constraints: { carrier: 'MVNO', allowAds: false, allowContract: false },
        }),
      });
      expect(diagRes.status).toBe(200);
      const diagBody = await diagRes.json();
      expect(diagBody.catalogCheckedAt).toBe('2027-01-12');
      expect(diagBody.result.optimalTotalKrw).toBe(3500);
    });
  });
});

describe('watchdog-lib helpers', () => {
  it('strips scripts/styles and extracts sorted deduplicated KRW/USD price tokens', () => {
    const html = `
      <html>
        <head><style>.p::after { content: "99,999원"; }</style></head>
        <body>
          <script>const secret = "12,345원";</script>
          <div>스탠다드 13,500원 · 프리미엄 ₩14,900 · AI 플랜 $20 · 중복 13,500원</div>
        </body>
      </html>
    `;
    const tokens = extractPriceTokens(html);
    expect(tokens).toEqual(['$20', '13,500원', '₩14,900']);
  });

  it('distinguishes priceChanged, hashChanged, and unchanged snapshots', () => {
    const prev = { hash: 'aaa111', priceTokens: ['13,500원', '$20'] };
    expect(diffUrlSnapshot(prev, { hash: 'aaa111', priceTokens: ['13,500원', '$20'] })).toEqual({
      status: 'unchanged',
      addedPrices: [],
      removedPrices: [],
    });
    expect(diffUrlSnapshot(prev, { hash: 'bbb222', priceTokens: ['13,500원', '$20'] })).toEqual({
      status: 'hashChanged',
      addedPrices: [],
      removedPrices: [],
    });
    expect(diffUrlSnapshot(prev, { hash: 'ccc333', priceTokens: ['14,500원', '$20'] })).toEqual({
      status: 'priceChanged',
      addedPrices: ['14,500원'],
      removedPrices: ['13,500원'],
    });
  });

  it('keeps data/catalog-hashes.json initialized on disk', () => {
    const hashesPath = path.resolve(process.cwd(), 'data/catalog-hashes.json');
    expect(fs.existsSync(hashesPath)).toBe(true);
    const parsed = JSON.parse(fs.readFileSync(hashesPath, 'utf8'));
    expect(parsed.schemaVersion).toBe(1);
    expect(typeof parsed.urls).toBe('object');
  });
});
