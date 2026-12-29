import fs from 'node:fs';
import path from 'node:path';
import {
  buildWatchdogMarkdown,
  computeTextHash,
  diffUrlSnapshot,
  extractPriceTokens,
  stripHtmlToText,
} from './watchdog-lib.mjs';

const OFFLINE_ONLY = process.argv.includes('--offline-audit');
const UPDATE_BASELINE = process.argv.includes('--update-baseline');
const TODAY = new Date().toISOString().slice(0, 10);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const CATALOG_PATH = path.resolve(process.cwd(), 'data/catalog.json');
const HASHES_PATH = path.resolve(process.cwd(), 'data/catalog-hashes.json');

function daysUntil(expiresAt, refDate) {
  const [ey, em, ed] = expiresAt.split('-').map(Number);
  const [ry, rm, rd] = refDate.split('-').map(Number);
  return Math.floor(
    (Date.UTC(ey, em - 1, ed) - Date.UTC(ry, rm - 1, rd)) / 86400000,
  );
}

function loadBaseline() {
  try {
    const raw = fs.readFileSync(HASHES_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.urls && typeof parsed.urls === 'object') {
      return parsed;
    }
  } catch {
    // start from empty baseline
  }
  return { schemaVersion: 1, updatedAt: TODAY, urls: {} };
}

async function main() {
  const ledger = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
  const brands = Array.isArray(ledger.brands) ? ledger.brands : [];
  const offers = Array.isArray(ledger.offers) ? ledger.offers : [];
  const advisoryCards = Array.isArray(ledger.advisoryCards)
    ? ledger.advisoryCards
    : [];
  const catalogCheckedAt = String(ledger.catalogCheckedAt ?? '');

  const errors = [];
  const warnings = [];
  const priceChanges = [];
  const hashChanges = [];

  if (ledger.schemaVersion !== 1) {
    errors.push(`지원하지 않는 schemaVersion: ${ledger.schemaVersion}`);
  }
  if (!ISO_DATE_RE.test(catalogCheckedAt)) {
    errors.push(`잘못된 catalogCheckedAt 형식: ${catalogCheckedAt}`);
  }

  const seenBrandIds = new Set();
  for (const b of brands) {
    if (seenBrandIds.has(b.id)) errors.push(`중복 브랜드 ID: ${b.id}`);
    seenBrandIds.add(b.id);
    if (!String(b.officialUrl).startsWith('https://')) {
      errors.push(`비HTTPS 브랜드 URL: ${b.id} -> ${b.officialUrl}`);
    }
    if (!String(b.cancelUrl).startsWith('https://')) {
      errors.push(`비HTTPS 해지 URL: ${b.id} -> ${b.cancelUrl}`);
    }
    if (typeof b.directPriceKrw !== 'number' || !Number.isFinite(b.directPriceKrw) || b.directPriceKrw < 0) {
      errors.push(`잘못된 브랜드 가격: ${b.id}`);
    }
  }

  const seenOfferIds = new Set();
  for (const o of offers) {
    if (seenOfferIds.has(o.id)) errors.push(`중복 오퍼 ID: ${o.id}`);
    seenOfferIds.add(o.id);
    if (!String(o.sourceUrl).startsWith('https://')) {
      errors.push(`비HTTPS 오퍼 URL: ${o.id} -> ${o.sourceUrl}`);
    }
    if (!ISO_DATE_RE.test(o.checkedAt || '')) {
      errors.push(`잘못된 checkedAt 형식: ${o.id}`);
    }
    if (typeof o.priceKrw !== 'number' || !Number.isFinite(o.priceKrw) || o.priceKrw < 0) {
      errors.push(`잘못된 오퍼 가격: ${o.id}`);
    }
    for (const coveredId of o.covers || []) {
      if (!seenBrandIds.has(coveredId)) {
        errors.push(`존재하지 않는 브랜드 참조: ${o.id} -> ${coveredId}`);
      }
    }
    if (o.expiresAt) {
      if (!ISO_DATE_RE.test(o.expiresAt)) {
        errors.push(`잘못된 expiresAt 형식: ${o.id} -> ${o.expiresAt}`);
      } else {
        const left = daysUntil(o.expiresAt, TODAY);
        if (left < 0) {
          warnings.push(`만료됨: ${o.id} (${o.name}) — ${o.expiresAt}`);
        } else if (left <= 7) {
          warnings.push(
            `만료 임박(D-${left}): ${o.id} (${o.name}) — ${o.expiresAt}`,
          );
        }
      }
    }
  }

  const seenCardIds = new Set();
  for (const c of advisoryCards) {
    if (seenCardIds.has(c.id)) errors.push(`중복 카드 ID: ${c.id}`);
    seenCardIds.add(c.id);
    if (!String(c.sourceUrl).startsWith('https://')) {
      errors.push(`비HTTPS 카드 URL: ${c.id} -> ${c.sourceUrl}`);
    }
  }

  const onlineResults = [];
  const baseline = loadBaseline();
  const nextUrls = { ...baseline.urls };
  let baselineChanged = false;

  if (!OFFLINE_ONLY) {
    const urls = Array.from(
      new Set([
        ...offers.map((o) => o.sourceUrl),
        ...advisoryCards.map((c) => c.sourceUrl),
      ]),
    ).sort();

    for (const url of urls) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { 'User-Agent': 'SubMeta-Catalog-Watchdog/2.1' },
        });
        const html = await res.text();
        const plain = stripHtmlToText(html);
        const hash = computeTextHash(plain);
        const priceTokens = extractPriceTokens(html);
        const prevEntry = baseline.urls[url];
        const nextEntry = { hash, priceTokens, lastCheckedAt: TODAY, status: res.status };
        const diff = diffUrlSnapshot(prevEntry, nextEntry);

        if (diff.status === 'priceChanged') {
          priceChanges.push({
            url,
            addedPrices: diff.addedPrices,
            removedPrices: diff.removedPrices,
          });
        } else if (diff.status === 'hashChanged') {
          hashChanges.push(url);
        }

        if (res.status >= 400) {
          warnings.push(`HTTP ${res.status}: ${url}`);
        } else if (diff.status !== 'unchanged') {
          nextUrls[url] = nextEntry;
          baselineChanged = true;
        }

        onlineResults.push({
          url,
          status: res.status,
          hash,
          priceCount: priceTokens.length,
          diffStatus: diff.status,
        });
      } catch (err) {
        onlineResults.push({
          url,
          status: 'ERR',
          hash: '-',
          priceCount: 0,
          diffStatus: 'error',
        });
        warnings.push(`접속 실패: ${url} (${err.message})`);
      } finally {
        clearTimeout(timer);
      }
    }

    if (UPDATE_BASELINE && baselineChanged) {
      const nextBaseline = {
        schemaVersion: 1,
        updatedAt: TODAY,
        urls: nextUrls,
      };
      fs.writeFileSync(
        HASHES_PATH,
        JSON.stringify(nextBaseline, null, 2) + '\n',
        'utf8',
      );
    }
  }

  const report = buildWatchdogMarkdown({
    today: TODAY,
    offlineOnly: OFFLINE_ONLY,
    catalogCheckedAt,
    counts: {
      brands: brands.length,
      offers: offers.length,
      advisoryCards: advisoryCards.length,
    },
    errors,
    warnings,
    priceChanges,
    hashChanges,
    onlineResults,
  });

  console.log(report);
  if (errors.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
