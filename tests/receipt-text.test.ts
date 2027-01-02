import { describe, expect, it } from 'vitest';
import { buildShareText, describeLine } from '../src/components/receiptText';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { optimizeBundle } from '../src/engine/optimizer';
import type { RedPenLineItem } from '../src/engine/redPenDiagnosis';
import type { UserConstraints } from '../src/engine/types';

const constraints: UserConstraints = {
  carrier: 'MVNO',
  allowAds: true,
  allowContract: false,
  allowAnnual: false,
  isStudent: false,
  ownedMemberships: [],
  fxRate: 1450,
  referenceDate: '2027-01-02',
};
const result = optimizeBundle(['chatgpt', 'netflix', 'spotify'], constraints, DEFAULT_CATALOG);
const line = (brandId: string, deltaKrw: number, lowerTierLabel: string | null = null) =>
  ({ brandId, deltaKrw, lowerTierLabel }) as RedPenLineItem;

describe('영수증 문구', () => {
  it('할인 이유와 광고형 여부를 구독별로 알려준다', () => {
    expect(describeLine(line('netflix', 8600, '광고형'), result)).toEqual({
      reason: '네이버 멤버십 넷플릭스 광고형(월간)',
      tags: ['광고형'],
    });
    expect(describeLine(line('chatgpt', 0), result)).toEqual({
      reason: '이미 공식 최저가',
      tags: [],
    });
  });

  it('이미 최저가인 웹 결제는 해지하거나 다시 가입하라고 하지 않는다', () => {
    const chatgptSteps = result.steps.filter((step) => step.label.includes('ChatGPT'));
    expect(chatgptSteps.map((step) => step.kind)).toEqual(['check']);
    expect(result.steps.some((step) => step.kind === 'cancel')).toBe(true);
    expect(result.steps.map((step) => step.order)).toEqual(result.steps.map((_, i) => i + 1));
  });

  it('공유 문구에 금액, 광고형 여부, 출처를 넣는다', () => {
    const text = buildShareText({
      beforeKrw: 69200,
      afterKrw: 54600,
      lowerTiers: '넷플릭스 광고형',
      url: 'https://example.com/?b=chatgpt',
    });
    expect(text).toContain('월 69,200원이 54,600원 됐어요');
    expect(text).toContain('175,200원');
    expect(text).toContain('(넷플릭스 광고형 요금 기준)');
    expect(text).toContain('https://example.com/?b=chatgpt');
    expect(text).toContain('출처: GenRank.com');
    expect(
      buildShareText({ beforeKrw: 31900, afterKrw: 31900, lowerTiers: '', url: '' }),
    ).toContain('이미 알감자');
  });
});
