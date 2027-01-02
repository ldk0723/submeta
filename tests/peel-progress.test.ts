import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { computePeelView, getLayerShare } from '../src/components/peelProgress';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { optimizeBundle } from '../src/engine/optimizer';
import {
  buildRedPenDiagnosis,
  computeLockedSavingsView,
  type SwapBaselineSnapshot,
} from '../src/engine/redPenDiagnosis';
import { findSwapSuggestions } from '../src/engine/swap';
import type { SnapshotData, UserConstraints } from '../src/engine/types';

const snapshot = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'data/snapshot.json'), 'utf8'),
) as SnapshotData;

const constraints: UserConstraints = {
  carrier: 'MVNO',
  allowAds: true,
  allowContract: false,
  allowAnnual: false,
  isStudent: false,
  ownedMemberships: [],
  referenceDate: '2026-12-30',
  fxRate: 1450,
  uplusVip: false,
};

const DEFAULT_COMBO = ['chatgpt', 'netflix', 'spotify', 'millie'];

function view(
  brandIds: string[],
  pct: number,
  options: {
    allowAds?: boolean;
    ios?: string[];
    amounts?: Record<string, number>;
    baseline?: SwapBaselineSnapshot;
  } = {},
) {
  const c = { ...constraints, allowAds: options.allowAds ?? true };
  const result = optimizeBundle(brandIds, c, DEFAULT_CATALOG, snapshot);
  const diagnosis = buildRedPenDiagnosis({
    result,
    swaps: findSwapSuggestions(brandIds, c, snapshot, DEFAULT_CATALOG),
    detectedIosBrandIds: options.ios ?? [],
    pastedAmountsByBrand: options.amounts,
    snapshot,
    catalog: DEFAULT_CATALOG,
    fxRate: 1450,
  });
  const savings = computeLockedSavingsView(diagnosis, result, options.baseline ?? null);
  return { peel: computePeelView(diagnosis.lineItems, savings, pct), diagnosis, result };
}

describe('감자 깎기 진행률과 금액', () => {
  it('0%는 69,200원, 100%는 54,600원', () => {
    expect(view(DEFAULT_COMBO, 0).peel.nowKrw).toBe(69200);
    expect(view(DEFAULT_COMBO, 0).peel.savedKrw).toBe(0);
    expect(view(DEFAULT_COMBO, 100).peel.nowKrw).toBe(54600);
    expect(view(DEFAULT_COMBO, 100).peel.goalCutPct).toBe(21);
  });

  it('껍질은 순서대로 벗겨지고 금액은 줄기만 한다', () => {
    expect(getLayerShare(50, 0, 2)).toBe(1);
    expect(getLayerShare(50, 1, 2)).toBe(0);
    expect(view(DEFAULT_COMBO, 50).peel.savedKrw).toBe(8600);
    let previous = Number.POSITIVE_INFINITY;
    for (let pct = 0; pct <= 100; pct += 1) {
      const { nowKrw } = view(DEFAULT_COMBO, pct).peel;
      expect(nowKrw).toBeLessThanOrEqual(previous);
      previous = nowKrw;
    }
  });

  it('어떤 조합이든 100%는 엔진의 최적 금액과 같다', () => {
    const all = DEFAULT_CATALOG.brands.map((b) => b.id);
    for (let i = 0; i < all.length; i += 1) {
      for (const size of [1, 2, 4, 6]) {
        const combo = Array.from({ length: size }, (_, k) => all[(i + k * 5) % all.length]);
        for (const allowAds of [true, false]) {
          const { peel, diagnosis } = view([...new Set(combo)], 100, { allowAds });
          expect(peel.nowKrw).toBe(diagnosis.optimalTotalKrw);
          expect(peel.layers.reduce((s, l) => s + l.cutKrw, 0)).toBe(peel.savedKrw);
        }
      }
    }
  });

  it('iOS 결제 차액도 껍질에 포함된다', () => {
    const options = {
      ios: ['chatgpt', 'millie'],
      amounts: { chatgpt: 33000, millie: 14900 },
    };
    expect(view(DEFAULT_COMBO, 0, options).peel.nowKrw).toBe(73300);
    expect(view(DEFAULT_COMBO, 100, options).peel.nowKrw).toBe(54600);
    expect(view(DEFAULT_COMBO, 0, options).peel.layers).toHaveLength(4);
  });

  it('대안 교체 뒤에도 처음 내던 금액을 기준으로 깎는다', () => {
    const baseline: SwapBaselineSnapshot = {
      brandIds: DEFAULT_COMBO,
      originalPaidTotalKrw: 69200,
      directTotalKrw: 69200,
      optimalBeforeSwapKrw: 54600,
      swapsApplied: [
        { fromBrandName: 'ChatGPT', toBrandName: 'Google Gemini', extraSavingsKrw: 12100 },
      ],
    };
    const swapped = ['gemini', 'netflix', 'spotify', 'millie'];
    expect(view(swapped, 0, { baseline }).peel.nowKrw).toBe(69200);
    expect(view(swapped, 100, { baseline }).peel.nowKrw).toBe(42500);
  });

  it('깎을 것이 없으면 껍질이 없다', () => {
    const { peel } = view(['ridi-select'], 100);
    expect(peel.layers).toHaveLength(0);
    expect(peel.savedKrw).toBe(0);
    expect(peel.nowKrw).toBe(peel.beforeKrw);
  });
});
