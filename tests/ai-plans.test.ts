import { describe, expect, it } from 'vitest';
import snapshotJson from '../data/snapshot.json';
import { applyAiPlans } from '../src/engine/aiPlans';
import { recommendByBudget } from '../src/engine/budgetRecommender';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { optimizeBundle } from '../src/engine/optimizer';
import { parseShareQuery, serializeShareQuery } from '../src/engine/shareState';
import { parseBillingStatement } from '../src/engine/statementParser';
import { findSwapSuggestions } from '../src/engine/swap';
import type { SnapshotData, UserConstraints } from '../src/engine/types';

const snapshot = snapshotJson as unknown as SnapshotData;
const base: UserConstraints = {
  carrier: 'MVNO',
  allowAds: true,
  allowContract: false,
  allowAnnual: false,
  isStudent: true,
  ownedMemberships: [],
  uplusVip: false,
  fxRate: 1450,
  referenceDate: '2027-01-02',
};

describe('상위 AI 요금제', () => {
  it('기본 요금제 할인을 상위 요금제에 적용하지 않는다', () => {
    expect(optimizeBundle(['gemini'], base).optimalTotalKrw).toBe(7300);
    const high = optimizeBundle(['gemini', 'youtube-premium'], {
      ...base,
      aiPlans: { gemini: 'high' },
    });
    expect(high.directTotalKrw).toBe(119000 + 14900);
    expect(high.chosenOffers.map((o) => o.offer.id)).toContain('plan-gemini-high');
    expect(high.optimalTotalKrw).toBeGreaterThan(119000);
  });

  it('달러 요금제는 환율과 부가세를 반영한다', () => {
    const at = (fxRate: number) =>
      optimizeBundle(['claude'], { ...base, fxRate, aiPlans: { claude: 'high' } }).optimalTotalKrw;
    expect(at(1450)).toBe(159500);
    expect(at(1330)).toBe(146300);
  });

  it('대안은 같은 급의 상위 요금제끼리만 비교한다', () => {
    const swaps = findSwapSuggestions(
      ['chatgpt'],
      { ...base, aiPlans: { chatgpt: 'high' } },
      snapshot,
    );
    const toGemini = swaps.find((s) => s.toBrandId === 'gemini');
    expect(toGemini?.extraSavingsKrw).toBe(40000);
    expect(toGemini?.nextAiPlans).toEqual({ gemini: 'high' });
    expect(swaps.some((s) => s.toBrandId === 'perplexity')).toBe(false);
  });

  it('예산 20만원까지 추천하고, 한도만 올려서는 1순위가 비싸지지 않는다', () => {
    const top = (budgetKrw: number, aiLevel?: 'high') =>
      recommendByBudget({
        budgetKrw,
        categories: ['ai', 'ott'],
        constraints: { ...base, isStudent: false },
        snapshot,
        aiLevel,
      }).recommendations;
    expect(top(200000)[0].result.optimalTotalKrw).toBe(top(50000)[0].result.optimalTotalKrw);
    expect(top(200000, 'high')[0].result.optimalTotalKrw).toBe(
      top(150000, 'high')[0].result.optimalTotalKrw,
    );
    expect(top(100000, 'high')).toEqual([]);
    for (const rec of top(200000, 'high')) {
      expect(rec.result.optimalTotalKrw).toBeLessThanOrEqual(200000);
      expect(rec.result.optimalTotalKrw).toBeGreaterThanOrEqual(119000);
      expect(rec.brandIds).not.toContain('perplexity');
    }
  });

  it('결제 문자에서 상위 요금제를 읽고, 1년 결제와 구분한다', () => {
    const plansOf = (text: string) => parseBillingStatement(text, DEFAULT_CATALOG, 1450).aiPlans;
    expect(plansOf('ChatGPT 159,000원')).toEqual({ chatgpt: 'high' });
    expect(plansOf('ChatGPT Pro 299,000원')).toEqual({ chatgpt: 'top' });
    expect(plansOf('Google AI Ultra 119,000원')).toEqual({ gemini: 'high' });
    expect(plansOf('Google AI Ultra 300,000원')).toEqual({ gemini: 'top' });
    expect(plansOf('Claude Max 159,500원')).toEqual({ claude: 'high' });
    expect(plansOf('ChatGPT Plus 31,900원 / Claude Pro 31,900원')).toBeUndefined();
    const annual = parseBillingStatement('Google AI Pro 290,000원', DEFAULT_CATALOG, 1450);
    expect(annual.aiPlans).toBeUndefined();
    expect(annual.items[0].amountNote).toBe('not-monthly');
    const high = parseBillingStatement('ChatGPT 159,000원', DEFAULT_CATALOG, 1450);
    expect(high.items[0]).toMatchObject({ detectedAmountKrw: 159000, isIosInApp: false });
  });

  it('공유 주소로 요금제를 주고받고, 모르는 값은 버린다', () => {
    const query = serializeShareQuery({
      ...base,
      uplusVip: false,
      brandIds: ['chatgpt', 'netflix'],
      aiPlans: { chatgpt: 'high', gemini: 'top' },
    });
    expect(parseShareQuery(query)?.aiPlans).toEqual({ chatgpt: 'high' });
    expect(parseShareQuery('?b=netflix&plan=netflix.high,chatgpt.mega,__proto__.top')?.aiPlans).toBeUndefined();
    expect(applyAiPlans(DEFAULT_CATALOG, undefined)).toBe(DEFAULT_CATALOG);
  });
});
