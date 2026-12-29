import path from 'node:path';
import { pathToFileURL } from 'node:url';
import express from 'express';
import { buildCatalogIndex } from '../src/engine/catalogSchema';
import { computeFlexibilityScores } from '../src/engine/flexibility';
import { generateBillingIcs } from '../src/engine/ics';
import { optimizeBundle } from '../src/engine/optimizer';
import { findSwapSuggestions } from '../src/engine/swap';
import type { Carrier, UserConstraints } from '../src/engine/types';
import { createCatalogStore } from './catalogStore';
import { getUsdKrwRate } from './fx';
import { createGenRankEditionStore } from './genrank';

const VALID_CARRIERS = new Set<Carrier>(['MVNO', 'SKT', 'KT', 'LGU']);

export interface AppDependencies {
  editionStore?: ReturnType<typeof createGenRankEditionStore>;
  catalogStore?: ReturnType<typeof createCatalogStore>;
  fxRateProvider?: () => Promise<number>;
}

export function createApp(deps: AppDependencies = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '128kb' }));

  const editionStore = deps.editionStore ?? createGenRankEditionStore();
  const catalogStore = deps.catalogStore ?? createCatalogStore();
  const fxRateProvider = deps.fxRateProvider ?? (() => getUsdKrwRate());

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
        ownedMemberships: Array.isArray(rawConstraints.ownedMemberships)
          ? rawConstraints.ownedMemberships.filter(
              (m): m is string => typeof m === 'string',
            )
          : [],
        referenceDate: rawConstraints.referenceDate,
        fxRate: rawConstraints.fxRate ?? fxRate,
        uplusVip: rawConstraints.uplusVip ?? false,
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
      }

      const result = optimizeBundle(activeBrands, constraints, catalog.ledger);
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
        : '구독메타 결제·혜택 점검일';
    const rawDay = Number(req.query.day ?? 1);
    const dayOfMonth = Number.isFinite(rawDay) ? Math.floor(rawDay) : 1;
    const now = new Date();
    const rawYear = Number(req.query.year ?? now.getUTCFullYear());
    const rawMonth = Number(req.query.month ?? now.getUTCMonth() + 1);
    const description =
      typeof req.query.desc === 'string' && req.query.desc.trim()
        ? req.query.desc.trim().slice(0, 400)
        : '기존 직결제 해지 여부 및 공식 결합 경로 청구 금액을 확인하세요.';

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

  // Static SPA serving (built frontend in dist/)
  const distDir = path.resolve(process.cwd(), 'dist');
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'), (err) => {
      if (err) {
        res.status(404).send('Frontend build not found. Run npm run build.');
      }
    });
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
