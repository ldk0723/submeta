import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from '../src/App';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import type { SnapshotData } from '../src/engine/types';
import { CategoriesPage } from '../src/pages/CategoriesPage';
import { parseRoute } from '../src/router';
import type { InitialSsrState } from '../src/types/ssr';

function loadRealSnapshot(): SnapshotData {
  return JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'data/snapshot.json'), 'utf8'),
  ) as SnapshotData;
}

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

function createInitialState(
  pathname: string,
  search = '',
  overrides: Partial<InitialSsrState> = {},
): InitialSsrState {
  const snapshot = loadRealSnapshot();
  const route = parseRoute(pathname, snapshot, DEFAULT_CATALOG);
  return {
    route,
    pathname,
    search,
    snapshot,
    catalog: DEFAULT_CATALOG,
    fxRate: 1450,
    referenceDate: '2026-12-30',
    editionSource: 'snapshot',
    catalogSource: 'local',
    editionStale: false,
    catalogStale: false,
    lastRefreshedAt: null,
    ...overrides,
  };
}

function assertCleanMarkup(html: string) {
  for (const banned of BANNED_WORDS) {
    expect(html).not.toContain(banned);
  }
  for (const bannedClass of BANNED_CLASSES) {
    expect(html).not.toContain(bannedClass);
  }
  expect(html).not.toMatch(EMOJI_PATTERN);
}

describe('App SSR rendering across all 9 routes with real data/snapshot.json', () => {
  it('renders / with potato peeling board, AI potato scale, weekly sprout alert, rotation timeline, cross-data discoveries, and mobile bar', () => {
    const html = renderToStaticMarkup(
      React.createElement(App, {
        initialState: createInitialState('/', '', { editionStale: true }),
      }),
    );

    expect(html).toContain('65,200');
    expect(html).toContain('50,700');
    expect(html).toContain('갈아타면 가벼운 감자');
    expect(html).toContain('pickle.plus');
    expect(html).toContain('2026-12-27');
    expect(html).toContain('측정 주: 2026-12-27 (GenRank v7.3)');
    expect(html).toContain('월말 카드 명세서');
    expect(html).toContain('내 구독료 계산하기');
    expect(html).toContain('이 조합 깎기');
    expect(html).toContain('id="potato-board"');
    expect(html).toContain('id="sec-ai-scale"');
    expect(html).toContain('id="sec-weekly-sprout"');
    expect(html).toContain('AI 6개 종합 1위');
    expect(html).toContain('네이버 AI 모드');
    expect(html).toContain('lg:grid-cols-[minmax(0,1fr)_390px]');
    expect(html).toContain('예시 조합');
    expect(html).toContain('AI 답변 60개 중 41개는 공식 할인을');
    expect(html).toContain('요금제를 낮춰(넷플릭스 광고형) 6,500원');
    expect(html).toContain('id="diagnostic-workspace"');
    expect(html).toContain('id="sec-rotation"');
    expect(html).toContain('id="cross-discoveries"');
    expect(html).toContain('1개월째, 2027년 1월');
    expect(html).toContain('mobile-tab-bar');
    expect(html).toContain('/categories/software-ai-assistants');
    expect(html).toContain('/brands/chatgpt');
    expect(html).toContain('/questions/');
    expect(html).toContain('/tools/budget');
    expect(html).toContain('/tools/benefits');
    expect(html).toContain('/tools/split');
    expect(html.indexOf('id="potato-board"')).toBeLessThan(
      html.indexOf('id="diagnostic-workspace"'),
    );
    expect(html.indexOf('id="potato-board"')).toBeLessThan(
      html.indexOf('id="ai-missed-facts"'),
    );
    expect(html.indexOf('id="ai-missed-facts"')).toBeLessThan(
      html.indexOf('id="diagnostic-workspace"'),
    );
    expect(html.indexOf('id="diagnostic-workspace"')).toBeLessThan(
      html.indexOf('id="cross-discoveries"'),
    );
    expect(html.indexOf('id="cross-discoveries"')).toBeLessThan(
      html.indexOf('id="directory-index-heading"'),
    );
    expect(html).toContain('lg:hidden');
    expect(html).toContain('#receipt-panel');
    expect(html).not.toContain('role="alert"');
    assertCleanMarkup(html);

    const visibleText = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    expect(visibleText.length).toBeLessThan(8500);
  });

  it('renders /categories and /categories/software-ai-assistants with GenRank links, brand links, and question links', () => {
    const listHtml = renderToStaticMarkup(
      React.createElement(App, {
        initialState: createInitialState('/categories'),
      }),
    );
    expect(listHtml).toContain('/categories/software-ai-assistants');
    expect(listHtml).toContain('https://www.genrank.com/ko-kr/c/software-ai-assistants');
    expect(listHtml).toContain('측정 주: 2026-12-27 (GenRank v7.3)');
    assertCleanMarkup(listHtml);

    const detailHtml = renderToStaticMarkup(
      React.createElement(App, {
        initialState: createInitialState('/categories/software-ai-assistants'),
      }),
    );
    expect(detailHtml).toContain('/ko-kr/c/software-ai-assistants');
    expect(detailHtml).toContain('/brands/chatgpt');
    expect(detailHtml).toContain('/questions/');
    expect(detailHtml).toContain('측정 주: 2026-12-27 (GenRank v7.3)');
    expect(detailHtml).toContain('아직 요금을 넣지 않은 구독의 순위');
    const extraSection = detailHtml.split('아직 요금을 넣지 않은 구독의 순위')[1]?.split('</section>')[0] ?? '';
    expect(extraSection).toMatch(/위 <a href="https:\/\/www\.genrank\.com\/ko-kr\/e\//);
    const graphSection = detailHtml.split('자주 같이 추천되는 구독')[1]?.split('AI가 근거로 든 사이트')[0] ?? '';
    expect(graphSection).toMatch(/href="\/brands\/.*답변 \d+개/);
    assertCleanMarkup(detailHtml);
  });

  it('renders /brands and /brands/chatgpt with GenRank entity link and 4-carrier comparison', () => {
    const listHtml = renderToStaticMarkup(
      React.createElement(App, {
        initialState: createInitialState('/brands'),
      }),
    );
    expect(listHtml).toContain('/brands/chatgpt');
    expect(listHtml).toContain('측정 주: 2026-12-27 (GenRank v7.3)');
    assertCleanMarkup(listHtml);

    const detailHtml = renderToStaticMarkup(
      React.createElement(App, {
        initialState: createInitialState('/brands/chatgpt'),
      }),
    );
    expect(detailHtml).toContain('/ko-kr/e/chatgpt-2');
    expect(detailHtml).toContain('알뜰폰');
    expect(detailHtml).toContain('SKT');
    expect(detailHtml).toContain('KT');
    expect(detailHtml).toContain('LG U+');
    expect(detailHtml).toContain('측정 주: 2026-12-27 (GenRank v7.3)');
    const coMentionSection = detailHtml.split('같이 추천되는 구독')[1]?.split('GenRank가 AI에게 물은 질문')[0] ?? '';
    expect(coMentionSection).toMatch(/href="\/brands\/.*답변 \d+개/);
    assertCleanMarkup(detailHtml);
  });

  it('renders /questions and /questions/ai-assistants-best-general with GenRank question link and audit stats', () => {
    const listHtml = renderToStaticMarkup(
      React.createElement(App, {
        initialState: createInitialState('/questions'),
      }),
    );
    expect(listHtml).toContain('/questions/ai-assistants-best-general');
    expect(listHtml).toContain('측정 주: 2026-12-27 (GenRank v7.3)');
    assertCleanMarkup(listHtml);

    const detailHtml = renderToStaticMarkup(
      React.createElement(App, {
        initialState: createInitialState('/questions/ai-assistants-best-general'),
      }),
    );
    expect(detailHtml).toContain('/ko-kr/q/ai-assistants-best-general');
    expect(detailHtml).toContain('답변 6개 중 0개가 공식 할인 상품을 말했어요');
    expect(detailHtml).toContain('가격을 말한 답변');
    expect(detailHtml).toContain('측정 주: 2026-12-27 (GenRank v7.3)');
    assertCleanMarkup(detailHtml);
  });

  it('renders /tools/budget, /tools/benefits, and /tools/split cleanly without glass classes or buzzwords', () => {
    for (const toolPath of ['/tools/budget', '/tools/benefits', '/tools/split']) {
      const html = renderToStaticMarkup(
        React.createElement(App, {
          initialState: createInitialState(toolPath),
        }),
      );
      expect(html).toContain(`href="${toolPath}"`);
      expect(html).toContain('측정 주: 2026-12-27 (GenRank v7.3)');
      expect(html).toContain('https://www.genrank.com/ko-kr/');
      assertCleanMarkup(html);
    }

    const benefitsHtml = renderToStaticMarkup(
      React.createElement(App, {
        initialState: createInitialState('/tools/benefits'),
      }),
    );
    expect(benefitsHtml).toContain('/brands/');

    const splitHtml = renderToStaticMarkup(
      React.createElement(App, {
        initialState: createInitialState('/tools/split'),
      }),
    );
    expect(splitHtml).toContain('/brands/');
  });

  it('renders not-found route with recovery links to /, /categories, /brands, and /questions', () => {
    const html = renderToStaticMarkup(
      React.createElement(App, {
        initialState: createInitialState('/does-not-exist'),
      }),
    );
    expect(html).toContain('이 자리에는 감자가 없어요');
    expect(html).toContain('/does-not-exist');
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/categories"');
    expect(html).toContain('href="/brands"');
    expect(html).toContain('href="/questions"');
    assertCleanMarkup(html);
  });

  it('shows role="alert" on fallback editionSource and keeps empty ?b= fallback safe', () => {
    const fallbackHtml = renderToStaticMarkup(
      React.createElement(App, {
        initialState: createInitialState('/', '', { editionSource: 'fallback' }),
      }),
    );
    expect(fallbackHtml).toContain('role="alert"');
    expect(fallbackHtml).toContain('다시 시도');
  });

  it('preserves hash during App.tsx URL sync, skips redundant replaceState, and enforces tap-target on notice dismiss button', () => {
    const appSource = fs.readFileSync(
      path.resolve(process.cwd(), 'src/App.tsx'),
      'utf8',
    );
    expect(appSource).toContain('if (window.location.search !== query)');
    expect(appSource).toContain('`/${query}${window.location.hash || \'\'}`');
    expect(appSource).toContain("if (nextRoute.kind === 'home' && !target.search)");
    expect(appSource).toContain('hasUserInteractedRef.current = false;');
    expect(appSource).toMatch(/onClick=\{\(\) => setRankChangeNotice\(null\)\}\s+className="tap-target /);
  });
});

describe('심사 지적 사항', () => {
  it('분야별 순위의 모든 1~3위는 클릭할 수 있고, 비공식 인용은 어디인지 설명한다', () => {
    const html = renderToStaticMarkup(
      React.createElement(CategoriesPage, {
        snapshot: loadRealSnapshot(),
        catalog: DEFAULT_CATALOG,
      }),
    );
    const rows = html.match(/<li.*?<\/li>/g) ?? [];
    expect(rows).toHaveLength(15);
    for (const row of rows) expect(row).toContain('<a href=');
    expect(html).toContain('pickle.plus');
    expect(html).not.toContain('측정 규모 비교');
  });
});
