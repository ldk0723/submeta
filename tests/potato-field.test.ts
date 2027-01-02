import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { describeRankMove, getSproutTrend } from '../src/components/Sprout';
import { SubscriptionPicker } from '../src/components/SubscriptionPicker';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { getDefaultBrandIds } from '../src/engine/presets';
import type { FlexibilityScore, SnapshotData } from '../src/engine/types';

const snapshot = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'data/snapshot.json'), 'utf8'),
) as SnapshotData;

const flexMap = new Map(
  DEFAULT_CATALOG.brands.map((brand) => {
    const entry = snapshot.categories[brand.genrankCategoryKey].rankings.find(
      (r) => r.slug === brand.genrankSlug,
    );
    return [
      brand.id,
      {
        rank: entry?.rank ?? null,
        previousRank: entry?.previous_rank ?? null,
        directPriceKrw: brand.directPriceKrw,
      } as FlexibilityScore,
    ];
  }),
);

function render(selectedBrandIds: string[], totalKrw: number) {
  return renderToStaticMarkup(
    React.createElement(SubscriptionPicker, {
      selectedBrandIds,
      onToggleBrand: () => {},
      flexMap,
      totalKrw,
      weekStart: snapshot.weekStart,
      methodologyVersion: snapshot.methodologyVersion,
      onApplyPreset: () => {},
    }),
  );
}

describe('감자밭', () => {
  it('싹은 지난주와 이번 주 순위만 비교해서 정한다', () => {
    expect(getSproutTrend(1, 2)).toBe('up');
    expect(getSproutTrend(3, 1)).toBe('down');
    expect(getSproutTrend(2, 2)).toBe('flat');
    expect(getSproutTrend(2, null)).toBe('flat');
    expect(getSproutTrend(null, 2)).toBe('flat');
    expect(describeRankMove(1, 2)).toBe('2위에서 1위');
    expect(describeRankMove(1, 1)).toBe('1위 그대로');
    expect(describeRankMove(4, null)).toBe('이번 주 4위');
    expect(describeRankMove(null, null)).toBe('이번 주 순위 없음');
  });

  it('접혀 있어도 모든 구독과 GenRank 링크가 첫 HTML에 있고, 아홉 개만 보인다', () => {
    const html = render(getDefaultBrandIds(snapshot, DEFAULT_CATALOG), 65200);
    const items = html.match(/<li class="[^"]*">/g) ?? [];
    expect(items).toHaveLength(DEFAULT_CATALOG.brands.length);
    expect(items.filter((item) => !item.includes('hidden'))).toHaveLength(9);
    for (const brand of DEFAULT_CATALOG.brands) {
      expect(html).toContain(`aria-label="${brand.name} GenRank 원문"`);
    }
    expect(html).toContain('23개 모두 보기');
    expect(html).toContain('2위에서 1위');
    expect(html).toContain('65,200');
    expect(html).toContain('깎으러 가기');
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(4);
  });

  it('앞줄에 없는 구독을 골랐으면 접혀 있어도 보인다', () => {
    const html = render(['wavve'], 10900);
    const items = html.match(/<li class="[^"]*">/g) ?? [];
    expect(items.filter((item) => !item.includes('hidden'))).toHaveLength(10);
  });

  it('캐기 버튼 안에 링크를 넣지 않는다', () => {
    const html = render(['chatgpt'], 31900);
    for (const button of html.match(/<button[\s\S]*?<\/button>/g) ?? []) {
      expect(button).not.toContain('<a ');
    }
  });

  it('하나도 고르지 않으면 깎으러 가기 대신 안내가 나온다', () => {
    const html = render([], 0);
    expect(html).toContain('쓰는 구독을 하나 이상 뽑아 주세요');
    expect(html).not.toContain('깎으러 가기');
  });
});
