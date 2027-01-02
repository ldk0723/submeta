import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { optimizeBundle } from '../src/engine/optimizer';
import { generateReceiptSvg } from '../src/engine/receipt';
import {
  describeMissedRoutes,
  findRoutesInText,
  getCountedSlugs,
  getOfferRoute,
  getRouteMentionEvidence,
  summarizeRouteMentions,
  type RouteMentionEvidence,
} from '../src/engine/routeMentions';
import type { RedPenLineItem } from '../src/engine/redPenDiagnosis';
import type { SnapshotData, UserConstraints } from '../src/engine/types';

const snapshot = JSON.parse(readFileSync('data/snapshot.json', 'utf8')) as SnapshotData;
const constraints: UserConstraints = {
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
const line = (brandId: string, deltaKrw: number) => {
  const brand = DEFAULT_CATALOG.brands.find((b) => b.id === brandId)!;
  return {
    brandId,
    brandName: brand.name,
    genrankSlug: brand.genrankSlug,
    deltaKrw,
  } as RedPenLineItem;
};

describe('할인 경로 언급 집계', () => {
  it('경로 이름만 세고 비슷한 말과 링크 주소는 세지 않는다', () => {
    expect(findRoutesInText('통신사(SKT 우주패스, KT·LGU+ 구독팩)나 네이버 멤버십')).toEqual([
      'naver',
      'udok',
      'tups',
      'kt',
    ]);
    expect(findRoutesInText('이 작품은 유독 인기가 많다')).toEqual([]);
    expect(findRoutesInText('SKT 구독 상품, 초등학생이 볼 만한 작품')).toEqual([]);
    expect(findRoutesInText('[글](https://a.com/번들) 2024년부터 2031년까지 5년간')).toEqual([]);
    expect(findRoutesInText('티빙·웨이브 더블 이용권과 학생 요금제, 웨이브 연간권')).toEqual([
      'bundle',
      'annual',
      'student',
    ]);
  });

  it('구독이 나온 답변만 분모로 세고 빈 답변은 뺀다', () => {
    expect(
      summarizeRouteMentions(
        [
          { response_text: '넷플릭스는 네이버 멤버십으로', entities: [{ slug: '넷플릭스' }] },
          { response_text: '넷플릭스 추천', entities: [{ slug: '넷플릭스' }, { slug: '모름' }] },
          { response_text: ' ', entities: [{ slug: '넷플릭스' }] },
          { response_text: '티빙과 네이버 멤버십', entities: [{ slug: 'tving' }] },
        ],
        getCountedSlugs(DEFAULT_CATALOG),
      ),
    ).toEqual({
      넷플릭스: { answers: 2, routes: { naver: 1 } },
      tving: { answers: 1, routes: { naver: 1 } },
    });
  });

  it('원장의 모든 할인 경로에 셀 이름이 있다', () => {
    const regular = ['공식 웹', '공식 웹(USD)', '공식 무료', '쿠팡 와우', '요기요'];
    for (const offer of DEFAULT_CATALOG.offers) {
      expect(getOfferRoute(offer) === null, offer.id).toBe(regular.includes(offer.hubName));
    }
  });

  it('깎인 구독에만 근거를 붙이고 질문별 합계가 맞는다', () => {
    const ids = ['naver-membership', 'netflix', 'chatgpt'];
    const result = optimizeBundle(ids, constraints, DEFAULT_CATALOG);
    const evidence = getRouteMentionEvidence(
      [line('naver-membership', 100), line('netflix', 7000), line('chatgpt', 0)],
      result,
      snapshot,
    );
    expect(evidence.map((e) => [e.brandId, e.routeLabel])).toEqual([
      ['netflix', '네이버 멤버십'],
    ]);
    const [netflix] = evidence;
    expect(netflix.answers).toBeGreaterThan(0);
    expect(netflix.mentioned).toBeLessThanOrEqual(netflix.answers);
    expect(netflix.questions.reduce((sum, q) => sum + q.answers, 0)).toBe(netflix.answers);
  });

  it('집계가 없는 이전 자료에서는 아무것도 보여주지 않는다', () => {
    const old = structuredClone(snapshot);
    for (const category of Object.values(old.categories)) {
      for (const question of category.questions) delete question.routeMentions;
    }
    const result = optimizeBundle(['naver-membership', 'netflix'], constraints, DEFAULT_CATALOG);
    expect(getRouteMentionEvidence([line('netflix', 7000)], result, old)).toEqual([]);
  });

  it('절반 이상이 빠뜨린 할인만 한 문장으로 적고 이미지에도 넣는다', () => {
    const row = (answers: number, mentioned: number) =>
      ({ answers, mentioned }) as RouteMentionEvidence;
    expect(describeMissedRoutes([])).toBeNull();
    expect(describeMissedRoutes([row(6, 3)])).toBeNull();
    expect(describeMissedRoutes([row(6, 6), row(23, 4)])).toContain('2개 중 1개는');
    const summary = describeMissedRoutes([row(23, 4)])!;
    expect(summary).toBe('이 할인은 AI 답변 절반 이상이 빠뜨렸어요');
    expect(describeMissedRoutes([row(23, 4), row(7, 2)])).toContain('2개 모두');
    const payload = {
      weekStart: '2026-12-27', methodologyVersion: '7.3', catalogCheckedAt: '2026-12-28',
      fxRate: 1450, carrierLabel: '', selectedBrandNames: [], offers: [], aiRank1TotalKrw: 0,
      directTotalKrw: 0, optimalTotalKrw: 0, savingsVsDirectKrw: 0, annualSavingsKrw: 0,
    };
    expect(generateReceiptSvg({ ...payload, missedSummary: summary })).toContain(summary);
    expect(generateReceiptSvg(payload)).not.toContain('직접 센 값');
  });
});
