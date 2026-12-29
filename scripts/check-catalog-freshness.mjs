import crypto from 'node:crypto';
import path from 'node:path';
import { build } from 'esbuild';

const OFFLINE_ONLY = process.argv.includes('--offline-audit');
const TODAY = new Date().toISOString().slice(0, 10);

function daysUntil(expiresAt, refDate) {
  const [ey, em, ed] = expiresAt.split('-').map(Number);
  const [ry, rm, rd] = refDate.split('-').map(Number);
  return Math.floor(
    (Date.UTC(ey, em - 1, ed) - Date.UTC(ry, rm - 1, rd)) / 86400000,
  );
}

async function loadCatalog() {
  const entry = path.resolve(process.cwd(), 'src/engine/catalog.ts');
  const result = await build({
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  return await import(dataUrl);
}

async function main() {
  const { BRANDS, OFFERS, ADVISORY_CARDS, CATALOG_CHECKED_AT } =
    await loadCatalog();

  const errors = [];
  const warnings = [];
  const seenOfferIds = new Set();
  const seenBrandIds = new Set();

  for (const b of BRANDS) {
    if (seenBrandIds.has(b.id)) errors.push(`중복 브랜드 ID: ${b.id}`);
    seenBrandIds.add(b.id);
    if (!String(b.officialUrl).startsWith('https://')) {
      errors.push(`비HTTPS 브랜드 URL: ${b.id} -> ${b.officialUrl}`);
    }
  }

  for (const o of OFFERS) {
    if (seenOfferIds.has(o.id)) errors.push(`중복 오퍼 ID: ${o.id}`);
    seenOfferIds.add(o.id);
    if (!String(o.sourceUrl).startsWith('https://')) {
      errors.push(`비HTTPS 오퍼 URL: ${o.id} -> ${o.sourceUrl}`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(o.checkedAt || '')) {
      errors.push(`잘못된 checkedAt 형식: ${o.id}`);
    }
    for (const coveredId of o.covers || []) {
      if (!seenBrandIds.has(coveredId)) {
        errors.push(`존재하지 않는 브랜드 참조: ${o.id} -> ${coveredId}`);
      }
    }
    if (o.expiresAt) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(o.expiresAt)) {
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
  for (const c of ADVISORY_CARDS) {
    if (seenCardIds.has(c.id)) errors.push(`중복 카드 ID: ${c.id}`);
    seenCardIds.add(c.id);
    if (!String(c.sourceUrl).startsWith('https://')) {
      errors.push(`비HTTPS 카드 URL: ${c.id} -> ${c.sourceUrl}`);
    }
  }

  const onlineResults = [];
  if (!OFFLINE_ONLY) {
    const urls = Array.from(
      new Set([
        ...OFFERS.map((o) => o.sourceUrl),
        ...ADVISORY_CARDS.map((c) => c.sourceUrl),
      ]),
    );
    for (const url of urls) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { 'User-Agent': 'SubMeta-Catalog-Watchdog/2.0' },
        });
        const text = await res.text();
        const plain = text
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        const hash = crypto
          .createHash('sha256')
          .update(plain)
          .digest('hex')
          .slice(0, 12);
        onlineResults.push({ url, status: res.status, hash });
        if (res.status >= 400) {
          warnings.push(`HTTP ${res.status}: ${url}`);
        }
      } catch (err) {
        onlineResults.push({ url, status: 'ERR', hash: '-' });
        warnings.push(`접속 실패: ${url} (${err.message})`);
      } finally {
        clearTimeout(timer);
      }
    }
  }

  const lines = [
    '# 구독메타 카탈로그 최신성 점검 리포트',
    '',
    `- 실행일: ${TODAY}`,
    `- 모드: ${OFFLINE_ONLY ? '오프라인 무결성 감사' : '온라인 URL·해시 점검'}`,
    `- 원장 기준일: ${CATALOG_CHECKED_AT}`,
    `- 점검 대상: 브랜드 ${BRANDS.length}종 · 오퍼 ${OFFERS.length}종 · 현역 카드 ${ADVISORY_CARDS.length}종`,
    '',
    `## 오류 (${errors.length}건)`,
    ...(errors.length > 0 ? errors.map((e) => `- ❌ ${e}`) : ['- 없음']),
    '',
    `## 주의/만료 임박 (${warnings.length}건)`,
    ...(warnings.length > 0 ? warnings.map((w) => `- ⚠️ ${w}`) : ['- 없음']),
  ];

  if (onlineResults.length > 0) {
    lines.push('', '## URL 상태 · 텍스트 해시', '| URL | HTTP | SHA-256(12) |', '|---|---|---|');
    for (const r of onlineResults) {
      lines.push(`| ${r.url} | ${r.status} | \`${r.hash}\` |`);
    }
  }

  console.log(lines.join('\n'));
  if (errors.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
