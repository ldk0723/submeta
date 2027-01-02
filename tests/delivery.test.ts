import { describe, expect, it } from 'vitest';
import snapshotJson from '../data/snapshot.json';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { optimizeBundle } from '../src/engine/optimizer';
import { resolvePresets } from '../src/engine/presets';
import { parseBillingStatement } from '../src/engine/statementParser';
import type { SnapshotData, UserConstraints } from '../src/engine/types';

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
const total = (ids: string[], patch: Partial<UserConstraints> = {}) =>
  optimizeBundle(ids, { ...base, ...patch }, DEFAULT_CATALOG).optimalTotalKrw;

describe('배달 멤버십', () => {
  it('요기패스X는 네이버 멤버십을 고르거나 이미 쓰고 있을 때만 0원이다', () => {
    expect(total(['yogipass-x'])).toBe(2900);
    expect(total(['yogipass-x', 'naver-membership'])).toBe(4900);
    expect(total(['yogipass-x', 'naver-membership', 'netflix'])).toBe(4900);
    expect(total(['yogipass-x'], { ownedMemberships: ['naver-membership'] })).toBe(0);
  });

  it('배민클럽 결합은 배민클럽 요금까지 포함해 계산한다', () => {
    expect(total(['baemin-club'])).toBe(3990);
    expect(total(['baemin-club', 'tving'])).toBe(7490);
    expect(total(['baemin-club', 'tving'], { allowAds: false })).toBe(3990 + 12500);
    expect(total(['baemin-club', 'youtube-premium'])).toBe(13990);
  });

  it('배달 조합은 GenRank 배달앱 질문에서 나온다', () => {
    const delivery = resolvePresets(
      snapshotJson as unknown as SnapshotData,
      DEFAULT_CATALOG,
    ).find((p) => p.id === 'delivery');
    expect(delivery?.brandIds).toEqual(['coupang-wow', 'baemin-club', 'tving']);
    expect(delivery?.evidence.map((e) => e.mentionedAs)).toEqual([
      '쿠팡이츠',
      '배달의민족',
      undefined,
    ]);
  });

  it('결제 문자에서 배달 멤버십은 읽고, 음식 주문은 구독으로 읽지 않는다', () => {
    expect(parseBillingStatement('배민클럽 3,990원').brandIds).toEqual(['baemin-club']);
    expect(parseBillingStatement('요기패스X 2,900원').brandIds).toEqual(['yogipass-x']);
    expect(parseBillingStatement('배달의민족 24,500원').brandIds).toEqual([]);
  });
});
