import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { recommendByBudget } from '../src/engine/budgetRecommender';
import { findHiddenBenefits } from '../src/engine/hiddenBenefits';
import { optimizeBundle } from '../src/engine/optimizer';
import { calculateLegalSplit } from '../src/engine/splitCalculator';
import type { SnapshotData, UserConstraints } from '../src/engine/types';

const realSnapshot = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'data/snapshot.json'), 'utf8'),
) as SnapshotData;

const baseConstraints: UserConstraints = {
  carrier: 'MVNO',
  allowAds: true,
  allowContract: false,
  allowAnnual: false,
  isStudent: false,
  ownedMemberships: [],
  referenceDate: '2026-12-28',
  fxRate: 1450,
  uplusVip: false,
};

describe('budgetRecommender engine', () => {
  it('returns up to 3 combos strictly within budget, max 1 brand per category, excluding membership', () => {
    const t0 = Date.now();
    const res = recommendByBudget({
      budgetKrw: 35000,
      categories: ['ai', 'ott'],
      constraints: { ...baseConstraints, carrier: 'LGU' },
      snapshot: realSnapshot,
      catalog: DEFAULT_CATALOG,
    });
    const elapsed = Date.now() - t0;

    expect(elapsed).toBeLessThan(150);
    expect(res.recommendations.length).toBeGreaterThan(0);
    expect(res.recommendations.length).toBeLessThanOrEqual(3);
    for (const rec of res.recommendations) {
      expect(rec.result.optimalTotalKrw).toBeLessThanOrEqual(35000);
      expect(rec.brandIds.includes('naver-membership')).toBe(false);
      expect(rec.brandIds.includes('coupang-wow')).toBe(false);
      const cats = rec.brandIds.map(
        (id) => DEFAULT_CATALOG.brands.find((b) => b.id === id)?.uiCategory,
      );
      expect(new Set(cats).size).toBe(cats.length);
    }
  });

  it('returns empty recommendations with cheapestFallback and shortfall when budget is too low', () => {
    const res = recommendByBudget({
      budgetKrw: 1000,
      categories: ['ai'],
      constraints: { ...baseConstraints, allowAds: false },
      snapshot: realSnapshot,
      catalog: DEFAULT_CATALOG,
    });
    expect(res.recommendations).toHaveLength(0);
    expect(res.cheapestFallback).not.toBeNull();
    expect(res.cheapestFallback!.shortfallKrw).toBeGreaterThan(0);
  });
});

describe('hiddenBenefits engine', () => {
  it('strictly filters unselected eligible opportunities under current constraints and separates non-numeric guides', () => {
    const mvnoRes = findHiddenBenefits({
      selectedBrandIds: ['chatgpt'],
      constraints: {
        ...baseConstraints,
        carrier: 'MVNO',
        ownedMemberships: ['naver-membership'],
        isStudent: true,
      },
      ownedCardIds: ['hana-moving-online'],
      catalog: DEFAULT_CATALOG,
    });

    // Owned Naver membership unlocks Netflix/Spotify perks; student unlocks student perks
    expect(mvnoRes.opportunities.some((o) => o.brandId === 'netflix')).toBe(true);
    expect(mvnoRes.opportunities.some((o) => o.brandId === 'chatgpt')).toBe(false);
    // MVNO must not surface SKT/KT/LGU carrier-only deals
    expect(
      mvnoRes.opportunities.every(
        (o) => !o.offer.carriers || o.offer.carriers.includes('MVNO'),
      ),
    ).toBe(true);
    // Sorted descending by monthlySavingsKrw
    for (let i = 1; i < mvnoRes.opportunities.length; i++) {
      expect(mvnoRes.opportunities[i - 1].monthlySavingsKrw).toBeGreaterThanOrEqual(
        mvnoRes.opportunities[i].monthlySavingsKrw,
      );
    }
    // Non-numeric guides separated
    expect(Array.isArray(mvnoRes.cardGuides)).toBe(true);
    expect(mvnoRes.cardGuides.some((c) => c.id === 'hana-moving-online')).toBe(true);
    expect(mvnoRes.mvnoGuides.length).toBeGreaterThan(0);
  });
});

describe('splitCalculator engine', () => {
  it('caps official concurrent seat divisor at 2, keeps single_only unsplit, and includes citation warning', () => {
    const res = calculateLegalSplit({
      brandIds: ['netflix', 'chatgpt'],
      memberCount: 4,
      constraints: { ...baseConstraints, allowAds: false },
      snapshot: realSnapshot,
      catalog: DEFAULT_CATALOG,
    });

    const netflix = res.items.find((i) => i.brandId === 'netflix');
    const chatgpt = res.items.find((i) => i.brandId === 'chatgpt');
    expect(netflix).toBeDefined();
    expect(chatgpt).toBeDefined();

    expect(netflix!.policy).toBe('official_concurrent');
    expect(netflix!.maxOfficialSeats).toBe(2);
    expect(netflix!.exceedsSeatLimit).toBe(true);
    expect(netflix!.perPersonKrw).toBe(Math.ceil(netflix!.monthlyKrw / 2));

    expect(chatgpt!.policy).toBe('single_only');
    expect(chatgpt!.perPersonKrw).toBe(chatgpt!.monthlyKrw);

    expect(res.unofficialWarning.count).toBe(
      realSnapshot.globalAudit.unofficialCitationCount,
    );
    expect(res.copyText).toContain('넷플릭스');
    expect(res.copyText).toContain('혼자 쓰는 구독');
  });

  it('묶음 상품을 두 번 세지 않고 영수증 합계와 같은 금액을 나눈다', () => {
    const combos = [
      ['netflix', 'youtube-premium', 'naver-membership', 'chatgpt'],
      ['tving', 'wavve', 'coupang-wow', 'coupang-play'],
      ['netflix', 'youtube-premium', 'youtube-music', 'disney-plus'],
    ];
    for (const brandIds of combos) {
      const receipt = optimizeBundle(brandIds, baseConstraints, DEFAULT_CATALOG);
      const split = calculateLegalSplit({
        brandIds,
        memberCount: 2,
        constraints: baseConstraints,
        snapshot: realSnapshot,
        catalog: DEFAULT_CATALOG,
      });
      expect(split.totalMonthlyKrw).toBe(receipt.optimalTotalKrw);
    }
  });
});
