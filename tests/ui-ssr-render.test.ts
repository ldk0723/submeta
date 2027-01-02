import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import {
  computeAiModelProfiles,
  extractCrossDataDiscoveries,
  extractWeeklyMovers,
} from '../src/engine/aiTax';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { computeFlexibilityScores } from '../src/engine/flexibility';
import { optimizeBundle } from '../src/engine/optimizer';
import { buildRedPenDiagnosis } from '../src/engine/redPenDiagnosis';
import { buildRotationPlan } from '../src/engine/rotation';
import { findSwapSuggestions } from '../src/engine/swap';
import type { SnapshotData, UserConstraints } from '../src/engine/types';
import { AiMissedFacts } from '../src/components/AiMissedFacts';
import { AiPotatoScale } from '../src/components/AiPotatoScale';
import { CrossDataDiscoveries } from '../src/components/CrossDataDiscoveries';
import {
  DataStatusBanner,
  type FetchStatus,
} from '../src/components/DataStatusBanner';
import { DiscountConditions } from '../src/components/DiscountConditions';
import { PotatoPeelBoard } from '../src/components/PotatoPeelBoard';
import { ReceiptSidebar } from '../src/components/ReceiptSidebar';
import { RedPenHero } from '../src/components/RedPenHero';
import { RotationTimelinePanel } from '../src/components/RotationTimelinePanel';
import { RouteAndSwapPanel } from '../src/components/RouteAndSwapPanel';
import { SiteFooter } from '../src/components/SiteFooter';
import { SiteHeader } from '../src/components/SiteHeader';
import { SubscriptionPicker } from '../src/components/SubscriptionPicker';
import { WeeklySproutAlert } from '../src/components/WeeklySproutAlert';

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

const BANNED_WORDS = [
  'AI 기반',
  '한눈에',
  '인사이트',
  '스마트한',
  'React',
  'Vite',
  'Express',
  'Tailwind',
  'Cloud Run',
  'GitHub Raw',
  'SSR',
];

const BANNED_CLASSES = ['gogung-glass-card', 'backdrop-blur', 'gallery-hover-overlay'];
const EMOJI_PATTERN = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{2712}\u{2714}-\u{27BF}]/u;

describe('v5.0 SSR-safe core UI components', () => {
  it('DataStatusBanner renders no role="alert" when ready across snapshot, local, and live sources', () => {
    const snapshot = loadRealSnapshot();
    const movers = extractWeeklyMovers(snapshot, DEFAULT_CATALOG);
    const readyStatus: FetchStatus = 'ready';

    for (const editionSource of ['snapshot', 'local', 'live'] as const) {
      const html = renderToStaticMarkup(
        React.createElement(DataStatusBanner, {
          status: readyStatus,
          errorMessage: null,
          weekStart: snapshot.weekStart,
          methodologyVersion: snapshot.methodologyVersion,
          editionSource,
          onRetry: () => {},
          movers,
          onNavigate: () => {},
        }),
      );
      expect(html).not.toContain('role="alert"');
      expect(html).toContain(
        `측정 주: ${snapshot.weekStart} (GenRank v${snapshot.methodologyVersion})`,
      );
      expect(html).toContain('https://www.genrank.com/ko-kr/');
      expect(html).toContain('/brands/coupang-wow');
    }
  });

  it('DataStatusBanner renders role="status" for slow and role="alert" + retry for error/fallback', () => {
    const snapshot = loadRealSnapshot();
    const movers = extractWeeklyMovers(snapshot, DEFAULT_CATALOG);

    const slowHtml = renderToStaticMarkup(
      React.createElement(DataStatusBanner, {
        status: 'slow',
        errorMessage: null,
        weekStart: snapshot.weekStart,
        editionSource: 'snapshot',
        onRetry: () => {},
        movers,
      }),
    );
    expect(slowHtml).toContain('role="status"');
    expect(slowHtml).not.toContain('role="alert"');
    expect(slowHtml).toContain('지연되고 있습니다');

    for (const status of ['error', 'fallback'] as const) {
      const html = renderToStaticMarkup(
        React.createElement(DataStatusBanner, {
          status,
          errorMessage: '네트워크 응답을 받지 못했습니다.',
          weekStart: snapshot.weekStart,
          editionSource: status === 'fallback' ? 'snapshot' : 'live',
          onRetry: () => {},
          movers,
        }),
      );
      expect(html).toContain('role="alert"');
      expect(html).toContain('다시 시도');
    }
  });

  it('RedPenHero renders concrete user moment, statement paste box, 3 samples, and mobile summary', () => {
    const snapshot = loadRealSnapshot();
    const brandIds = ['chatgpt', 'netflix', 'spotify', 'millie'];
    const result = optimizeBundle(brandIds, baseConstraints, DEFAULT_CATALOG, snapshot);
    const swaps = findSwapSuggestions(brandIds, baseConstraints, snapshot, DEFAULT_CATALOG);
    const diagnosis = buildRedPenDiagnosis({
      result,
      swaps,
      detectedIosBrandIds: [],
      snapshot,
      catalog: DEFAULT_CATALOG,
      fxRate: 1450,
    });

    const html = renderToStaticMarkup(
      React.createElement(RedPenHero, {
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
        diagnosis,
        onApplyStatementText: () => ({
          items: [],
          brandIds: [],
          detectedIosBrandIds: [],
          pastedAmountsByBrand: {},
          unrecognizedLines: [],
          totalDetectedKrw: 0,
        }),
        lastParseResult: null,
      }),
    );

    expect(html).toContain('월말 카드 명세서');
    expect(html).toContain('빨간펜 교정');
    expect(html).toContain('월말 7.3만(iOS 2건)');
    expect(html).toContain('OTT 4종 동시결제');
    expect(html).toContain('직장인 AI+유튜브');
    expect(html).toContain('결합 껍질 두꺼운 감자');
    expect(html).toContain('69,200');
    expect(html).toContain('54,600');
    expect(html).not.toContain('role="tablist"');
  });

  it('RotationTimelinePanel renders 3 months, slot-conflict savings, and .ics button', () => {
    const snapshot = loadRealSnapshot();
    const plan = buildRotationPlan({
      selectedBrandIds: ['chatgpt', 'netflix', 'spotify', 'millie'],
      constraints: baseConstraints,
      snapshot,
      catalog: DEFAULT_CATALOG,
      billingDay: 25,
    });

    const html = renderToStaticMarkup(
      React.createElement(RotationTimelinePanel, {
        plan,
        billingDay: 25,
        onBillingDayChange: () => {},
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
      }),
    );

    expect(html).toContain('1개월 차 · 2027.01');
    expect(html).toContain('2개월 차 · 2027.02');
    expect(html).toContain('3개월 차 · 2027.03');
    expect(html).toContain('17,700원');
    expect(html).toContain('3개월 교체 캘린더(.ics) 저장');
    expect(html).toContain('https://www.genrank.com/ko-kr/e/');
  });

  it('CrossDataDiscoveries renders bundle cliffs, price inversions, pickle.plus, and GenRank deep links', () => {
    const snapshot = loadRealSnapshot();
    const discoveries = extractCrossDataDiscoveries(
      snapshot,
      baseConstraints,
      DEFAULT_CATALOG,
    );

    const html = renderToStaticMarkup(
      React.createElement(CrossDataDiscoveries, {
        discoveries,
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
        onApplyPair: () => {},
        onNavigate: () => {},
      }),
    );

    expect(html).toContain('TVING');
    expect(html).toContain('-67.4%');
    expect(html).toContain('-81.8%');
    expect(html).toContain('4.1배');
    expect(html).toContain('pickle.plus');
    expect(html).toContain('14.6%');
    expect(html).toContain('알뜰폰·광고형 허용 기준');
    expect(html).toContain('https://www.genrank.com/ko-kr/c/');
    expect(html).toContain('https://www.genrank.com/ko-kr/e/');
    expect(html).toContain('https://www.genrank.com/ko-kr/q/');
  });

  it('SiteHeader renders all 7 nav links with 질문·근거 label', () => {
    const snapshot = loadRealSnapshot();
    const html = renderToStaticMarkup(
      React.createElement(SiteHeader, {
        currentPath: '/questions',
        weekStart: snapshot.weekStart,
        onNavigate: () => {},
        onRefresh: () => {},
      }),
    );
    expect(html).toContain('질문·근거');
    expect(html).not.toContain('질문 감사');
    for (const href of [
      '/',
      '/categories',
      '/brands',
      '/questions',
      '/tools/budget',
      '/tools/benefits',
      '/tools/split',
    ]) {
      expect(html).toContain(`href="${href}"`);
    }
  });

  it('core components contain zero banned words, classes, or emoji icons', () => {
    const snapshot = loadRealSnapshot();
    const brandIds = ['chatgpt', 'netflix', 'spotify', 'millie'];
    const result = optimizeBundle(brandIds, baseConstraints, DEFAULT_CATALOG, snapshot);
    const swaps = findSwapSuggestions(brandIds, baseConstraints, snapshot, DEFAULT_CATALOG);
    const diagnosis = buildRedPenDiagnosis({
      result,
      swaps,
      detectedIosBrandIds: [],
      snapshot,
      catalog: DEFAULT_CATALOG,
      fxRate: 1450,
    });
    const plan = buildRotationPlan({
      selectedBrandIds: brandIds,
      constraints: baseConstraints,
      snapshot,
      catalog: DEFAULT_CATALOG,
    });
    const discoveries = extractCrossDataDiscoveries(snapshot, baseConstraints, DEFAULT_CATALOG);
    const flexScores = computeFlexibilityScores(snapshot, baseConstraints, DEFAULT_CATALOG);
    const flexMap = new Map(flexScores.map((f) => [f.brandId, f]));

    const combined = [
      renderToStaticMarkup(
        React.createElement(RedPenHero, {
          weekStart: snapshot.weekStart,
          methodologyVersion: snapshot.methodologyVersion,
          diagnosis,
          onApplyStatementText: () => ({
            items: [],
            brandIds: [],
            detectedIosBrandIds: [],
            pastedAmountsByBrand: {},
            unrecognizedLines: [],
            totalDetectedKrw: 0,
          }),
          lastParseResult: null,
        }),
      ),
      renderToStaticMarkup(
        React.createElement(SubscriptionPicker, {
          selectedBrandIds: brandIds,
          onToggleBrand: () => {},
          flexMap,
          totalKrw: diagnosis.originalPaidTotalKrw,
          weekStart: snapshot.weekStart,
          methodologyVersion: snapshot.methodologyVersion,
          activePresetId: null,
          onApplyPreset: () => {},
          onReset: () => {},
        }),
      ),
      renderToStaticMarkup(
        React.createElement(DiscountConditions, {
          constraints: baseConstraints,
          onUpdateConstraints: () => {},
        }),
      ),
      renderToStaticMarkup(
        React.createElement(RouteAndSwapPanel, {
          result,
          swaps,
          onApplySwap: () => {},
          swapAppliedBanner: null,
          onUndoSwap: null,
        }),
      ),
      renderToStaticMarkup(
        React.createElement(RotationTimelinePanel, {
          plan,
          billingDay: 25,
          onBillingDayChange: () => {},
          weekStart: snapshot.weekStart,
          methodologyVersion: snapshot.methodologyVersion,
        }),
      ),
      renderToStaticMarkup(
        React.createElement(ReceiptSidebar, {
          result,
          constraints: baseConstraints,
          weekStart: snapshot.weekStart,
          methodologyVersion: snapshot.methodologyVersion,
          fxRate: 1450,
          checkedSteps: {},
          onToggleStep: () => {},
          onSaveCombo: () => {},
          onCopyLink: () => {},
          actionMessage: null,
          diagnosis,
        }),
      ),
      renderToStaticMarkup(
        React.createElement(CrossDataDiscoveries, {
          discoveries,
          weekStart: snapshot.weekStart,
          methodologyVersion: snapshot.methodologyVersion,
        }),
      ),
      renderToStaticMarkup(
        React.createElement(SiteFooter, {
          weekStart: snapshot.weekStart,
          methodologyVersion: snapshot.methodologyVersion,
          catalogCheckedAt: DEFAULT_CATALOG.catalogCheckedAt,
        }),
      ),
    ].join('\n');

    for (const word of BANNED_WORDS) {
      expect(combined).not.toContain(word);
    }
    for (const cls of BANNED_CLASSES) {
      expect(combined).not.toContain(cls);
    }
    expect(combined).not.toMatch(EMOJI_PATTERN);
  });

  it('PotatoPeelBoard renders the whole potato with 69,200 now, 54,600 goal, start CTA, and empty-parse recovery', () => {
    const snapshot = loadRealSnapshot();
    const result = optimizeBundle(
      ['chatgpt', 'netflix', 'spotify', 'millie'],
      baseConstraints,
      DEFAULT_CATALOG,
      snapshot,
    );
    const swaps = findSwapSuggestions(
      ['chatgpt', 'netflix', 'spotify', 'millie'],
      baseConstraints,
      snapshot,
      DEFAULT_CATALOG,
    );
    const diagnosis = buildRedPenDiagnosis({
      result,
      swaps,
      detectedIosBrandIds: [],
      snapshot,
      catalog: DEFAULT_CATALOG,
      fxRate: 1450,
    });

    const html = renderToStaticMarkup(
      React.createElement(PotatoPeelBoard, {
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
        diagnosis,
        result,
        swaps,
        onApplyStatementText: () => ({
          items: [],
          brandIds: [],
          detectedIosBrandIds: [],
          pastedAmountsByBrand: {},
          unrecognizedLines: ['스타벅스 아메리카노 4,500원'],
          totalDetectedKrw: 0,
        }),
        lastParseResult: {
          items: [],
          brandIds: [],
          detectedIosBrandIds: [],
          pastedAmountsByBrand: {},
          unrecognizedLines: ['스타벅스 아메리카노 4,500원'],
          totalDetectedKrw: 0,
        },
        onApplySwap: () => {},
        onUndoSwap: null,
        canUndoSwap: false,
        detectedIosBrandIds: [],
        onResetToConsensus: () => {},
      }),
    );

    expect(html).toContain('내 구독료 계산하기');
    expect(html).toContain('내 구독으로 시작하기');
    expect(html).toContain('aria-label="감자 껍질 깎기"');
    expect(html).toContain('광고형 요금이 포함된 공식 최저가');
    expect(html).toContain('69,200');
    expect(html).toContain('54,600');
    expect(html).toContain('입력한 내용에서 구독 브랜드를 찾지 못했습니다.');
    expect(html).toContain('샘플 명세서 바로 올리기');
    expect(html).not.toMatch(EMOJI_PATTERN);
  });

  it('PotatoPeelBoard and ReceiptSidebar render locked baseline and swap callout when preSwapBaseline is active', () => {
    const snapshot = loadRealSnapshot();
    const swappedResult = optimizeBundle(
      ['gemini', 'netflix', 'spotify', 'millie'],
      baseConstraints,
      DEFAULT_CATALOG,
      snapshot,
    );
    const swappedSwaps = findSwapSuggestions(
      ['gemini', 'netflix', 'spotify', 'millie'],
      baseConstraints,
      snapshot,
      DEFAULT_CATALOG,
    );
    const swappedDiagnosis = buildRedPenDiagnosis({
      result: swappedResult,
      swaps: swappedSwaps,
      detectedIosBrandIds: [],
      snapshot,
      catalog: DEFAULT_CATALOG,
      fxRate: 1450,
    });
    const baseline = {
      brandIds: ['chatgpt', 'netflix', 'spotify', 'millie'],
      originalPaidTotalKrw: 69200,
      directTotalKrw: 69200,
      optimalBeforeSwapKrw: 54600,
      swapsApplied: [
        {
          fromBrandName: 'ChatGPT',
          toBrandName: 'Google Gemini',
          extraSavingsKrw: Math.max(0, 54600 - swappedResult.optimalTotalKrw),
        },
      ],
    };

    const boardHtml = renderToStaticMarkup(
      React.createElement(PotatoPeelBoard, {
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
        diagnosis: swappedDiagnosis,
        result: swappedResult,
        swaps: swappedSwaps,
        preSwapBaseline: baseline,
        onApplyStatementText: () => ({
          items: [],
          brandIds: [],
          detectedIosBrandIds: [],
          pastedAmountsByBrand: {},
          unrecognizedLines: [],
          totalDetectedKrw: 0,
        }),
        lastParseResult: null,
        onApplySwap: () => {},
        onUndoSwap: () => {},
        canUndoSwap: true,
        detectedIosBrandIds: [],
        onResetToConsensus: () => {},
      }),
    );
    expect(boardHtml).toContain('최초 지출 기준 (고정)');
    expect(boardHtml).toContain('69,200');
    expect(boardHtml).toContain('대안 교체 반영');
    expect(boardHtml).toContain('ChatGPT → Google Gemini');
    expect(boardHtml).toContain(
      swappedDiagnosis.originalPaidTotalKrw.toLocaleString('ko-KR'),
    );

    const receiptHtml = renderToStaticMarkup(
      React.createElement(ReceiptSidebar, {
        result: swappedResult,
        constraints: baseConstraints,
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
        fxRate: 1450,
        checkedSteps: {},
        onToggleStep: () => {},
        onSaveCombo: () => {},
        onCopyLink: () => {},
        actionMessage: null,
        diagnosis: swappedDiagnosis,
        preSwapBaseline: baseline,
      }),
    );
    expect(receiptHtml).toContain('최초 지출 기준 (고정)');
    expect(receiptHtml).toContain('69,200');
    expect(receiptHtml).toContain('대안 교체 후 정가');
    expect(receiptHtml).toContain('대안 교체 절감');
  });

  it('AiPotatoScale and WeeklySproutAlert render GenRank audit headline, explicit links, and DataStatusBanner empty status', () => {
    const snapshot = loadRealSnapshot();
    const profiles = computeAiModelProfiles(
      snapshot,
      baseConstraints,
      DEFAULT_CATALOG,
    );
    const movers = extractWeeklyMovers(snapshot, DEFAULT_CATALOG);

    const scaleHtml = renderToStaticMarkup(
      React.createElement(AiPotatoScale, {
        profiles,
        globalAudit: snapshot.globalAudit,
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
        activeModelId: 'consensus',
        onSelectModelPotato: () => {},
      }),
    );
    expect(scaleHtml).toContain('답변 60개 중');
    expect(scaleHtml).toContain('pickle.plus');
    expect(scaleHtml).toContain('네이버 AI 모드');
    expect(scaleHtml).toContain('GenRank ↗');
    expect(scaleHtml).not.toMatch(EMOJI_PATTERN);

    const factsHtml = renderToStaticMarkup(
      React.createElement(AiMissedFacts, { snapshot }),
    );
    expect(factsHtml).toContain('AI 답변 60개 중 41개는');
    expect(factsHtml).toContain('48개 중');
    expect(factsHtml.match(/fill="#F3CF6B"/g)).toHaveLength(19);
    expect(factsHtml.match(/fill="#8A5A33"/g)).toHaveLength(41);
    expect(factsHtml.match(/genrank\.com\/ko-kr\/q\//g)).toHaveLength(10);
    expect(factsHtml).not.toMatch(EMOJI_PATTERN);
    for (const word of BANNED_WORDS) {
      expect(factsHtml).not.toContain(word);
    }

    const sproutHtml = renderToStaticMarkup(
      React.createElement(WeeklySproutAlert, {
        movers,
        weeklyImpact: {
          affectedMovers: [],
          expiringOffers: [],
          headline: '',
        },
        rankChangeNotice: null,
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
        selectedBrandIds: ['spotify'],
        onAddOrFocusBrand: () => {},
      }),
    );
    expect(sproutHtml).toContain('이번 주 싹 난 감자 경보');
    expect(sproutHtml).toContain('Spotify');
    expect(sproutHtml).toContain('GenRank #1 ↗');
    expect(sproutHtml).toContain('매주 월요일 감자 시세 알림(.ics)');

    const emptyBannerHtml = renderToStaticMarkup(
      React.createElement(DataStatusBanner, {
        status: 'empty',
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
        editionSource: 'snapshot',
        movers: [],
        onRetry: () => {},
      }),
    );
    expect(emptyBannerHtml).toContain('표시할 브랜드·질문 데이터가 없습니다');
    expect(emptyBannerHtml).toContain('다시 시도');
  });
});
