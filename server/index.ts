import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import compression from 'compression';
import express from 'express';
import { buildCatalogIndex } from '../src/engine/catalogSchema';
import { computeFlexibilityScores } from '../src/engine/flexibility';
import { generateBillingIcs } from '../src/engine/ics';
import { sanitizeAiPlans } from '../src/engine/aiPlans';
import { optimizeBundle } from '../src/engine/optimizer';
import { findSwapSuggestions } from '../src/engine/swap';
import type { Carrier, UserConstraints } from '../src/engine/types';
import { parseRoute, resolveRedirect, type RouteMatch } from '../src/router';
import type { InitialSsrState } from '../src/types/ssr';
import { createCatalogStore } from './catalogStore';
import { getUsdKrwRate } from './fx';
import { createGenRankEditionStore } from './genrank';
import { createOgRenderer, type OgKind } from './og';
import {
  buildPageMeta,
  buildRobotsTxt,
  buildSitemapXml,
  escapeJsonForHtml,
  renderHeadTags,
  resolveOrigin,
} from './seo';

const VALID_CARRIERS = new Set<Carrier>(['MVNO', 'SKT', 'KT', 'LGU']);
const VALID_OG_KINDS = new Set<OgKind>(['brand', 'category', 'question', 'tool']);

function getKstDateString(nowMs = Date.now()): string {
  return new Date(nowMs + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function safeDecodeURIComponent(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export interface AppDependencies {
  editionStore?: ReturnType<typeof createGenRankEditionStore>;
  catalogStore?: ReturnType<typeof createCatalogStore>;
  fxRateProvider?: () => Promise<number>;
  ssrTemplate?: string;
  ssrRenderer?: (state: InitialSsrState) => string;
  ogRenderer?: ReturnType<typeof createOgRenderer>;
  publicOrigin?: string;
}

export function createApp(deps: AppDependencies = {}) {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(compression());
  app.use(express.json({ limit: '128kb' }));

  const editionStore = deps.editionStore ?? createGenRankEditionStore();
  const catalogStore = deps.catalogStore ?? createCatalogStore();
  const fxRateProvider = deps.fxRateProvider ?? (() => getUsdKrwRate());
  const ogRenderer = deps.ogRenderer ?? createOgRenderer();
  const publicOrigin = deps.publicOrigin ?? process.env.PUBLIC_ORIGIN;

  app.get('/api/health', async (_req, res) => {
    try {
      const [edition, catalog, fxRate] = await Promise.all([
        editionStore.getEdition(),
        catalogStore.getCatalog(),
        fxRateProvider(),
      ]);
      res.json({
        ok: true,
        weekStart: edition.snapshot.weekStart,
        methodologyVersion: edition.snapshot.methodologyVersion,
        source: edition.source,
        catalogCheckedAt: catalog.ledger.catalogCheckedAt,
        catalogSource: catalog.source,
        fxRate,
        totalQuestions: edition.snapshot.totalQuestions,
      });
    } catch {
      res.status(503).json({ ok: false, error: 'Snapshot unavailable' });
    }
  });

  app.get('/api/catalog', async (_req, res) => {
    try {
      const catalog = await catalogStore.getCatalog();
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.json({
        ledger: catalog.ledger,
        source: catalog.source,
        stale: catalog.stale,
        lastRefreshedAt: catalog.lastRefreshedAt,
        remoteConfigured: catalog.remoteConfigured,
      });
    } catch {
      res.status(503).json({ error: 'Failed to load catalog data' });
    }
  });

  app.get('/api/edition', async (_req, res) => {
    try {
      const [edition, fxRate] = await Promise.all([
        editionStore.getEdition(),
        fxRateProvider(),
      ]);
      res.setHeader('Cache-Control', 'public, max-age=60');
      res.json({
        ...edition.snapshot,
        fxRate,
        source: edition.source,
        stale: edition.stale,
        lastRefreshedAt: edition.lastRefreshedAt,
      });
    } catch {
      res.status(503).json({ error: 'Failed to load edition data' });
    }
  });

  app.post('/api/diagnose', async (req, res) => {
    const body = req.body as {
      brandIds?: unknown;
      constraints?: Partial<UserConstraints>;
      applySwap?: boolean;
    };

    if (!body || !Array.isArray(body.brandIds)) {
      res.status(400).json({ error: 'brandIds must be an array of strings' });
      return;
    }

    try {
      const [edition, catalog, fxRate] = await Promise.all([
        editionStore.getEdition(),
        catalogStore.getCatalog(),
        fxRateProvider(),
      ]);
      const { brandById } = buildCatalogIndex(catalog.ledger);

      const brandIds = Array.from(
        new Set(
          body.brandIds
            .filter((id): id is string => typeof id === 'string')
            .filter((id) => Boolean(brandById[id])),
        ),
      );
      if (brandIds.length === 0) {
        res.status(400).json({ error: 'At least one valid brandId is required' });
        return;
      }

      const rawConstraints = body.constraints ?? {};
      const rawCarrier = rawConstraints.carrier ?? 'MVNO';
      const carrier: Carrier = VALID_CARRIERS.has(rawCarrier)
        ? rawCarrier
        : 'MVNO';

      const boolFields = [
        'allowAds',
        'allowContract',
        'allowAnnual',
        'isStudent',
        'naverClub',
        'uplusVip',
      ] as const;
      for (const field of boolFields) {
        if (
          rawConstraints[field] !== undefined &&
          typeof rawConstraints[field] !== 'boolean'
        ) {
          res.status(400).json({ error: `${field} must be a boolean` });
          return;
        }
      }

      if (rawConstraints.referenceDate !== undefined) {
        const rd = rawConstraints.referenceDate;
        if (typeof rd !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(rd)) {
          res
            .status(400)
            .json({ error: 'referenceDate must be YYYY-MM-DD string' });
          return;
        }
        const [y, m, d] = rd.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        if (
          dt.getUTCFullYear() !== y ||
          dt.getUTCMonth() + 1 !== m ||
          dt.getUTCDate() !== d
        ) {
          res.status(400).json({ error: 'referenceDate is not a valid date' });
          return;
        }
      }

      if (rawConstraints.fxRate !== undefined) {
        if (
          typeof rawConstraints.fxRate !== 'number' ||
          !Number.isFinite(rawConstraints.fxRate) ||
          rawConstraints.fxRate < 500 ||
          rawConstraints.fxRate > 3000
        ) {
          res
            .status(400)
            .json({ error: 'fxRate must be a finite number between 500 and 3000' });
          return;
        }
      }

      const constraints: UserConstraints = {
        carrier,
        allowAds: rawConstraints.allowAds ?? true,
        allowContract: rawConstraints.allowContract ?? false,
        allowAnnual: rawConstraints.allowAnnual ?? false,
        isStudent: rawConstraints.isStudent ?? false,
        naverClub: rawConstraints.naverClub ?? false,
        ownedMemberships: Array.isArray(rawConstraints.ownedMemberships)
          ? rawConstraints.ownedMemberships.filter(
              (m): m is string => typeof m === 'string',
            )
          : [],
        referenceDate: rawConstraints.referenceDate,
        fxRate: rawConstraints.fxRate ?? fxRate,
        uplusVip: rawConstraints.uplusVip ?? false,
        aiPlans: sanitizeAiPlans(rawConstraints.aiPlans, catalog.ledger.brands),
      };

      let swaps = findSwapSuggestions(
        brandIds,
        constraints,
        edition.snapshot,
        catalog.ledger,
      );
      let activeBrands = brandIds;
      if (body.applySwap && swaps.length > 0) {
        activeBrands = swaps[0].nextBrandIds;
        constraints.aiPlans = swaps[0].nextAiPlans;
      }

      const result = optimizeBundle(
        activeBrands,
        constraints,
        catalog.ledger,
        edition.snapshot,
      );
      if (body.applySwap) {
        swaps = findSwapSuggestions(
          activeBrands,
          constraints,
          edition.snapshot,
          catalog.ledger,
        );
      }
      const flexibility = computeFlexibilityScores(
        edition.snapshot,
        constraints,
        catalog.ledger,
      );

      res.json({
        result,
        swaps,
        flexibility,
        audit: edition.snapshot.globalAudit,
        fxRate: constraints.fxRate,
        catalogCheckedAt: catalog.ledger.catalogCheckedAt,
      });
    } catch {
      res.status(500).json({ error: 'Diagnosis failed' });
    }
  });

  app.get('/api/ics', (req, res) => {
    const title =
      typeof req.query.title === 'string' && req.query.title.trim()
        ? req.query.title.trim().slice(0, 80)
        : '감자 깎기 구독료 확인하는 날';
    const rawDay = Number(req.query.day ?? 1);
    const dayOfMonth = Number.isFinite(rawDay) ? Math.floor(rawDay) : 1;
    const now = new Date();
    const rawYear = Number(req.query.year ?? now.getUTCFullYear());
    const rawMonth = Number(req.query.month ?? now.getUTCMonth() + 1);
    const description =
      typeof req.query.desc === 'string' && req.query.desc.trim()
        ? req.query.desc.trim().slice(0, 400)
        : '예전 구독을 해지했는지, 새로 가입한 곳에서 얼마가 나갔는지 확인하세요.';

    const ics = generateBillingIcs({
      title,
      dayOfMonth,
      year: Number.isFinite(rawYear) ? rawYear : now.getUTCFullYear(),
      month: Number.isFinite(rawMonth) ? rawMonth : now.getUTCMonth() + 1,
      description,
    });

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="submeta-reminder.ics"',
    );
    res.send(ics);
  });

  // Avoid noisy browser errors if /favicon.ico is requested directly
  app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
  });

  app.get('/robots.txt', (req, res) => {
    const origin = resolveOrigin(req, publicOrigin);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(buildRobotsTxt(origin));
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      const [edition, catalog] = await Promise.all([
        editionStore.getEdition(),
        catalogStore.getCatalog(),
      ]);
      const origin = resolveOrigin(req, publicOrigin);
      res.setHeader('Content-Type', 'application/xml; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.send(buildSitemapXml(origin, edition.snapshot, catalog.ledger));
    } catch (err) {
      console.error(
        '[submeta] sitemap generation failed:',
        err instanceof Error ? err.message : 'unknown error',
      );
      res.status(503).send('Sitemap unavailable');
    }
  });

  app.get('/og.png', async (_req, res) => {
    try {
      const [edition, catalog, fxRate] = await Promise.all([
        editionStore.getEdition(),
        catalogStore.getCatalog(),
        fxRateProvider(),
      ]);
      const referenceDate = getKstDateString();
      const png = ogRenderer.renderPng({
        kind: 'home',
        snapshot: edition.snapshot,
        catalog: catalog.ledger,
        fxRate,
        referenceDate,
      });
      if (!png) {
        res.status(404).send('Not found');
        return;
      }
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(png);
    } catch (err) {
      console.error(
        '[submeta] og.png generation failed:',
        err instanceof Error ? err.message : 'unknown error',
      );
      res.status(500).send('OG image generation failed');
    }
  });

  // Dedicated index OG images so every index route has its own unique og:image
  for (const indexKind of ['categories', 'brands', 'questions'] as const) {
    app.get(`/og/${indexKind}.png`, async (_req, res) => {
      try {
        const [edition, catalog, fxRate] = await Promise.all([
          editionStore.getEdition(),
          catalogStore.getCatalog(),
          fxRateProvider(),
        ]);
        const referenceDate = getKstDateString();
        const png = ogRenderer.renderPng({
          kind: indexKind,
          snapshot: edition.snapshot,
          catalog: catalog.ledger,
          fxRate,
          referenceDate,
        });
        if (!png) {
          res.status(404).send('Not found');
          return;
        }
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=3600');
        res.send(png);
      } catch (err) {
        console.error(
          `[submeta] og/${indexKind}.png generation failed:`,
          err instanceof Error ? err.message : 'unknown error',
        );
        res.status(500).send('OG image generation failed');
      }
    });
  }

  // Handle /og/:kind/:slug.png via req.path to avoid Express param decoding throwing URIError on malformed percent-encoding
  app.use('/og', async (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      next();
      return;
    }
    const match = req.path.match(/^\/([^/]+)\/([^/]+)\.png$/);
    if (!match) {
      res.status(404).send('Not found');
      return;
    }
    const kindDecoded = safeDecodeURIComponent(match[1]);
    const slugDecoded = safeDecodeURIComponent(match[2]);
    if (
      !kindDecoded ||
      !slugDecoded ||
      !VALID_OG_KINDS.has(kindDecoded as OgKind)
    ) {
      res.status(404).send('Not found');
      return;
    }
    try {
      const [edition, catalog, fxRate] = await Promise.all([
        editionStore.getEdition(),
        catalogStore.getCatalog(),
        fxRateProvider(),
      ]);
      const referenceDate = getKstDateString();
      const png = ogRenderer.renderPng({
        kind: kindDecoded as OgKind,
        slug: slugDecoded,
        snapshot: edition.snapshot,
        catalog: catalog.ledger,
        fxRate,
        referenceDate,
      });
      if (!png) {
        res.status(404).send('Not found');
        return;
      }
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(png);
    } catch (err) {
      console.error(
        '[submeta] dynamic og image generation failed:',
        err instanceof Error ? err.message : 'unknown error',
      );
      res.status(500).send('OG image generation failed');
    }
  });

  const clientDistDir = path.resolve(process.cwd(), 'dist/client');
  let cachedTemplate: string | null = deps.ssrTemplate ?? null;
  let cachedRenderer: ((state: InitialSsrState) => string) | null =
    deps.ssrRenderer ?? null;

  async function getSsrTemplate(): Promise<string> {
    if (cachedTemplate !== null) return cachedTemplate;
    const templatePath = path.join(clientDistDir, 'index.html');
    cachedTemplate = await fs.readFile(templatePath, 'utf8');
    return cachedTemplate;
  }

  async function getSsrRenderer(): Promise<(state: InitialSsrState) => string> {
    if (cachedRenderer !== null) return cachedRenderer;
    const entryPath = path.resolve(process.cwd(), 'dist/server/entry-server.js');
    // Load dynamically at runtime via file URL so esbuild does not statically bundle dist/server output
    const mod = (await import(pathToFileURL(entryPath).href)) as {
      renderApp: (state: InitialSsrState) => string;
    };
    cachedRenderer = mod.renderApp;
    return cachedRenderer;
  }

  // Redirect direct /index.html requests to / so raw SSR template is never served
  app.get('/index.html', (req, res) => {
    const queryIndex = req.originalUrl.indexOf('?');
    const search = queryIndex >= 0 ? req.originalUrl.slice(queryIndex) : '';
    res.redirect(301, `/${search}`);
  });

  // Never let express.static serve raw index.html for GET /
  app.use(express.static(clientDistDir, { index: false }));

  app.use(async (req, res, next) => {
    if (
      (req.method !== 'GET' && req.method !== 'HEAD') ||
      req.path.startsWith('/api/')
    ) {
      next();
      return;
    }

    try {
      const [edition, catalog, fxRate] = await Promise.all([
        editionStore.getEdition(),
        catalogStore.getCatalog(),
        fxRateProvider(),
      ]);

      const rawUrl = req.originalUrl || req.url || '/';
      const qIndex = rawUrl.indexOf('?');
      const rawPathname = (qIndex >= 0 ? rawUrl.slice(0, qIndex) : rawUrl) || '/';
      const rawSearch = qIndex >= 0 ? rawUrl.slice(qIndex) : '';

      let redirect: { location: string; status: 301 } | null = null;
      try {
        redirect = resolveRedirect(rawPathname, rawSearch, catalog.ledger);
      } catch {
        redirect = null;
      }
      if (redirect) {
        res.redirect(redirect.status, redirect.location);
        return;
      }

      let route: RouteMatch;
      try {
        route = parseRoute(rawPathname, edition.snapshot, catalog.ledger);
      } catch {
        route = { kind: 'not-found', pathname: rawPathname };
      }

      const referenceDate = getKstDateString();
      const origin = resolveOrigin(req, publicOrigin);

      const initialState: InitialSsrState = {
        route,
        pathname: rawPathname,
        search: rawSearch,
        snapshot: edition.snapshot,
        catalog: catalog.ledger,
        fxRate,
        referenceDate,
        editionSource: edition.source,
        catalogSource: catalog.source,
        editionStale: edition.stale,
        catalogStale: catalog.stale,
        lastRefreshedAt: edition.lastRefreshedAt,
      };

      const meta = buildPageMeta({
        route,
        origin,
        snapshot: edition.snapshot,
        catalog: catalog.ledger,
        fxRate,
        referenceDate,
      });
      const headTags = renderHeadTags(meta);
      const [template, renderer] = await Promise.all([
        getSsrTemplate(),
        getSsrRenderer(),
      ]);
      const appHtml = renderer(initialState);
      const stateScript = `<script id="__SUBMETA_STATE__" type="application/json">${escapeJsonForHtml(initialState)}</script>`;

      // Replacer functions prevent $&, $1, etc. in rendered content from triggering String.replace patterns
      const html = template
        .replace('<!--head-tags-->', () => headTags)
        .replace('<!--app-html-->', () => appHtml)
        .replace('<!--ssr-state-->', () => stateScript);

      const status = route.kind === 'not-found' ? 404 : 200;
      res.status(status);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader(
        'Cache-Control',
        status === 200 ? 'public, max-age=60, s-maxage=300' : 'no-store',
      );
      res.send(html);
    } catch (err) {
      console.error(
        '[submeta] SSR rendering failed:',
        err instanceof Error ? err.message : 'unknown error',
      );
      res.status(500).send('Server rendering failed');
    }
  });

  return app;
}

const isEntrypoint =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  const port = Number(process.env.PORT || 8080);
  const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
  const app = createApp();
  app.listen(port, host, () => {
    console.log(`SubMeta server listening at http://localhost:${port}`);
  });
}
