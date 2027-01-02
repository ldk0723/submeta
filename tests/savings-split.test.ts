import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { findHiddenBenefits } from '../src/engine/hiddenBenefits';
import { parseBillingStatement } from '../src/engine/statementParser';
import { optimizeBundle } from '../src/engine/optimizer';
import { buildRedPenDiagnosis, computeLockedSavingsView } from '../src/engine/redPenDiagnosis';
import { getSavingsRows, splitSavings } from '../src/engine/savingsSplit';
import { findSwapSuggestions } from '../src/engine/swap';
import type { SnapshotData, UserConstraints } from '../src/engine/types';
import { BrandDetailPage } from '../src/pages/BrandDetailPage';
import { buildPageMeta } from '../server/seo';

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
  fxRate: 1450,
  referenceDate: '2026-12-30',
};

const DEFAULT_IDS = ['netflix', 'youtube-premium', 'naver-membership', 'chatgpt'];

function diagnose(
  brandIds: string[],
  overrides: Partial<UserConstraints> = {},
  detectedIosBrandIds: string[] = [],
) {
  const rules = { ...constraints, ...overrides };
  const result = optimizeBundle(brandIds, rules, DEFAULT_CATALOG, snapshot);
  const swaps = findSwapSuggestions(brandIds, rules, snapshot, DEFAULT_CATALOG);
  const diagnosis = buildRedPenDiagnosis({
    result,
    swaps,
    detectedIosBrandIds,
    snapshot,
    catalog: DEFAULT_CATALOG,
    fxRate: 1450,
  });
  return { result, diagnosis };
}

describe('절약액 나누기', () => {
  it('광고형 등 낮은 요금제 상품에는 어떤 구독이 낮아지는지 적혀 있다', () => {
    for (const offer of DEFAULT_CATALOG.offers.filter((item) => item.hasAds)) {
      expect(offer.lowerTierBrandIds?.length, offer.id).toBeGreaterThan(0);
    }
  });

  it('기본 조합 14,500원은 같은 요금제 8,000원과 요금제를 낮춘 6,500원이다', () => {
    const { result, diagnosis } = diagnose(DEFAULT_IDS);
    const view = computeLockedSavingsView(diagnosis, result, null);
    expect(view.totalSavingsVsAnchorKrw).toBe(14500);
    expect(splitSavings(diagnosis, view)).toEqual({
      sameTierKrw: 8000,
      lowerTierKrw: 6500,
      appStoreKrw: 0,
      swapKrw: 0,
    });
  });

  it('광고 있는 요금제를 빼면 요금제를 낮춘 몫이 없다', () => {
    const { result, diagnosis } = diagnose(DEFAULT_IDS, { allowAds: false });
    const split = splitSavings(diagnosis, computeLockedSavingsView(diagnosis, result, null));
    expect(split.lowerTierKrw).toBe(0);
    expect(split.sameTierKrw).toBe(8000);
  });

  it('나눈 줄을 더하면 언제나 크게 보이는 절약액이 된다', () => {
    const combos = [
      DEFAULT_IDS,
      ['chatgpt', 'netflix', 'spotify', 'millie'],
      ['netflix', 'tving', 'wavve', 'disney-plus'],
      ['claude', 'melon', 'coupang-wow', 'coupang-play'],
      ['chatgpt'],
    ];
    for (const brandIds of combos) {
      for (const iosIds of [[], ['chatgpt', 'youtube-premium', 'millie']]) {
        const before = diagnose(brandIds, {}, iosIds);
        const swapped = brandIds.map((id) => (id === 'chatgpt' ? 'gemini' : id));
        const after = diagnose(swapped, {}, iosIds);
        const baseline = {
          brandIds,
          originalPaidTotalKrw: before.diagnosis.originalPaidTotalKrw,
          directTotalKrw: before.result.directTotalKrw,
          optimalBeforeSwapKrw: before.result.optimalTotalKrw,
          swapsApplied: [
            { fromBrandName: 'ChatGPT', toBrandName: 'Google Gemini', extraSavingsKrw: 0 },
          ],
        };
        for (const [{ result, diagnosis }, base] of [
          [before, null],
          [after, baseline],
        ] as const) {
          const view = computeLockedSavingsView(diagnosis, result, base);
          const rows = getSavingsRows(splitSavings(diagnosis, view));
          expect(rows.reduce((sum, row) => sum + row.cutKrw, 0)).toBe(
            view.totalSavingsVsAnchorKrw,
          );
        }
      }
    }
  });

  it('숨은 혜택도 요금제가 낮아지면 그렇다고 알려준다', () => {
    const { opportunities } = findHiddenBenefits({
      selectedBrandIds: DEFAULT_IDS,
      constraints,
      ownedCardIds: [],
      catalog: DEFAULT_CATALOG,
    });
    const wavve = opportunities.find((item) => item.brandId === 'wavve');
    expect(wavve?.lowerTierLabel).toBe('광고형');
    const gemini = opportunities.find((item) => item.brandId === 'gemini');
    expect(gemini?.lowerTierLabel).toBeNull();
  });

  it('마감일이 지난 상품은 상세 화면과 상품 개수에서 뺀다', () => {
    const renderWavve = (referenceDate: string) =>
      renderToString(
        createElement(BrandDetailPage, {
          brandId: 'wavve',
          snapshot,
          catalog: DEFAULT_CATALOG,
          constraints: { ...constraints, referenceDate },
          fxRate: 1450,
          flexibilityScore: undefined,
          onAddBrandAndGoHome: () => {},
          onNavigate: () => {},
        }),
      );
    expect(renderWavve('2026-12-31')).toContain('Wavve 연말 특가 연간권');
    expect(renderWavve('2027-01-01')).not.toContain('Wavve 연말 특가 연간권');

    const describeBrands = (referenceDate: string) =>
      buildPageMeta({
        route: { kind: 'brands' },
        snapshot,
        catalog: DEFAULT_CATALOG,
        fxRate: 1450,
        referenceDate,
        origin: 'https://example.com',
      }).description;
    const total = DEFAULT_CATALOG.offers.length;
    expect(describeBrands('2026-12-31')).toContain(`할인 상품 ${total}개`);
    expect(describeBrands('2027-01-01')).toContain(`할인 상품 ${total - 1}개`);
  });

  it('스포츠패스를 골라도 쿠팡 와우 요금과 보유 할인은 그대로다', () => {
    const total = (ownedMemberships: string[]) =>
      optimizeBundle(
        ['coupang-play', 'coupang-wow'],
        { ...constraints, ownedMemberships, aiPlans: { 'coupang-play': 'high' } },
        DEFAULT_CATALOG,
        snapshot,
      ).optimalTotalKrw;
    expect(total([])).toBe(7890 + 12400);
    expect(total(['coupang-wow'])).toBe(12400);
    // 인상 전에 가입한 사람은 결제 문자의 9,900원을 예전 가격으로 알아본다.
    const parsed = parseBillingStatement('쿠팡플레이 스포츠패스 9,900원', DEFAULT_CATALOG);
    expect(parsed.aiPlans).toEqual({ 'coupang-play': 'past' });
  });
});
