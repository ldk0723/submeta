import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createGenRankEditionStore } from '../server/genrank';
import { createApp } from '../server/index';
import type { SnapshotData } from '../src/engine/types';
import { renderApp } from '../src/entry-server';

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const TEST_SECRET = 'API_KEY_NEVER_LEAK';
const TEST_ORIGIN = 'https://submeta.cloud.run';

const SSR_TEMPLATE = `<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <!--head-tags-->
  </head>
  <body>
    <div id="root"><!--app-html--></div>
    <!--ssr-state-->
    <script type="module" src="/src/entry-client.tsx"></script>
  </body>
</html>`;

function loadRealSnapshot(): SnapshotData {
  return JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'data/snapshot.json'), 'utf8'),
  ) as SnapshotData;
}

function extractTitle(html: string): string {
  const m = html.match(/<title>([\s\S]*?)<\/title>/);
  return m ? m[1] : '';
}

function extractMetaContent(html: string, attr: 'name' | 'property', key: string): string {
  const pattern = new RegExp(
    `<meta\\s+${attr}="${key}"\\s+content="([^"]*)"`,
  );
  const m = html.match(pattern);
  return m ? m[1] : '';
}

function extractCanonical(html: string): string {
  const m = html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/);
  return m ? m[1] : '';
}

function extractStateRaw(html: string): string {
  const m = html.match(
    /<script id="__SUBMETA_STATE__" type="application\/json">([\s\S]*?)<\/script>/,
  );
  return m ? m[1] : '';
}

async function startTestServer(options: {
  snapshot: SnapshotData;
  fxRate?: number;
  ssrTemplate?: string;
}): Promise<{ server: Server; baseUrl: string }> {
  const editionStore = createGenRankEditionStore({
    snapshotLoader: async () => options.snapshot,
    apiKeyProvider: () => TEST_SECRET,
    fetchFn: async () => new Response('{}', { status: 503 }),
  });
  const app = createApp({
    editionStore,
    fxRateProvider: async () => options.fxRate ?? 1450,
    ssrTemplate: options.ssrTemplate ?? SSR_TEMPLATE,
    ssrRenderer: renderApp,
    publicOrigin: TEST_ORIGIN,
  });

  let server!: Server;
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  return { server, baseUrl: `http://127.0.0.1:${addr.port}` };
}

describe('Express SSR pipeline, SEO endpoints, OG PNG routes, and security', () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    const started = await startTestServer({
      snapshot: loadRealSnapshot(),
      fxRate: 1450,
    });
    server = started.server;
    baseUrl = started.baseUrl;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('GET / renders full SSR HTML with hero figures, GenRank links, SEO tags, JSON-LD, state, no noindex, and no leaked secret', async () => {
    const res = await fetch(`${baseUrl}/`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/html');

    const html = await res.text();
    expect(html).toContain('65,200');
    expect(html).toContain('50,700');
    expect(html).toContain('2026-12-27');
    expect(html).toContain('/ko-kr/c/');
    expect(html).toContain('/ko-kr/e/');
    expect(html).toContain('/ko-kr/q/');
    expect(html).toContain(`<link rel="canonical" href="${TEST_ORIGIN}/"`);
    expect(html).toContain('og:image');
    expect(html).toContain('application/ld+json');
    expect(html).toContain('__SUBMETA_STATE__');
    expect(html).not.toContain('noindex');
    expect(html).not.toContain(TEST_SECRET);

    expect(html.match(/<title>/g)?.length ?? 0).toBe(1);
    expect(html.match(/<meta name="description"/g)?.length ?? 0).toBe(1);
  });

  it('화면과 데이터를 gzip으로 줄여서 보낸다', async () => {
    for (const pathname of ['/', '/brands', '/api/edition']) {
      const res = await fetch(`${baseUrl}${pathname}`, {
        headers: { 'Accept-Encoding': 'gzip' },
      });
      expect(res.status).toBe(200);
      expect(res.headers.get('content-encoding'), pathname).toBe('gzip');
      expect((await res.text()).length).toBeGreaterThan(1000);
    }
  });

  it('renders route-specific titles, descriptions, canonicals, and og:image URLs', async () => {
    const routes = [
      '/categories/software-ai-assistants',
      '/brands/chatgpt',
      '/questions/ai-assistants-best-general',
      '/tools/budget',
    ];

    const titles = new Set<string>();
    const descriptions = new Set<string>();
    const ogImages = new Set<string>();

    for (const routePath of routes) {
      const res = await fetch(`${baseUrl}${routePath}`);
      expect(res.status).toBe(200);
      const html = await res.text();

      const title = extractTitle(html);
      const desc = extractMetaContent(html, 'name', 'description');
      const canonical = extractCanonical(html);
      const ogImage = extractMetaContent(html, 'property', 'og:image');

      expect(title.length).toBeGreaterThan(5);
      expect(desc.length).toBeGreaterThan(10);
      expect(canonical).toBe(`${TEST_ORIGIN}${routePath}`);
      expect(ogImage).toContain(`${TEST_ORIGIN}/og/`);
      expect(html).not.toContain('noindex');

      titles.add(title);
      descriptions.add(desc);
      ogImages.add(ogImage);
    }

    expect(titles.size).toBe(routes.length);
    expect(descriptions.size).toBe(routes.length);
    expect(ogImages.size).toBe(routes.length);
  });

  it('returns 301 canonical redirects for legacy query views and Korean brand slugs', async () => {
    const r1 = await fetch(`${baseUrl}/?view=budget`, { redirect: 'manual' });
    expect(r1.status).toBe(301);
    expect(r1.headers.get('location')).toBe('/tools/budget');

    const r2 = await fetch(`${baseUrl}/brands/%EB%84%B7%ED%94%8C%EB%A6%AD%EC%8A%A4`, {
      redirect: 'manual',
    });
    expect(r2.status).toBe(301);
    expect(r2.headers.get('location')).toBe('/brands/netflix');

    const r3 = await fetch(`${baseUrl}/index.html`, { redirect: 'manual' });
    expect(r3.status).toBe(301);
    expect(r3.headers.get('location')).toBe('/');

    const r4 = await fetch(`${baseUrl}/index.html?b=chatgpt`, {
      redirect: 'manual',
    });
    expect(r4.status).toBe(301);
    expect(r4.headers.get('location')).toBe('/?b=chatgpt');
  });

  it('returns 404 HTML with noindex and recovery links for missing and malformed URLs', async () => {
    const badPaths = ['/does-not-exist', '/brands/%E0%A4%A', '/questions/%ZZ'];
    for (const p of badPaths) {
      const res = await fetch(`${baseUrl}${p}`);
      expect(res.status).toBe(404);
      expect(res.headers.get('content-type')).toContain('text/html');
      const html = await res.text();
      expect(html).toContain('noindex');
      expect(html).toContain('href="/"');
      expect(html).toContain('href="/categories"');
      expect(html).toContain('href="/brands"');
      expect(html).toContain('href="/questions"');
    }
  });

  it('serves /robots.txt with sitemap URL pointing to publicOrigin', async () => {
    const res = await fetch(`${baseUrl}/robots.txt`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/plain');
    const text = await res.text();
    expect(text).toContain(`Sitemap: ${TEST_ORIGIN}/sitemap.xml`);
  });

  it('serves /sitemap.xml with 71 <loc> entries', async () => {
    const res = await fetch(`${baseUrl}/sitemap.xml`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('xml');
    const xml = await res.text();
    const locMatches = xml.match(/<loc>[^<]+<\/loc>/g) ?? [];
    expect(locMatches.length).toBe(71);
    expect(xml).toContain(`<loc>${TEST_ORIGIN}/</loc>`);
  });

  it('serves PNG bytes with Cache-Control on /og.png, index OG routes, and /og/:kind/:slug.png and 404 on invalid/missing/malformed OG paths', async () => {
    for (const ogPath of [
      '/og.png',
      '/og/categories.png',
      '/og/brands.png',
      '/og/questions.png',
      '/og/brand/chatgpt.png',
      '/og/tool/budget.png',
    ]) {
      const res = await fetch(`${baseUrl}${ogPath}`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('image/png');
      expect(res.headers.get('cache-control')).toBe('public, max-age=3600');
      const buf = Buffer.from(await res.arrayBuffer());
      expect(buf.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
    }

    for (const missingOg of [
      '/og/brand/missing.png',
      '/og/brand/%ZZ.png',
      '/og/invalid/chatgpt.png',
      '/og/home/index.png',
    ]) {
      const res = await fetch(`${baseUrl}${missingOg}`);
      expect(res.status).toBe(404);
    }
  });

  it('passes edition.snapshot into optimizeBundle in POST /api/diagnose so aiRank1TotalKrw reflects dynamic rank 1', async () => {
    const customSnapshot = loadRealSnapshot();
    // Place Netflix (13,500원) as rank #1 in videostreaming so diagnosing Coupang Play (7,890원)
    // yields aiRank1TotalKrw = 13,500원 when edition.snapshot is passed into optimizeBundle.
    customSnapshot.categories['software-entertainment-videostreaming'].rankings = [
      { id: 'n1', slug: '넷플릭스', name: '넷플릭스', rank: 1, score: 500, previous_rank: 1 },
      { id: 'c1', slug: '쿠팡플레이', name: '쿠팡플레이', rank: 3, score: 200, previous_rank: 3 },
    ];

    const custom = await startTestServer({ snapshot: customSnapshot, fxRate: 1450 });
    try {
      const res = await fetch(`${custom.baseUrl}/api/diagnose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandIds: ['coupang-play'],
          constraints: {
            carrier: 'MVNO',
            allowAds: true,
            allowContract: false,
            allowAnnual: false,
            isStudent: false,
            ownedMemberships: [],
            referenceDate: '2026-12-30',
          },
        }),
      });
      expect(res.status).toBe(200);
      const data = (await res.json()) as {
        result: { directTotalKrw: number; aiRank1TotalKrw: number };
      };
      expect(data.result.directTotalKrw).toBe(7890);
      expect(data.result.aiRank1TotalKrw).toBe(13500);
    } finally {
      await new Promise<void>((resolve) => custom.server.close(() => resolve()));
    }
  });

  it('escapes </script><script>alert(1)</script> and preserves literal $& sequences inside __SUBMETA_STATE__', async () => {
    const xssPayload = '</script><script>alert(1)</script> $& $20';
    const xssSnapshot = loadRealSnapshot();
    const targetQ =
      xssSnapshot.categories['software-ai-assistants'].questions[0];
    targetQ.text = `테스트 질문 ${xssPayload}`;

    const xssServer = await startTestServer({ snapshot: xssSnapshot, fxRate: 1450 });
    try {
      const res = await fetch(
        `${xssServer.baseUrl}/questions/${encodeURIComponent(targetQ.slug)}`,
      );
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(html).not.toContain('</script><script>alert(1)</script>');

      const rawState = extractStateRaw(html);
      expect(rawState.length).toBeGreaterThan(0);
      expect(rawState).not.toContain('</script>');
      expect(rawState).not.toContain('<script>');

      const parsedState = JSON.parse(rawState) as { snapshot: SnapshotData };
      expect(
        parsedState.snapshot.categories['software-ai-assistants'].questions[0]
          .text,
      ).toBe(`테스트 질문 ${xssPayload}`);
    } finally {
      await new Promise<void>((resolve) => xssServer.server.close(() => resolve()));
    }
  });
});
