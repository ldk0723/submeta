import fs from 'node:fs';
import path from 'node:path';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createFxRateProvider } from '../server/fx';
import { createApp } from '../server/index';
import { createGenRankEditionStore } from '../server/genrank';
import { isUnofficialDomain } from '../src/engine/audit';
import { generateReceiptSvg } from '../src/engine/receipt';
import { optimizeBundle } from '../src/engine/optimizer';
import type { OfferDef, SnapshotData } from '../src/engine/types';

function loadRealSnapshot(): SnapshotData {
  return JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'data/snapshot.json'), 'utf8'),
  ) as SnapshotData;
}

describe('final code review regression tests', () => {
  it('FX client returns immediately (SWR) on cold start when upstream is slow or failing', async () => {
    let calls = 0;
    const provider = createFxRateProvider({
      fetchFn: async () => {
        calls++;
        await new Promise((r) => setTimeout(r, 350));
        return new Response(JSON.stringify({ rates: { KRW: 1412 } }), {
          status: 200,
        });
      },
      nowProvider: () => 1_000_000,
      timeoutMs: 1000,
      ttlMs: 86_400_000,
      backoffMs: 900_000,
    });

    const t0 = Date.now();
    const first = await provider.getRate();
    const elapsed = Date.now() - t0;

    expect(elapsed).toBeLessThan(80);
    expect(first).toBe(1450);

    // Triggering again during in-flight does not stampede
    await provider.getRate();
    expect(calls).toBe(1);

    // After background completes, updated rate is served
    await new Promise((r) => setTimeout(r, 420));
    expect(await provider.getRate()).toBe(1412);
  });

  it('POST /api/diagnose rejects invalid referenceDate, fxRate, and boolean flags with 400', async () => {
    const app = createApp({
      editionStore: createGenRankEditionStore({
        snapshotLoader: async () => loadRealSnapshot(),
        apiKeyProvider: () => undefined,
      }),
      fxRateProvider: async () => 1450,
    });
    const server: Server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    try {
      const badDate = await fetch(`${baseUrl}/api/diagnose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandIds: ['chatgpt'],
          constraints: { referenceDate: 123 },
        }),
      });
      expect(badDate.status).toBe(400);

      const badFx = await fetch(`${baseUrl}/api/diagnose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandIds: ['chatgpt'],
          constraints: { fxRate: -100 },
        }),
      });
      expect(badFx.status).toBe(400);

      const badBool = await fetch(`${baseUrl}/api/diagnose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandIds: ['netflix'],
          constraints: { allowAds: 'false' },
        }),
      });
      expect(badBool.status).toBe(400);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('data/snapshot.json unofficialCitationCount matches category citations total (no double-counting)', () => {
    const snapshot = loadRealSnapshot();
    let expected = 0;
    for (const cat of Object.values(snapshot.categories)) {
      for (const d of cat.citations.domains) {
        if (isUnofficialDomain(d.domain)) expected += d.responses;
      }
    }
    expect(snapshot.globalAudit.unofficialCitationCount).toBe(expected);
  });

  it('isUnofficialDomain uses exact/subdomain boundary matching without false positives', () => {
    expect(isUnofficialDomain('pickle.plus')).toBe(true);
    expect(isUnofficialDomain('www.pickle.plus')).toBe(true);
    expect(isUnofficialDomain('linkid.pw')).toBe(true);
    expect(isUnofficialDomain('buts.co.kr')).toBe(true);
    expect(isUnofficialDomain('tributs.com')).toBe(false);
    expect(isUnofficialDomain('debuts.co.kr')).toBe(false);
    expect(isUnofficialDomain('blinkid.com')).toBe(false);
  });

  it('receipt SVG escapes disclaimer once and keeps stamp above footer divider for 8 offers', () => {
    const offers = Array.from({ length: 8 }, (_, i) => ({
      name: `오퍼 ${i + 1}`,
      hubName: '공식 허브',
      priceKrw: 5000,
    }));
    const svg = generateReceiptSvg({
      weekStart: '2026-12-27',
      methodologyVersion: '7.3',
      catalogCheckedAt: '2026-12-28',
      fxRate: 1450,
      carrierLabel: '알뜰폰',
      selectedBrandNames: ['넷플릭스'],
      offers,
      aiRank1TotalKrw: 50000,
      directTotalKrw: 50000,
      optimalTotalKrw: 40000,
      savingsVsDirectKrw: 10000,
      annualSavingsKrw: 120000,
      disclaimer:
        'A & B 테스트 면책 문구입니다. GenRank.com이 본 서비스를 보증하지 않습니다.',
    });
    expect(svg).not.toContain('&amp;amp;');
    expect(svg).toContain('A &amp; B');

    const stampMatch = svg.match(/translate\(270,\s*(\d+)\)/);
    const footerLines = [...svg.matchAll(/<line x1="48" y1="(\d+)"/g)].map((m) =>
      Number(m[1]),
    );
    const stampY = Number(stampMatch?.[1] ?? 0);
    const footerDividerY = footerLines[footerLines.length - 1] ?? 0;
    // Stamp rect extends +30px down (plus slight rotation clearance -> require >= 40px gap)
    expect(footerDividerY - stampY).toBeGreaterThanOrEqual(40);
  });

  it('optimizer enforces declared requiresMembershipOrOffer IDs generically for non-Naver add-ons', () => {
    const customOffers: OfferDef[] = [
      {
        id: 'coupang-wow-base',
        name: '쿠팡 와우',
        hubName: '쿠팡',
        covers: ['coupang-wow'],
        priceKrw: 7890,
        priceType: 'fixed',
        hasAds: false,
        requiresContract: false,
        requiresAnnual: false,
        requiresStudent: false,
        sourceUrl: 'https://www.coupang.com/',
        checkedAt: '2026-12-28',
        steps: ['쿠팡 와우 가입'],
      },
      {
        id: 'custom-wow-addon',
        name: '와우 전용 리디 추가',
        hubName: '쿠팡',
        covers: ['ridi-select'],
        priceKrw: 2000,
        priceType: 'addon',
        requiresMembershipOrOffer: ['coupang-wow', 'coupang-wow-base'],
        hasAds: false,
        requiresContract: false,
        requiresAnnual: false,
        requiresStudent: false,
        sourceUrl: 'https://www.coupang.com/',
        checkedAt: '2026-12-28',
        steps: ['와우 추가'],
      },
      {
        id: 'ridi-direct-test',
        name: '리디 직구독',
        hubName: '공식',
        covers: ['ridi-select'],
        priceKrw: 4900,
        priceType: 'fixed',
        hasAds: false,
        requiresContract: false,
        requiresAnnual: false,
        requiresStudent: false,
        sourceUrl: 'https://select.ridibooks.com/',
        checkedAt: '2026-12-28',
        steps: ['리디 가입'],
      },
    ];

    // Without coupang-wow owned or selected, custom-wow-addon must NOT be picked even if naver-membership IS owned
    const withNaverOnly = optimizeBundle(
      ['ridi-select'],
      {
        carrier: 'MVNO',
        allowAds: true,
        allowContract: false,
        allowAnnual: false,
        isStudent: false,
        ownedMemberships: ['naver-membership'],
        referenceDate: '2026-12-28',
      },
      customOffers,
    );
    expect(withNaverOnly.optimalTotalKrw).toBe(4900);

    // With coupang-wow owned, custom-wow-addon IS unlocked
    const withWow = optimizeBundle(
      ['ridi-select'],
      {
        carrier: 'MVNO',
        allowAds: true,
        allowContract: false,
        allowAnnual: false,
        isStudent: false,
        ownedMemberships: ['coupang-wow'],
        referenceDate: '2026-12-28',
      },
      customOffers,
    );
    expect(withWow.optimalTotalKrw).toBe(2000);
  });

  it('App.tsx does not freeze referenceDate to CATALOG_CHECKED_AT and reads STORAGE_SAVED_KEY', () => {
    const appSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8',
    );
    expect(appSource).not.toContain('referenceDate: CATALOG_CHECKED_AT');
    expect(appSource).toContain('localStorage.getItem(STORAGE_SAVED_KEY)');
  });
});

// Unused import guard for vitest hooks
void beforeAll;
void afterAll;
