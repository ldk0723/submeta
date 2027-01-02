import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computeWeeklyReceiptImpact,
  extractCrossDataDiscoveries,
} from '../src/engine/aiTax';
import { calcDynamicKrw, DEFAULT_CATALOG } from '../src/engine/catalog';
import { generateRotationIcs, generateWeeklyCheckIcs } from '../src/engine/ics';
import { optimizeBundle } from '../src/engine/optimizer';
import { generateReceiptSvg } from '../src/engine/receipt';
import {
  buildRedPenDiagnosis,
  computeLockedSavingsView,
  type SwapBaselineSnapshot,
} from '../src/engine/redPenDiagnosis';
import { buildRotationPlan } from '../src/engine/rotation';
import { parseShareQuery, serializeShareQuery } from '../src/engine/shareState';
import {
  parseBillingStatement,
  SAMPLE_STATEMENTS,
} from '../src/engine/statementParser';
import { findSwapSuggestions } from '../src/engine/swap';
import type { SnapshotData, UserConstraints } from '../src/engine/types';

function loadRealSnapshot(): SnapshotData {
  return JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'data/snapshot.json'), 'utf8'),
  ) as SnapshotData;
}

const baseConstraints: UserConstraints = {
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

describe('Task 1: statementParser, shareState ios, redPenDiagnosis, receipt SVG', () => {
  it('parses Korean card statement samples without splitting price commas', () => {
    const sample1 = SAMPLE_STATEMENTS[0];
    const parsed1 = parseBillingStatement(sample1.text, DEFAULT_CATALOG, 1450);
    expect(parsed1.brandIds).toEqual(['chatgpt', 'netflix', 'spotify', 'millie']);
    expect(parsed1.detectedIosBrandIds).toEqual(['chatgpt', 'millie']);
    expect(parsed1.pastedAmountsByBrand.chatgpt).toBe(33000);
    expect(parsed1.pastedAmountsByBrand.netflix).toBe(13500);
    expect(parsed1.pastedAmountsByBrand.spotify).toBe(11900);
    expect(parsed1.pastedAmountsByBrand.millie).toBe(14900);
    expect(parsed1.totalDetectedKrw).toBe(73300);
    expect(parsed1.unrecognizedLines).toEqual([]);

    const commaSeparated = parseBillingStatement(
      '넷플릭스 13,500원, 티빙 13,500원, 알수없는가게 9,900원',
      DEFAULT_CATALOG,
      1450,
    );
    expect(commaSeparated.brandIds).toEqual(['netflix', 'tving']);
    expect(commaSeparated.pastedAmountsByBrand.netflix).toBe(13500);
    expect(commaSeparated.pastedAmountsByBrand.tving).toBe(13500);
    expect(commaSeparated.unrecognizedLines).toEqual(['알수없는가게 9,900원']);
  });

  it('does not falsely flag Apple Music as iOS in-app fee and matches longest aliases first', () => {
    const parsed = parseBillingStatement(
      'Apple Music 8,900원 / 유튜브 뮤직 11,900원 / 쿠팡플레이 7,890원 / OpenAI $20',
      DEFAULT_CATALOG,
      1450,
    );
    expect(parsed.brandIds).toEqual([
      'apple-music',
      'youtube-music',
      'coupang-play',
      'chatgpt',
    ]);
    expect(parsed.detectedIosBrandIds).toEqual([]);
    expect(parsed.pastedAmountsByBrand.chatgpt).toBe(calcDynamicKrw(20, 1450));
  });

  it('roundtrips optional ios share query param and omits key when empty', () => {
    const withIos = serializeShareQuery({
      brandIds: ['chatgpt', 'millie'],
      carrier: 'MVNO',
      allowAds: true,
      allowContract: false,
      allowAnnual: false,
      isStudent: false,
      ownedMemberships: [],
      uplusVip: false,
      iosBrandIds: ['chatgpt', 'millie', 'unknown-id'],
    });
    expect(withIos).toContain('ios=chatgpt%2Cmillie');
    const parsedWithIos = parseShareQuery(withIos);
    expect(parsedWithIos?.iosBrandIds).toEqual(['chatgpt', 'millie']);

    const withoutIos = serializeShareQuery({
      brandIds: ['chatgpt'],
      carrier: 'MVNO',
      allowAds: true,
      allowContract: false,
      allowAnnual: false,
      isStudent: false,
      ownedMemberships: [],
      uplusVip: false,
    });
    expect(withoutIos).not.toContain('ios=');
    const parsedWithoutIos = parseShareQuery(withoutIos);
    expect(parsedWithoutIos).not.toBeNull();
    expect('iosBrandIds' in parsedWithoutIos!).toBe(false);
  });

  it('builds exact 3-tax breakdown, line-item allocation, and persona stamps', () => {
    const snapshot = loadRealSnapshot();

    // Default consensus combo -> 결합 경로 누락형 (14,600 >= 12,100)
    const defaultBrands = ['chatgpt', 'netflix', 'spotify', 'millie'];
    const defaultResult = optimizeBundle(
      defaultBrands,
      baseConstraints,
      DEFAULT_CATALOG,
      snapshot,
    );
    const defaultSwaps = findSwapSuggestions(
      defaultBrands,
      baseConstraints,
      snapshot,
      DEFAULT_CATALOG,
    );
    const defaultDiag = buildRedPenDiagnosis({
      result: defaultResult,
      swaps: defaultSwaps,
      detectedIosBrandIds: [],
      snapshot,
      catalog: DEFAULT_CATALOG,
      fxRate: 1450,
    });

    expect(defaultDiag.bundleMissTaxKrw).toBe(14600);
    expect(defaultDiag.aiPopularityTaxKrw).toBe(12100);
    expect(defaultDiag.confirmedAppStoreTaxKrw).toBe(0);
    expect(defaultDiag.potentialAppStoreTaxKrw).toBe(4100); // chatgpt +1100, millie +3000
    expect(defaultDiag.totalHeadlineCutKrw).toBe(14600); // potential NOT added
    expect(defaultDiag.totalWithSwapCutKrw).toBe(26700);
    expect(defaultDiag.originalPaidTotalKrw).toBe(69200);
    expect(defaultDiag.optimalTotalKrw).toBe(54600);
    expect(defaultDiag.persona.code).toBe('bundle-missed');
    expect(defaultDiag.persona.title).toBe('할인 놓친 감자');

    const allocSum = defaultDiag.lineItems.reduce(
      (sum, item) => sum + item.optimalAllocatedKrw,
      0,
    );
    expect(allocSum).toBe(defaultResult.optimalTotalKrw);

    // Sample 1 with iOS 2 brands -> 앱스토어 수수료 기부형
    const iosDiag = buildRedPenDiagnosis({
      result: defaultResult,
      swaps: defaultSwaps,
      detectedIosBrandIds: ['chatgpt', 'millie'],
      pastedAmountsByBrand: { chatgpt: 33000, millie: 14900 },
      snapshot,
      catalog: DEFAULT_CATALOG,
      fxRate: 1450,
    });
    expect(iosDiag.confirmedAppStoreTaxKrw).toBe(4100);
    expect(iosDiag.potentialAppStoreTaxKrw).toBe(0);
    expect(iosDiag.originalPaidTotalKrw).toBe(73300);
    expect(iosDiag.totalHeadlineCutKrw).toBe(18700);
    expect(iosDiag.persona.code).toBe('appstore-donor');

    // Sample 2: OTT 4 brands -> OTT 동시결제 과다형
    const ottBrands = ['netflix', 'tving', 'wavve', 'disney-plus'];
    const ottResult = optimizeBundle(
      ottBrands,
      baseConstraints,
      DEFAULT_CATALOG,
      snapshot,
    );
    const ottDiag = buildRedPenDiagnosis({
      result: ottResult,
      swaps: [],
      detectedIosBrandIds: [],
      snapshot,
      catalog: DEFAULT_CATALOG,
      fxRate: 1450,
    });
    expect(ottDiag.persona.code).toBe('ott-stacker');

    // ai-rank1-payer
    const aiResult = optimizeBundle(
      ['chatgpt'],
      baseConstraints,
      DEFAULT_CATALOG,
      snapshot,
    );
    const aiSwaps = findSwapSuggestions(
      ['chatgpt'],
      baseConstraints,
      snapshot,
      DEFAULT_CATALOG,
    );
    const aiDiag = buildRedPenDiagnosis({
      result: aiResult,
      swaps: aiSwaps,
      detectedIosBrandIds: [],
      snapshot,
      catalog: DEFAULT_CATALOG,
      fxRate: 1450,
    });
    expect(aiDiag.persona.code).toBe('ai-rank1-payer');

    // saver-top
    const saverResult = optimizeBundle(
      ['ridi-select'],
      baseConstraints,
      DEFAULT_CATALOG,
      snapshot,
    );
    const saverDiag = buildRedPenDiagnosis({
      result: saverResult,
      swaps: [],
      detectedIosBrandIds: [],
      snapshot,
      catalog: DEFAULT_CATALOG,
      fxRate: 1450,
    });
    expect(saverDiag.persona.code).toBe('saver-top');
  });

  it('영수증 그림에 제목, AI가 빠뜨린 할인, 나눈 절약액을 넣고 도장이 아래 줄과 겹치지 않는다', () => {
    const svg = generateReceiptSvg({
      weekStart: '2026-12-27',
      methodologyVersion: '7.3',
      catalogCheckedAt: '2026-12-28',
      fxRate: 1450,
      carrierLabel: '알뜰폰',
      selectedBrandNames: ['ChatGPT', '넷플릭스', 'Spotify', '밀리의 서재'],
      offers: [
        { name: 'ChatGPT Plus', hubName: '공식 웹', priceKrw: 31900 },
        { name: '네이버 넷플릭스', hubName: '네이버', priceKrw: 4900 },
      ],
      aiRank1TotalKrw: 69200,
      directTotalKrw: 69200,
      optimalTotalKrw: 54600,
      savingsVsDirectKrw: 14600,
      annualSavingsKrw: 175200,
      title: '할인 놓친 감자',
      missedSummary: '할인받은 구독 2개 모두, AI 답변 절반 이상이 그 할인을 빠뜨렸어요',
      savingsRows: [
        { label: '같은 요금제로 할인', cutKrw: 8100 },
        { label: '요금제를 낮춰서', cutKrw: 6500 },
      ],
      originalPaidTotalKrw: 69200,
    });

    expect(svg).toContain('할인 놓친 감자');
    expect(svg).toContain('AI 답변 절반 이상이 그 할인을 빠뜨렸어요');
    expect(svg).toContain('-8,100원');
    expect(svg).toContain('-6,500원');
    expect(svg).toContain('매달 14,600원 깎음');
    expect(svg).toContain('69,200원');
    expect(svg).toContain('54,600원');
    expect(svg).toContain('line-through');

    const stampY = Number(svg.match(/translate\(\d+, (\d+)\) rotate/)?.[1]);
    const nextLineY = [...svg.matchAll(/<line x1="62" y1="(\d+)"/g)]
      .map((m) => Number(m[1]))
      .find((lineY) => lineY > stampY);
    // 도장은 가운데에서 아래로 31px 내려오고 살짝 기울어 있다.
    expect(nextLineY! - stampY).toBeGreaterThanOrEqual(40);
  });
});

describe('Task 2: rotation, multi-event ICS, cross-data discoveries, weekly impact', () => {
  it('builds slot-conflict rotation for default home combo with year rollover and 17,700 KRW extra savings', () => {
    const snapshot = loadRealSnapshot();
    const plan = buildRotationPlan({
      selectedBrandIds: ['chatgpt', 'netflix', 'spotify', 'millie'],
      constraints: baseConstraints,
      snapshot,
      catalog: DEFAULT_CATALOG,
      billingDay: 25,
    });

    expect(plan.mode).toBe('slot-conflict');
    expect(plan.months).toHaveLength(3);
    expect(plan.months[0].year).toBe(2027);
    expect(plan.months[0].month).toBe(1);
    expect(plan.months[1].month).toBe(2);
    expect(plan.months[2].month).toBe(3);
    expect(plan.months[0].pausedBrandIds).toContain('spotify');
    expect(plan.months[1].pausedBrandIds).toContain('netflix');
    expect(plan.months[2].pausedBrandIds).toContain('spotify');
    expect(plan.simultaneous3MonthKrw).toBe(163800);
    expect(plan.rotation3MonthKrw).toBe(146100);
    expect(plan.extra3MonthSavingsKrw).toBe(17700);
    expect(plan.deferredBrandIds).toEqual([]);
  });

  it('builds multi-pool rotation for 4 OTT brands putting 4th brand into deferredBrandIds', () => {
    const snapshot = loadRealSnapshot();
    const plan = buildRotationPlan({
      selectedBrandIds: ['netflix', 'tving', 'wavve', 'disney-plus'],
      constraints: baseConstraints,
      snapshot,
      catalog: DEFAULT_CATALOG,
      billingDay: 15,
    });

    expect(plan.mode).toBe('multi-pool');
    expect(plan.deferredBrandIds).toHaveLength(1);
    expect(plan.deferredBrandIds).toContain('wavve');
    expect(plan.rotation3MonthKrw).toBeLessThan(plan.simultaneous3MonthKrw);
    expect(plan.extra3MonthSavingsKrw).toBeGreaterThan(0);
  });

  it('builds graph-rotation when no multi-pool or slot conflict, and single-fixed when empty', () => {
    const snapshot = loadRealSnapshot();
    const graphPlan = buildRotationPlan({
      selectedBrandIds: ['chatgpt', 'netflix', 'melon', 'millie'],
      constraints: baseConstraints,
      snapshot,
      catalog: DEFAULT_CATALOG,
    });
    expect(graphPlan.mode).toBe('graph-rotation');
    expect(graphPlan.months[1].activeBrandIds).not.toEqual(
      graphPlan.months[0].activeBrandIds,
    );

    const emptyPlan = buildRotationPlan({
      selectedBrandIds: [],
      constraints: baseConstraints,
      snapshot,
      catalog: DEFAULT_CATALOG,
    });
    expect(emptyPlan.mode).toBe('single-fixed');
    expect(emptyPlan.extra3MonthSavingsKrw).toBe(0);
  });

  it('generates 3 valid VEVENTs in rotation ICS with D-2 clamping for billingDay 1 and 31', () => {
    const snapshot = loadRealSnapshot();
    const plan = buildRotationPlan({
      selectedBrandIds: ['chatgpt', 'netflix', 'spotify', 'millie'],
      constraints: baseConstraints,
      snapshot,
      catalog: DEFAULT_CATALOG,
      billingDay: 31,
    });

    const ics31 = generateRotationIcs(plan, 31, new Date('2026-12-30T00:00:00Z'));
    expect(ics31.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(ics31).toContain('DTSTART;VALUE=DATE:20270129');
    expect(ics31).toContain('DTSTART;VALUE=DATE:20270226');
    expect(ics31).toContain('DTSTART;VALUE=DATE:20270329');
    expect(ics31.replace(/\r\n/g, '')).not.toContain('\n');

    const ics1 = generateRotationIcs(plan, 1, new Date('2026-12-30T00:00:00Z'));
    expect(ics1.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(ics1).toContain('DTSTART;VALUE=DATE:20270101');
    expect(ics1).toContain('DTSTART;VALUE=DATE:20270201');
    expect(ics1).toContain('DTSTART;VALUE=DATE:20270301');
  });

  it('extracts cross-data discoveries with >=50% bundle cliffs and 4 finite price inversions excluding 0 KRW', () => {
    const snapshot = loadRealSnapshot();
    const discoveries = extractCrossDataDiscoveries(
      snapshot,
      baseConstraints,
      DEFAULT_CATALOG,
    );

    expect(discoveries.coMentionBundleCliffs).toHaveLength(3);
    expect(discoveries.coMentionBundleCliffs[0].brandAId).toBeDefined();
    for (const cliff of discoveries.coMentionBundleCliffs) {
      expect(cliff.savingsPct).toBeGreaterThanOrEqual(50);
    }
    const pairKeys = discoveries.coMentionBundleCliffs.map((c) =>
      [c.brandAId, c.brandBId].sort().join('+'),
    );
    expect(pairKeys).toEqual([
      'netflix+tving',
      'coupang-play+tving',
      'coupang-play+netflix',
    ]);

    expect(discoveries.rankPriceInversions).toHaveLength(4);
    for (const inv of discoveries.rankPriceInversions) {
      expect(Number.isFinite(inv.ratio)).toBe(true);
      expect(inv.priceBKrw).toBeGreaterThan(0);
      expect(inv.priceAKrw).toBeGreaterThan(inv.priceBKrw);
    }
    expect(discoveries.rankPriceInversions[0].ratio).toBe(4.1);
    expect(discoveries.rankPriceInversions[1].ratio).toBe(3);
    expect(discoveries.rankPriceInversions[2].ratio).toBe(2.4);
    expect(discoveries.rankPriceInversions[3].ratio).toBe(1.7);

    expect(discoveries.citationBlindSpot.hubInMembershipTop25).toBe(0);
    expect(discoveries.citationBlindSpot.unofficialCitationCount).toBe(3);
    expect(discoveries.citationBlindSpot.unofficialDomains).toContain(
      'pickle.plus',
    );
  });

  it('filters weekly receipt impact expiring offers by user constraints', () => {
    const snapshot = loadRealSnapshot();
    const defaultImpact = computeWeeklyReceiptImpact(
      ['chatgpt', 'netflix', 'spotify', 'millie'],
      baseConstraints,
      snapshot,
      DEFAULT_CATALOG,
    );
    expect(defaultImpact.expiringOffers).toEqual([]);
    expect(
      defaultImpact.affectedMovers.some((m) => m.brandId === 'spotify'),
    ).toBe(true);

    const wavveAnnualImpact = computeWeeklyReceiptImpact(
      ['wavve'],
      { ...baseConstraints, allowAnnual: true, referenceDate: '2026-12-30' },
      snapshot,
      DEFAULT_CATALOG,
    );
    expect(
      wavveAnnualImpact.expiringOffers.some(
        (e) => e.offerId === 'wavve-yearend-annual' && e.daysLeft === 1,
      ),
    ).toBe(true);
  });

  it('generates valid CRLF weekly Monday check-in ICS with RRULE:FREQ=WEEKLY;BYDAY=MO', () => {
    const ics = generateWeeklyCheckIcs({
      weekStart: '2026-12-27',
      headlineMover: 'Spotify #2→#1',
      now: new Date(Date.UTC(2027, 0, 2, 4, 0, 0)),
    });
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO\r\n');
    expect(ics).toContain('[감자 깎기] 이번 주 구독 순위 확인하기');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270104');
    expect(ics).toContain('Spotify #2→#1');
    expect(ics).toContain('END:VCALENDAR');
  });

  it('locks initial 69,200 baseline and exposes direct shift when swapping ChatGPT to Google Gemini', () => {
    const snapshot = loadRealSnapshot();
    const beforeBrands = ['chatgpt', 'netflix', 'spotify', 'millie'];
    const beforeResult = optimizeBundle(beforeBrands, baseConstraints, DEFAULT_CATALOG, snapshot);
    const beforeSwaps = findSwapSuggestions(beforeBrands, baseConstraints, snapshot, DEFAULT_CATALOG);
    const beforeDiagnosis = buildRedPenDiagnosis({
      result: beforeResult,
      swaps: beforeSwaps,
      detectedIosBrandIds: [],
      snapshot,
      catalog: DEFAULT_CATALOG,
      fxRate: 1450,
    });

    const topSwap = beforeSwaps[0];
    expect(topSwap).toBeDefined();

    const baseline: SwapBaselineSnapshot = {
      brandIds: beforeBrands,
      originalPaidTotalKrw: beforeDiagnosis.originalPaidTotalKrw,
      directTotalKrw: beforeResult.directTotalKrw,
      optimalBeforeSwapKrw: beforeResult.optimalTotalKrw,
      swapsApplied: [
        {
          fromBrandName: topSwap.fromBrandName,
          toBrandName: topSwap.toBrandName,
          extraSavingsKrw: topSwap.extraSavingsKrw,
        },
      ],
    };

    const afterResult = optimizeBundle(
      topSwap.nextBrandIds,
      baseConstraints,
      DEFAULT_CATALOG,
      snapshot,
    );
    const afterSwaps = findSwapSuggestions(
      topSwap.nextBrandIds,
      baseConstraints,
      snapshot,
      DEFAULT_CATALOG,
    );
    const afterDiagnosis = buildRedPenDiagnosis({
      result: afterResult,
      swaps: afterSwaps,
      detectedIosBrandIds: [],
      snapshot,
      catalog: DEFAULT_CATALOG,
      fxRate: 1450,
    });

    const view = computeLockedSavingsView(afterDiagnosis, afterResult, baseline);
    expect(view.hasSwapBaseline).toBe(true);
    expect(view.anchorOriginalKrw).toBe(69200);
    expect(view.currentDirectKrw).toBe(afterDiagnosis.originalPaidTotalKrw);
    expect(view.baselineShiftKrw).toBe(69200 - afterDiagnosis.originalPaidTotalKrw);
    expect(view.totalSavingsVsAnchorKrw).toBe(69200 - afterResult.optimalTotalKrw);
    expect(view.annualSavingsVsAnchorKrw).toBe(view.totalSavingsVsAnchorKrw * 12);
    expect(view.swapExtraSavingsKrw).toBeGreaterThan(0);
  });
});
