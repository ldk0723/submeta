import crypto from 'node:crypto';

/**
 * HTML에서 script/style/태그를 제거하고 평문으로 정규화한다.
 */
export function stripHtmlToText(html) {
  return String(html ?? '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * HTML에서 원화(13,500원, ₩14,900) 및 달러($20, $9.99) 가격 표기 토큰을 추출해 정렬·중복제거한다.
 */
export function extractPriceTokens(html) {
  const plain = stripHtmlToText(html);
  const re =
    /(?:₩\s?\d{1,3}(?:,\d{3})+|\d{1,3}(?:,\d{3})+\s?원|\$\s?\d{1,4}(?:\.\d{1,2})?)/g;
  const set = new Set();
  for (const match of plain.matchAll(re)) {
    set.add(match[0].replace(/\s+/g, ''));
  }
  return Array.from(set).sort();
}

export function computeTextHash(plainText) {
  return crypto
    .createHash('sha256')
    .update(String(plainText ?? ''))
    .digest('hex')
    .slice(0, 12);
}

/**
 * 이전 URL 베이스라인({ hash, priceTokens })과 신규 수집 결과를 비교한다.
 */
export function diffUrlSnapshot(prevEntry, nextEntry) {
  if (!prevEntry) {
    return { status: 'new', addedPrices: [], removedPrices: [] };
  }

  const prevPrices = new Set(Array.isArray(prevEntry.priceTokens) ? prevEntry.priceTokens : []);
  const nextPrices = new Set(Array.isArray(nextEntry.priceTokens) ? nextEntry.priceTokens : []);

  const addedPrices = Array.from(nextPrices)
    .filter((p) => !prevPrices.has(p))
    .sort();
  const removedPrices = Array.from(prevPrices)
    .filter((p) => !nextPrices.has(p))
    .sort();

  if (addedPrices.length > 0 || removedPrices.length > 0) {
    return { status: 'priceChanged', addedPrices, removedPrices };
  }

  if (prevEntry.hash && nextEntry.hash && prevEntry.hash !== nextEntry.hash) {
    return { status: 'hashChanged', addedPrices: [], removedPrices: [] };
  }

  return { status: 'unchanged', addedPrices: [], removedPrices: [] };
}

export function buildWatchdogMarkdown({
  today,
  offlineOnly,
  catalogCheckedAt,
  counts,
  errors,
  warnings,
  priceChanges,
  hashChanges,
  onlineResults,
}) {
  const lines = [
    '# 구독메타 카탈로그 최신성 점검 리포트',
    '',
    `- 실행일: ${today}`,
    `- 모드: ${offlineOnly ? '오프라인 무결성 감사' : '온라인 URL·해시·가격토큰 비교 점검'}`,
    `- 원장 기준일: ${catalogCheckedAt}`,
    `- 점검 대상: 브랜드 ${counts.brands}종 · 오퍼 ${counts.offers}종 · 현역 카드 ${counts.advisoryCards}종`,
    '',
    `## 오류 (${errors.length}건)`,
    ...(errors.length > 0 ? errors.map((e) => `- ❌ ${e}`) : ['- 없음']),
    '',
    `## 가격 표기 변동 감지 (${priceChanges.length}건)`,
    ...(priceChanges.length > 0
      ? priceChanges.map((c) => {
          const added = c.addedPrices.length > 0 ? `추가: ${c.addedPrices.join(', ')}` : '';
          const removed = c.removedPrices.length > 0 ? `제거: ${c.removedPrices.join(', ')}` : '';
          return `- 🚨 ${c.url} (${[added, removed].filter(Boolean).join(' / ')})`;
        })
      : ['- 없음']),
    '',
    `## 본문 해시 변동 (${hashChanges.length}건)`,
    ...(hashChanges.length > 0
      ? hashChanges.map((u) => `- ⚠️ 본문 변경됨: ${u}`)
      : ['- 없음']),
    '',
    `## 주의/만료 임박 (${warnings.length}건)`,
    ...(warnings.length > 0 ? warnings.map((w) => `- ⚠️ ${w}`) : ['- 없음']),
  ];

  if (onlineResults.length > 0) {
    lines.push(
      '',
      '## URL 상태 · 텍스트 해시 · 가격 토큰 수',
      '| URL | HTTP | SHA-256(12) | 가격 토큰 | 상태 |',
      '|---|---|---|---:|---|',
    );
    for (const r of onlineResults) {
      lines.push(
        `| ${r.url} | ${r.status} | \`${r.hash}\` | ${r.priceCount} | ${r.diffStatus} |`,
      );
    }
  }

  return lines.join('\n');
}
