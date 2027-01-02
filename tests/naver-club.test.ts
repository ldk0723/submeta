import { describe, expect, it } from 'vitest';
import { describeLine } from '../src/components/receiptText';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { optimizeBundle } from '../src/engine/optimizer';
import type { RedPenLineItem } from '../src/engine/redPenDiagnosis';
import { parseShareQuery, serializeShareQuery } from '../src/engine/shareState';
import type { UserConstraints } from '../src/engine/types';

const base: UserConstraints = {
  carrier: 'MVNO',
  allowAds: true,
  allowContract: false,
  allowAnnual: false,
  isStudent: false,
  ownedMemberships: [],
  uplusVip: false,
  fxRate: 1450,
  referenceDate: '2027-01-02',
};
const BASIC = ['netflix', 'youtube-premium', 'naver-membership', 'chatgpt'];
const total = (ids: string[], patch: Partial<UserConstraints> = {}) =>
  optimizeBundle(ids, { ...base, ...patch }, DEFAULT_CATALOG).optimalTotalKrw;

describe('네이버 스무살클럽 1년 무료', () => {
  it('켰을 때만 멤버십 기본료 4,900원이 빠진다', () => {
    expect(total(BASIC)).toBe(50700);
    expect(total(BASIC, { naverClub: true })).toBe(45800);
    expect(total(['naver-membership'], { naverClub: true })).toBe(0);
  });

  it('광고 없이 보면 넷플릭스 업그레이드 6,500원은 그대로 낸다', () => {
    const ids = ['netflix', 'naver-membership'];
    expect(total(ids, { allowAds: false })).toBe(11400);
    expect(total(ids, { allowAds: false, naverClub: true })).toBe(6500);
  });

  it('무료 콘텐츠는 하나만 고르고, 둘째는 추가구독 5,900원을 낸다', () => {
    const ids = ['netflix', 'spotify', 'naver-membership'];
    expect(total(ids, { naverClub: true })).toBe(5900);
  });

  it('1년 뒤 추가 금액은 영수증에 한 번만 적는다', () => {
    const count = (ids: string[]) => {
      const result = optimizeBundle(ids, { ...base, naverClub: true }, DEFAULT_CATALOG);
      return ids.filter((brandId) =>
        describeLine({ brandId, deltaKrw: 1 } as RedPenLineItem, result).tags.includes(
          '1년 뒤 월 4,900원 추가',
        ),
      );
    };
    expect(count(BASIC)).toEqual(['naver-membership']);
    expect(count(['spotify'])).toEqual(['spotify']);
  });

  it('발급 기한이 지나면 계산에서 빠지고, 공유 주소에는 켠 상태가 남는다', () => {
    expect(total(BASIC, { naverClub: true, referenceDate: '2027-03-01' })).toBe(
      total(BASIC, { referenceDate: '2027-03-01' }),
    );
    const state = { ...base, uplusVip: false, brandIds: BASIC };
    expect(serializeShareQuery(state)).not.toContain('nvc');
    const query = serializeShareQuery({ ...state, naverClub: true });
    expect(parseShareQuery(query)?.naverClub).toBe(true);
  });
});
