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
    expect(slowHtml).toContain('먼저 저장해 둔 순위를 보여드려요');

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
      }),
    );

    expect(html).toContain('1개월째, 2027년 1월');
    expect(html).toContain('2개월째, 2027년 2월');
    expect(html).toContain('3개월째, 2027년 3월');
    expect(html).toContain('17,700원');
    expect(html).toContain('바꾸는 날 캘린더에 저장');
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
    expect(html).toContain('알뜰폰을 쓰고 광고 있는 요금제도 괜찮을 때');
    expect(html).toContain('https://www.genrank.com/ko-kr/c/');
    expect(html).toContain('https://www.genrank.com/ko-kr/e/');
    expect(html).toContain('https://www.genrank.com/ko-kr/q/');
  });

  it('SiteHeader renders all 7 nav links with plain labels', () => {
    const snapshot = loadRealSnapshot();
    const html = renderToStaticMarkup(
      React.createElement(SiteHeader, {
        currentPath: '/questions',
        weekStart: snapshot.weekStart,
        onNavigate: () => {},
        onRefresh: () => {},
      }),
    );
    for (const label of ['분야별 순위', '구독별 요금', 'AI 답변 확인', '예산 맞추기']) {
      expect(html).toContain(label);
    }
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
        React.createElement(SubscriptionPicker, {
          selectedBrandIds: brandIds,
          onToggleBrand: () => {},
          flexMap,
          totalKrw: diagnosis.originalPaidTotalKrw,
          weekStart: snapshot.weekStart,
          methodologyVersion: snapshot.methodologyVersion,
          onApplyPreset: () => {},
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
        }),
      ),
      renderToStaticMarkup(
        React.createElement(ReceiptSidebar, {
          result,
          constraints: baseConstraints,
          weekStart: snapshot.weekStart,
          methodologyVersion: snapshot.methodologyVersion,
          fxRate: 1450,
          onSaveCombo: () => {},
          onCopyLink: () => {},
          actionMessage: null,
          diagnosis,
        }),
      ),
      renderToStaticMarkup(
        React.createElement(CrossDataDiscoveries, {
          discoveries,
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
        onResetToDefault: () => {},
      }),
    );

    expect(html).toContain('내 구독료 계산하기');
    expect(html).toContain('내 구독으로 시작하기');
    expect(html).toContain('aria-label="감자 껍질 깎기"');
    expect(html).toContain('다 깎으면 월');
    expect(html).toContain('69,200');
    expect(html).toContain('54,600');
    expect(html).toContain('넣은 내용에서 구독을 찾지 못했어요.');
    expect(html).toContain('샘플 명세서로 해보기');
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
        onResetToDefault: () => {},
      }),
    );
    expect(boardHtml).toContain('처음 금액');
    expect(boardHtml).toContain('69,200');
    expect(boardHtml).toContain('구독을 바꿨어요');
    expect(boardHtml).toContain('ChatGPT 대신 Google Gemini');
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
        onSaveCombo: () => {},
        onCopyLink: () => {},
        actionMessage: null,
        diagnosis: swappedDiagnosis,
        preSwapBaseline: baseline,
      }),
    );
    expect(receiptHtml).toContain('처음 금액');
    expect(receiptHtml).toContain('69,200');
    expect(receiptHtml).toContain('바꾼 뒤 정가');
    expect(receiptHtml).toContain('다른 구독으로 바꿔서');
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
        activeModelId: 'consensus',
        onSelectModelPotato: () => {},
      }),
    );
    expect(scaleHtml).toContain('답변은 60개 중');
    expect(scaleHtml).toContain('pickle.plus');
    expect(scaleHtml).toContain('네이버 AI 모드');
    expect(scaleHtml).toContain('GenRank 원문');
    expect(scaleHtml).not.toMatch(EMOJI_PATTERN);

    const factsHtml = renderToStaticMarkup(
      React.createElement(AiMissedFacts, { snapshot }),
    );
    expect(factsHtml).toContain('AI 답변 60개 중 41개는');
    expect(factsHtml).toContain('48개 중');
    expect(factsHtml.match(/href="#potato-flesh"/g)).toHaveLength(19);
    expect(factsHtml.match(/href="#potato-skin"/g)).toHaveLength(41);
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
        },
        rankChangeNotice: null,
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
        selectedBrandIds: ['spotify'],
        onAddOrFocusBrand: () => {},
      }),
    );
    expect(sproutHtml).toContain('2위에서 1위');
    expect(sproutHtml).toContain('Spotify');
    expect(sproutHtml).toContain('aria-label="Spotify 다시 심기"');
    expect(sproutHtml).toContain('월요일마다 캘린더로 알림 받기');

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
    expect(emptyBannerHtml).toContain('이번에 받은 순위에 구독이나 질문이 없어요');
    expect(emptyBannerHtml).toContain('다시 시도');
  });
});
