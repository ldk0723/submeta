import fs from 'node:fs';
import path from 'node:path';
import React, { useRef } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  computeAiModelProfiles,
  extractGenRankDiscoveries,
  extractWeeklyMovers,
} from '../src/engine/aiTax';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { optimizeBundle } from '../src/engine/optimizer';
import { computeFlexibilityScores } from '../src/engine/flexibility';
import type { SnapshotData, UserConstraints } from '../src/engine/types';
import { SiteHeader } from '../src/components/SiteHeader';
import { SiteFooter } from '../src/components/SiteFooter';
import {
  DataStatusBanner,
  type FetchStatus,
} from '../src/components/DataStatusBanner';
import { AiTaxHero } from '../src/components/AiTaxHero';
import { GenRankDiscoveries } from '../src/components/GenRankDiscoveries';
import { SubscriptionPicker } from '../src/components/SubscriptionPicker';
import { RouteAndSwapPanel } from '../src/components/RouteAndSwapPanel';
import { ReceiptSidebar } from '../src/components/ReceiptSidebar';
import { useScrollReveal } from '../src/hooks/useMotion';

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

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Task 4 SSR-safe core UI components', () => {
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

  it('DataStatusBanner renders role="status" and slow copy when status is slow', () => {
    const snapshot = loadRealSnapshot();
    const movers = extractWeeklyMovers(snapshot, DEFAULT_CATALOG);
    const html = renderToStaticMarkup(
      React.createElement(DataStatusBanner, {
        status: 'slow',
        errorMessage: null,
        weekStart: snapshot.weekStart,
        editionSource: 'snapshot',
        onRetry: () => {},
        movers,
        onNavigate: () => {},
      }),
    );

    expect(html).toContain('role="status"');
    expect(html).not.toContain('role="alert"');
    expect(html).toContain('지연되고 있습니다');
  });

  it('DataStatusBanner renders role="alert" and retry button for error and fallback statuses', () => {
    const snapshot = loadRealSnapshot();
    const movers = extractWeeklyMovers(snapshot, DEFAULT_CATALOG);

    for (const status of ['error', 'fallback'] as const) {
      const html = renderToStaticMarkup(
        React.createElement(DataStatusBanner, {
          status,
          errorMessage: '네트워크 응답을 받지 못했습니다.',
          weekStart: snapshot.weekStart,
          editionSource: status === 'fallback' ? 'snapshot' : 'live',
          onRetry: () => {},
          movers,
          onNavigate: () => {},
        }),
      );

      expect(html).toContain('role="alert"');
      expect(html).toContain('다시 시도');
      expect(html).toContain('네트워크 응답을 받지 못했습니다.');
    }
  });

  it('AiTaxHero renders concrete user moment, one-line h1, real consensus metrics, date, and all 7 model buttons', () => {
    const snapshot = loadRealSnapshot();
    const profiles = computeAiModelProfiles(
      snapshot,
      baseConstraints,
      DEFAULT_CATALOG,
    );
    expect(profiles).toHaveLength(7);

    const html = renderToStaticMarkup(
      React.createElement(AiTaxHero, {
        profiles,
        activeProfileId: 'consensus',
        onSelectProfile: () => {},
        onApplyProfile: () => {},
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
        catalogCheckedAt: snapshot.catalogCheckedAt,
        fxRate: baseConstraints.fxRate ?? 1450,
        onNavigate: () => {},
      }),
    );

    expect(html).toMatch(/<h1[^>]*>[^<]+<\/h1>/);
    expect(html).toContain('월말 카드 명세서');
    expect(html).toContain('3분 검증');
    expect(html).toContain('AI 추천세');
    expect(html).toContain('한국 공식 최저 결합 경로와 해지·가입 일정을 뽑아주는 도구입니다.');
    expect(html).toContain('69,200');
    expect(html).toContain('54,600');
    expect(html).toContain('42,500');
    expect(html).toContain('2026-12-27');
    expect(html).toContain(`측정 주: ${snapshot.weekStart} (GenRank v${snapshot.methodologyVersion})`);
    expect(html).toContain('role="tablist"');
    expect(html).toContain('tap-target');
    expect(html).toContain('class="text-[#A9311D]"');
    expect(html).not.toContain('class="text-[#C43A24]"');
    expect(html).toContain('/brands/chatgpt');
    expect(html).toContain('https://www.genrank.com/ko-kr/e/');

    const tabMatches = html.match(/role="tab"/g) ?? [];
    expect(tabMatches).toHaveLength(7);
    for (const profile of profiles) {
      expect(html).toContain(profile.label);
    }
  });

  it('GenRankDiscoveries renders audit metrics, pickle.plus, top 3 model disagreements, and GenRank deep links', () => {
    const snapshot = loadRealSnapshot();
    const discoveries = extractGenRankDiscoveries(
      snapshot,
      baseConstraints,
      DEFAULT_CATALOG,
    );

    const html = renderToStaticMarkup(
      React.createElement(GenRankDiscoveries, {
        discoveries,
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
        onNavigate: () => {},
      }),
    );

    expect(html).toContain('48');
    expect(html).toContain('6.3%');
    expect(html).toContain('0건');
    expect(html).toContain('pickle.plus');
    expect(html).toContain('3건');
    expect(html).toContain('지니뮤직');
    expect(html).toContain('75%p');
    expect(html).toContain('FLO');
    expect(html).toContain('71%p');
    expect(html).toContain('Wavve');
    expect(html).toContain('61%p');
    expect(html).toContain(`측정 주: ${snapshot.weekStart} (GenRank v${snapshot.methodologyVersion})`);
    expect(html).toContain('https://www.genrank.com/ko-kr/c/');
    expect(html).toContain('https://www.genrank.com/ko-kr/e/');
    expect(html).toContain('https://www.genrank.com/ko-kr/q/');
    expect(html).toContain('/brands/genie');
  });

  it('SiteHeader renders real anchor links for all 7 navigation destinations', () => {
    const snapshot = loadRealSnapshot();
    const html = renderToStaticMarkup(
      React.createElement(SiteHeader, {
        currentPath: '/categories',
        weekStart: snapshot.weekStart,
        onNavigate: () => {},
        onRefresh: () => {},
        refreshing: false,
      }),
    );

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
    expect(html).toContain('aria-current="page"');
  });

  it('core components contain zero banned words, zero banned glass classes, and zero emoji icons', () => {
    const snapshot = loadRealSnapshot();
    const profiles = computeAiModelProfiles(
      snapshot,
      baseConstraints,
      DEFAULT_CATALOG,
    );
    const discoveries = extractGenRankDiscoveries(
      snapshot,
      baseConstraints,
      DEFAULT_CATALOG,
    );
    const movers = extractWeeklyMovers(snapshot, DEFAULT_CATALOG);

    const renderedSections = [
      renderToStaticMarkup(
        React.createElement(SiteHeader, {
          currentPath: '/',
          weekStart: snapshot.weekStart,
          onNavigate: () => {},
          onRefresh: () => {},
        }),
      ),
      renderToStaticMarkup(
        React.createElement(SiteFooter, {
          weekStart: snapshot.weekStart,
          methodologyVersion: snapshot.methodologyVersion,
          catalogCheckedAt: snapshot.catalogCheckedAt,
        }),
      ),
      renderToStaticMarkup(
        React.createElement(DataStatusBanner, {
          status: 'ready',
          errorMessage: null,
          weekStart: snapshot.weekStart,
          editionSource: 'snapshot',
          onRetry: () => {},
          movers,
          onNavigate: () => {},
        }),
      ),
      renderToStaticMarkup(
        React.createElement(AiTaxHero, {
          profiles,
          activeProfileId: 'consensus',
          onSelectProfile: () => {},
          onApplyProfile: () => {},
          weekStart: snapshot.weekStart,
          methodologyVersion: snapshot.methodologyVersion,
          catalogCheckedAt: snapshot.catalogCheckedAt,
          fxRate: 1450,
          onNavigate: () => {},
        }),
      ),
      renderToStaticMarkup(
        React.createElement(GenRankDiscoveries, {
          discoveries,
          weekStart: snapshot.weekStart,
          methodologyVersion: snapshot.methodologyVersion,
          onNavigate: () => {},
        }),
      ),
    ];

    const combined = renderedSections.join('\n');
    for (const banned of BANNED_WORDS) {
      expect(combined).not.toContain(banned);
    }
    for (const bannedClass of BANNED_CLASSES) {
      expect(combined).not.toContain(bannedClass);
    }
    expect(combined).not.toMatch(EMOJI_PATTERN);
    expect(combined).not.toContain('border-l-4');
  });

  it('ReceiptSidebar with empty selection renders empty-state prompt and AI rank-1 fill button', () => {
    const snapshot = loadRealSnapshot();
    const emptyResult = optimizeBundle(
      [],
      baseConstraints,
      DEFAULT_CATALOG,
      snapshot,
    );

    const html = renderToStaticMarkup(
      React.createElement(ReceiptSidebar, {
        result: emptyResult,
        constraints: baseConstraints,
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
        catalogCheckedAt: snapshot.catalogCheckedAt,
        fxRate: 1450,
        checkedSteps: {},
        onToggleStep: () => {},
        onSaveCombo: () => {},
        onCopyLink: () => {},
        actionMessage: null,
        onFillAiRank1: () => {},
        onApplyPreset: () => {},
        onNavigate: () => {},
      }),
    );

    expect(html).toContain('구독을 선택해 주세요');
    expect(html).toContain('AI 1위 조합 채우기');
    expect(html).toContain(
      `측정 주: ${snapshot.weekStart} (GenRank v${snapshot.methodologyVersion})`,
    );
    expect(html).toMatch(/text-\[#A9311D\][^>]*>04 \/ SAVINGS RECEIPT<\/p>/);
    expect(html).not.toMatch(/text-\[var\(--stamp-red\)\][^>]*>04 \/ SAVINGS RECEIPT<\/p>/);
    expect(html).toMatch(/<a[^>]+href="https:\/\/www\.genrank\.com\/ko-kr\/[^"]*"[^>]*>/);
    expect(html).toContain('lg:grid-cols-[410px_minmax(0,1fr)]');

    const sidebarHtml = renderToStaticMarkup(
      React.createElement(ReceiptSidebar, {
        layout: 'sidebar',
        result: emptyResult,
        constraints: baseConstraints,
        weekStart: snapshot.weekStart,
        methodologyVersion: snapshot.methodologyVersion,
        catalogCheckedAt: snapshot.catalogCheckedAt,
        fxRate: 1450,
        checkedSteps: {},
        onToggleStep: () => {},
        onSaveCombo: () => {},
        onCopyLink: () => {},
        actionMessage: null,
        onFillAiRank1: () => {},
        onApplyPreset: () => {},
        onNavigate: () => {},
      }),
    );
    expect(sidebarHtml).not.toContain('lg:grid-cols-[410px_minmax(0,1fr)]');
    expect(sidebarHtml).toContain('space-y-5');
    expect(sidebarHtml).toContain('id="receipt-panel" class="scroll-mt-20 space-y-4"');
  });

  it('SubscriptionPicker renders /brands/:id links and RouteAndSwapPanel supports empty-state AI rank-1 action', () => {
    const snapshot = loadRealSnapshot();
    const flexList = computeFlexibilityScores(
      snapshot,
      baseConstraints,
      DEFAULT_CATALOG,
    );
    const flexMap = new Map(flexList.map((f) => [f.brandId, f]));

    const pickerHtml = renderToStaticMarkup(
      React.createElement(SubscriptionPicker, {
        selectedBrandIds: ['chatgpt'],
        onToggleBrand: () => {},
        constraints: baseConstraints,
        onUpdateConstraints: () => {},
        flexMap,
        activePresetId: null,
        onApplyPreset: () => {},
        onReset: () => {},
        onNavigate: () => {},
      }),
    );
    expect(pickerHtml).toContain('/brands/chatgpt');
    expect(pickerHtml).toContain('hover:text-[#A9311D]');
    expect(pickerHtml).not.toContain('hover:text-[var(--stamp-red)]');
    expect(pickerHtml).not.toMatch(EMOJI_PATTERN);

    const emptyResult = optimizeBundle(
      [],
      baseConstraints,
      DEFAULT_CATALOG,
      snapshot,
    );
    const routesHtml = renderToStaticMarkup(
      React.createElement(RouteAndSwapPanel, {
        result: emptyResult,
        swaps: [],
        onApplySwap: () => {},
        swapAppliedBanner: null,
        onUndoSwap: null,
        onFillAiRank1: () => {},
        onNavigate: () => {},
      }),
    );
    expect(routesHtml).toContain('AI 1위 조합 채우기');
    expect(routesHtml).not.toMatch(EMOJI_PATTERN);
  });

  it('useScrollReveal returns consistent initial revealed=true on both server and client environments', () => {
    function Probe() {
      const ref = useRef<HTMLElement | null>(null);
      const revealed = useScrollReveal(ref);
      return React.createElement(
        'section',
        { ref, 'data-revealed': String(revealed) },
        revealed ? 'visible' : 'hidden',
      );
    }

    // Server-like environment (window is undefined in node)
    const serverHtml = renderToStaticMarkup(React.createElement(Probe));
    expect(serverHtml).toContain('data-revealed="true"');

    // Simulated client initial render (window is defined)
    vi.stubGlobal('window', {
      matchMedia: undefined,
      innerHeight: 900,
    });
    const clientHtml = renderToStaticMarkup(React.createElement(Probe));
    expect(clientHtml).toContain('data-revealed="true"');
  });

  it('theme.css removes glassmorphism classes and backdrop-blur rules', () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), 'src/styles/theme.css'),
      'utf8',
    );
    expect(css).not.toContain('.gogung-glass-card');
    expect(css).not.toContain('.gallery-hover-overlay');
    expect(css).not.toContain('backdrop-filter');
    expect(css).not.toContain('backdrop-blur');
    expect(css).toContain('#efece7');
    expect(css).toContain('#f7f3ec');
    expect(css).toContain('#191715');
    expect(css).toContain('#c43a24');
    expect(css).toContain('#146b4a');
    expect(css).toContain('#9a5200');
  });
});
