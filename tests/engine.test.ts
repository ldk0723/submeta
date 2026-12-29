import { describe, it, expect } from 'vitest';
import { optimizeBundle } from '../src/engine/optimizer';
import { findSwapSuggestions } from '../src/engine/swap';
import { computeFlexibilityScores } from '../src/engine/flexibility';
import {
  auditQuestionResults,
  auditUnofficialCitations,
} from '../src/engine/audit';
import type { SnapshotData, UserConstraints } from '../src/engine/types';

const baseConstraints: UserConstraints = {
  carrier: 'MVNO',
  allowAds: true,
  allowContract: false,
  allowAnnual: false,
  isStudent: false,
  ownedMemberships: [],
  referenceDate: '2026-12-28',
  fxRate: 1450,
  uplusVip: false,
};

function makeMockSnapshot(): SnapshotData {
  const aiNodes = [
    { id: 'uuid-chatgpt', slug: 'chatgpt-2', name: 'ChatGPT', rank: 1, answers: 119 },
    { id: 'uuid-claude', slug: 'claude-2', name: 'Claude', rank: 2, answers: 105 },
    { id: 'uuid-gemini', slug: 'google-gemini', name: 'Google Gemini', rank: 3, answers: 82 },
    { id: 'uuid-perplexity', slug: 'perplexity-ai', name: 'Perplexity AI', rank: 4, answers: 86 },
  ];
  const makeCells = (supportCount: number) =>
    Array.from({ length: 6 }, (_, i) => ({
      model_id: `model-${i + 1}`,
      trials: 10,
      mentions: i < supportCount ? 8 : 0,
    }));

  return {
    weekStart: '2026-12-27',
    methodologyVersion: '7.3',
    generatedAt: '2026-12-29T00:00:00.000Z',
    catalogCheckedAt: '2026-12-28',
    totalQuestions: 30,
    categories: {
      'software-ai-assistants': {
        key: 'software-ai-assistants',
        nameKo: 'AI 어시스턴트 및 챗봇',
        rankings: [
          { id: 'uuid-chatgpt', slug: 'chatgpt-2', name: 'ChatGPT', rank: 1, score: 400, previous_rank: 1 },
          { id: 'uuid-claude', slug: 'claude-2', name: 'Claude', rank: 2, score: 350, previous_rank: 2 },
          { id: 'uuid-gemini', slug: 'google-gemini', name: 'Google Gemini', rank: 3, score: 270, previous_rank: 2 },
          { id: 'uuid-perplexity', slug: 'perplexity-ai', name: 'Perplexity AI', rank: 4, score: 268, previous_rank: 4 },
        ],
        questionsTotal: 7,
        questions: [],
        graph: {
          nodes: aiNodes,
          edges: [
            { a: 'uuid-chatgpt', b: 'uuid-gemini', answers: 82, questions: 6, surfaces: 6 },
            { a: 'uuid-chatgpt', b: 'uuid-claude', answers: 101, questions: 6, surfaces: 6 },
            { a: 'uuid-chatgpt', b: 'uuid-perplexity', answers: 10, questions: 1, surfaces: 2 },
          ],
        },
        matrix: {
          surfaces: ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'],
          rows: [
            { id: 'uuid-chatgpt', slug: 'chatgpt-2', name: 'ChatGPT', rank: 1, cells: makeCells(6), total: { trials: 60, mentions: 48 } },
            { id: 'uuid-claude', slug: 'claude-2', name: 'Claude', rank: 2, cells: makeCells(6), total: { trials: 60, mentions: 48 } },
            { id: 'uuid-gemini', slug: 'google-gemini', name: 'Google Gemini', rank: 3, cells: makeCells(5), total: { trials: 60, mentions: 40 } },
            { id: 'uuid-perplexity', slug: 'perplexity-ai', name: 'Perplexity AI', rank: 4, cells: makeCells(5), total: { trials: 60, mentions: 40 } },
          ],
        },
        citations: { answers: 7, domains: [] },
      },
      'software-entertainment-videostreaming': {
        key: 'software-entertainment-videostreaming',
        nameKo: '영상 스트리밍 앱',
        rankings: [
          { id: 'ott-1', slug: '넷플릭스', name: '넷플릭스', rank: 1, score: 437, previous_rank: 1 },
          { id: 'ott-2', slug: 'tving', name: 'TVING', rank: 2, score: 387, previous_rank: 2 },
        ],
        questionsTotal: 7,
        questions: [],
        graph: { nodes: [], edges: [] },
        matrix: { surfaces: [], rows: [] },
        citations: {
          answers: 7,
          domains: [
            { domain: 'pickle.plus', type: 'other', responses: 3, questions: 2, models: 2, urls: [] },
            { domain: 'blog.naver.com', type: 'portal', responses: 10, questions: 7, models: 3, urls: [] },
          ],
        },
      },
      'software-entertainment-musicstreaming': {
        key: 'software-entertainment-musicstreaming',
        nameKo: '음악 스트리밍 앱',
        rankings: [
          { id: 'm-1', slug: 'spotify-2', name: 'Spotify', rank: 1, score: 378, previous_rank: 2 },
          { id: 'm-11', slug: '유튜브-프리미엄', name: '유튜브 프리미엄', rank: 11, score: 50, previous_rank: 11 },
        ],
        questionsTotal: 6,
        questions: [],
        graph: { nodes: [], edges: [] },
        matrix: { surfaces: [], rows: [] },
        citations: { answers: 6, domains: [] },
      },
      'content-online': {
        key: 'content-online',
        nameKo: '콘텐츠 플랫폼',
        rankings: [
          { id: 'r-1', slug: '밀리의-서재', name: '밀리의 서재', rank: 1, score: 177, previous_rank: 1 },
          { id: 'r-2', slug: '윌라', name: '윌라', rank: 2, score: 123, previous_rank: 2 },
        ],
        questionsTotal: 5,
        questions: [],
        graph: { nodes: [], edges: [] },
        matrix: { surfaces: [], rows: [] },
        citations: { answers: 5, domains: [] },
      },
      'services-subscription': {
        key: 'services-subscription',
        nameKo: '멤버십 및 구독 박스',
        rankings: [
          { id: 's-1', slug: '필리', name: '필리', rank: 1, score: 82, previous_rank: 3 },
          { id: 's-2', slug: '네이버-플러스', name: '네이버 플러스', rank: 2, score: 78, previous_rank: 2 },
          { id: 's-3', slug: '쿠팡-와우', name: '쿠팡 와우', rank: 3, score: 75, previous_rank: 1 },
        ],
        questionsTotal: 5,
        questions: [],
        graph: { nodes: [], edges: [] },
        matrix: { surfaces: [], rows: [] },
        citations: { answers: 5, domains: [] },
      },
    },
    globalAudit: {
      totalAuditedResponses: 0,
      officialRouteMentions: 0,
      officialRouteRatePct: 0,
      priceMentions: 0,
      priceMentionRatePct: 0,
      inAppWarningMentions: 0,
      inAppWarningRatePct: 0,
      unofficialCitationCount: 0,
      unofficialDomains: [],
      hubInMembershipTop25: 0,
    },
  };
}

describe('optimizer engine', () => {
  it('finds Udok AI Pro + YouTube bundle and applies U+ VIP discount', () => {
    const res = optimizeBundle(['gemini', 'youtube-premium'], baseConstraints);
    expect(res.directTotalKrw).toBe(43900);
    expect(res.optimalTotalKrw).toBe(29000);
    expect(res.chosenOffers[0]?.offer.id).toBe('udok-ai-pro-yt');

    const vipRes = optimizeBundle(['gemini', 'youtube-premium'], {
      ...baseConstraints,
      carrier: 'LGU',
      uplusVip: true,
    });
    expect(vipRes.optimalTotalKrw).toBe(25000);
  });

  it('blocks Naver double-free slot for netflix + spotify and unlocks +5,900 add-on', () => {
    const res = optimizeBundle(['netflix', 'spotify'], baseConstraints);
    expect(res.optimalTotalKrw).toBe(10800);
    const ids = res.chosenOffers.map((c) => c.offer.id).sort();
    expect(ids).toEqual(['naver-netflix-ad-monthly', 'naver-spotify-addon']);
  });

  it('excludes ad tiers when allowAds is false while keeping Naver Netflix Standard upgrade', () => {
    const res = optimizeBundle(['netflix'], {
      ...baseConstraints,
      allowAds: false,
    });
    expect(res.optimalTotalKrw).toBe(11400);
    expect(res.chosenOffers[0]?.offer.id).toBe('naver-netflix-std-monthly');
  });

  it('respects allowContract and isStudent constraints', () => {
    const noContract = optimizeBundle(['netflix', 'youtube-premium'], {
      ...baseConstraints,
      allowContract: false,
    });
    expect(
      noContract.chosenOffers.some((c) => c.offer.id === 'udok-double-contract'),
    ).toBe(false);

    const withContract = optimizeBundle(['netflix', 'youtube-premium'], {
      ...baseConstraints,
      allowContract: true,
    });
    expect(withContract.optimalTotalKrw).toBeLessThanOrEqual(18900);

    const student = optimizeBundle(['gemini', 'spotify'], {
      ...baseConstraints,
      isStudent: true,
    });
    expect(student.optimalTotalKrw).toBe(12200); // student-gemini-pro 7300 + naver-spotify-slot-monthly 4900
  });

  it('drops expired promotions by referenceDate and recalculates dynamic FX prices', () => {
    const beforeExpiry = optimizeBundle(['wavve'], {
      ...baseConstraints,
      allowAnnual: true,
      referenceDate: '2026-12-28',
    });
    expect(beforeExpiry.optimalTotalKrw).toBe(5500); // direct-wavve-ad cheaper than 6417

    const noAdsBeforeExpiry = optimizeBundle(['wavve'], {
      ...baseConstraints,
      allowAds: false,
      allowAnnual: true,
      referenceDate: '2026-12-28',
    });
    expect(noAdsBeforeExpiry.optimalTotalKrw).toBe(6417);
    expect(noAdsBeforeExpiry.expiringSoonOffers.length).toBeGreaterThan(0);

    const noAdsAfterExpiry = optimizeBundle(['wavve'], {
      ...baseConstraints,
      allowAds: false,
      allowAnnual: true,
      referenceDate: '2027-01-05',
    });
    expect(noAdsAfterExpiry.optimalTotalKrw).toBe(9083);

    const fxRes = optimizeBundle(['chatgpt'], {
      ...baseConstraints,
      fxRate: 1500,
    });
    expect(fxRes.optimalTotalKrw).toBe(33000);
  });

  it('generates YouTube Premium Lite tip when paired with another music service', () => {
    const res = optimizeBundle(['youtube-premium', 'spotify'], baseConstraints);
    expect(res.youtubeLiteTip?.suggestedPriceKrw).toBe(8500);

    const ktRes = optimizeBundle(['youtube-premium', 'spotify'], {
      ...baseConstraints,
      carrier: 'KT',
    });
    expect(ktRes.youtubeLiteTip?.suggestedPriceKrw).toBe(8000);
  });

  it('credits owned Naver membership cleanly when selected', () => {
    const res = optimizeBundle(['netflix'], {
      ...baseConstraints,
      ownedMemberships: ['naver-membership'],
    });
    expect(res.optimalTotalKrw).toBe(0);
  });
});

describe('swap, flexibility, and audit engines', () => {
  it('resolves /graph UUID edges and attaches /matrix 6-model support counts', () => {
    const snapshot = makeMockSnapshot();
    const swaps = findSwapSuggestions(
      ['chatgpt', 'youtube-premium'],
      baseConstraints,
      snapshot,
    );
    expect(swaps.length).toBeGreaterThan(0);
    const top = swaps[0];
    expect(top.fromBrandId).toBe('chatgpt');
    expect(top.toBrandId).toBe('gemini');
    expect(top.fromModelSupport).toBe(6);
    expect(top.toModelSupport).toBe(5);
    expect(top.extraSavingsKrw).toBeGreaterThan(0);
    expect(top.nextBrandIds).toContain('gemini');
  });

  it('computes 5-axis flexibility scores and detects AI rank vs flexibility inversion', () => {
    const snapshot = makeMockSnapshot();
    const scores = computeFlexibilityScores(snapshot, baseConstraints);
    const chatgpt = scores.find((s) => s.brandId === 'chatgpt');
    const gemini = scores.find((s) => s.brandId === 'gemini');
    expect(chatgpt).toBeDefined();
    expect(gemini).toBeDefined();
    expect(gemini!.totalScore).toBeGreaterThan(chatgpt!.totalScore);
    expect(['C', 'D']).toContain(chatgpt!.grade);
    expect(['S', 'A']).toContain(gemini!.grade);
    expect(gemini!.isInversionHighlight).toBe(true);
  });

  it('audits /results response_text counts and unofficial citations without keeping full text', () => {
    const longText =
      '추천 서비스는 월 14,900원이며 iOS 인앱 결제 수수료를 피해 웹 결제가 유리합니다. 유독 결합도 가능합니다. ' +
      '가'.repeat(200);
    const summary = auditQuestionResults([
      { model_id: 'm1', response_text: longText },
      { model_id: 'm2', response_text: '단순 브랜드 추천만 제공합니다.' },
    ]);
    expect(summary.totalResponses).toBe(2);
    expect(summary.officialRouteMentions).toBe(1);
    expect(summary.officialRouteRatePct).toBe(50);
    expect(summary.priceMentions).toBe(1);
    expect(summary.inAppWarningMentions).toBe(1);
    expect(summary.sampleExcerpt && summary.sampleExcerpt.length).toBeLessThanOrEqual(100);

    const citationAudit = auditUnofficialCitations(makeMockSnapshot());
    expect(citationAudit.unofficialCount).toBe(3);
    expect(citationAudit.domains).toContain('pickle.plus');
    expect(citationAudit.hubInTop25).toBe(0);
  });
});
