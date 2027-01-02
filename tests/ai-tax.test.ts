import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { optimizeBundle } from '../src/engine/optimizer';
import {
  computeAiModelProfiles,
  extractGenRankDiscoveries,
  extractWeeklyMovers,
  formatModelSurfaceLabel,
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
  getDefaultConsensusBrandIds,
  getDynamicAiRank1ByCategory,
} from '../src/engine/aiTax';
import type {
  GenRankCategoryKey,
  SnapshotCategoryData,
  SnapshotData,
  UserConstraints,
} from '../src/engine/types';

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

function makeEmptySnapshot(): SnapshotData {
  const keys: GenRankCategoryKey[] = [
    'software-entertainment-videostreaming',
    'software-entertainment-musicstreaming',
    'content-online',
    'software-ai-assistants',
    'services-subscription',
  ];
  const categories = {} as Record<GenRankCategoryKey, SnapshotCategoryData>;
  for (const key of keys) {
    categories[key] = {
      key,
      nameKo: key,
      rankings: [],
      questionsTotal: 0,
      questions: [],
      graph: { nodes: [], edges: [] },
      matrix: { surfaces: [], rows: [] },
      citations: { answers: 0, domains: [] },
    };
  }
  return {
    weekStart: '2026-12-27',
    methodologyVersion: '7.3',
    generatedAt: '2026-12-30T00:00:00.000Z',
    catalogCheckedAt: '2026-12-30',
    totalQuestions: 0,
    categories,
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

describe('GenRank live AI tax engine', () => {
  it('builds canonical GenRank category, entity, and question URLs', () => {
    expect(genrankCategoryUrl('software-ai-assistants')).toBe(
      'https://www.genrank.com/ko-kr/c/software-ai-assistants',
    );
    expect(genrankEntityUrl('리디셀렉트')).toBe(
      'https://www.genrank.com/ko-kr/e/%EB%A6%AC%EB%94%94%EC%85%80%EB%A0%89%ED%8A%B8',
    );
    expect(genrankQuestionUrl('ai-assistants-best-general')).toBe(
      'https://www.genrank.com/ko-kr/q/ai-assistants-best-general',
    );
  });

  it('derives dynamic AI rank-1 per category and default consensus brands from snapshot', () => {
    const snapshot = loadRealSnapshot();
    expect(getDynamicAiRank1ByCategory(snapshot, DEFAULT_CATALOG)).toEqual({
      ott: 'netflix',
      music: 'spotify',
      reading: 'millie',
      ai: 'chatgpt',
      membership: 'naver-membership',
    });
    expect(getDefaultConsensusBrandIds(snapshot, DEFAULT_CATALOG)).toEqual([
      'chatgpt',
      'netflix',
      'spotify',
      'millie',
    ]);
    expect(getDefaultConsensusBrandIds(null, DEFAULT_CATALOG).length).toBe(4);
  });

  it('computes 7 AI model profiles (consensus + 6 surfaces) with exact consensus AI tax numbers', () => {
    const snapshot = loadRealSnapshot();
    const profiles = computeAiModelProfiles(
      snapshot,
      baseConstraints,
      DEFAULT_CATALOG,
    );

    expect(profiles).toHaveLength(7);
    expect(profiles.map((p) => p.id)).toContain('consensus');

    const consensus = profiles[0];
    expect(consensus.id).toBe('consensus');
    expect(consensus.label).toBe('AI 6개 종합 1위');
    expect(consensus.modelId).toBeNull();
    expect(consensus.brandIds).toEqual([
      'chatgpt',
      'netflix',
      'spotify',
      'millie',
    ]);
    expect(consensus.directTotalKrw).toBe(69200);
    expect(consensus.iosTotalKrw).toBe(73300);
    expect(consensus.optimalResult.optimalTotalKrw).toBe(54600);
    expect(consensus.monthlyAiTaxKrw).toBe(14600);
    expect(consensus.topSwap?.toBrandId).toBe('gemini');
    expect(consensus.afterSwapTotalKrw).toBe(42500);
    expect(consensus.monthlyAiTaxWithSwapKrw).toBe(26700);
    expect(consensus.annualAiTaxWithSwapKrw).toBe(320400);

    const surfaces = profiles.slice(1);
    expect(surfaces).toHaveLength(6);
    for (const surface of surfaces) {
      expect(surface.modelId).toBeTruthy();
      expect(surface.picks.length).toBeGreaterThan(0);
      expect(Number.isFinite(surface.monthlyAiTaxKrw)).toBe(true);
      expect(Number.isFinite(surface.annualAiTaxWithSwapKrw)).toBe(true);
    }
  });

  it('extracts GenRank discovery audit metrics and top model disagreements', () => {
    const snapshot = loadRealSnapshot();
    const discoveries = extractGenRankDiscoveries(
      snapshot,
      baseConstraints,
      DEFAULT_CATALOG,
    );

    expect(discoveries.nonMembershipAudit.totalResponses).toBe(48);
    expect(discoveries.nonMembershipAudit.officialMentions).toBe(7);
    expect(discoveries.nonMembershipAudit.officialRatePct).toBe(14.6);
    expect(discoveries.nonMembershipAudit.sampleQuestionSlugs.length).toBeGreaterThan(0);

    expect(discoveries.globalAudit.hubInMembershipTop25).toBe(0);
    expect(discoveries.globalAudit.unofficialCitationCount).toBe(3);
    expect(discoveries.globalAudit.unofficialDomains).toContain('pickle.plus');

    expect(
      discoveries.modelDisagreements
        .slice(0, 3)
        .map((item) => [item.brandId, item.spreadPctPoint]),
    ).toEqual([
      ['genie', 75],
      ['flo', 71],
      ['wavve', 61],
    ]);
  });

  it('extracts weekly rank movers sorted by absolute delta descending', () => {
    const snapshot = loadRealSnapshot();
    const movers = extractWeeklyMovers(snapshot, DEFAULT_CATALOG);

    expect(movers.length).toBeGreaterThanOrEqual(4);
    expect(movers[0]).toMatchObject({
      brandId: 'yogipass-x',
      previousRank: 16,
      rank: 24,
      delta: -8,
    });
    expect(movers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ brandId: 'coupang-wow', delta: -2 }),
        expect.objectContaining({ brandId: 'spotify', delta: 1 }),
        expect.objectContaining({ brandId: 'claude', delta: 1 }),
        expect.objectContaining({ brandId: 'ridi-select', delta: 1 }),
      ]),
    );
    for (let i = 1; i < movers.length; i++) {
      expect(Math.abs(movers[i - 1].delta)).toBeGreaterThanOrEqual(
        Math.abs(movers[i].delta),
      );
    }
  });

  it('handles unknown surface IDs and empty rankings/matrix snapshots without NaN or throws', () => {
    expect(formatModelSurfaceLabel('openai/gpt-6-luna')).toBe('GPT');
    expect(formatModelSurfaceLabel('anthropic/claude-haiku-5.5')).toBe('Claude');
    expect(formatModelSurfaceLabel('google/gemini-3.5-flash-lite')).toBe('Gemini');
    expect(formatModelSurfaceLabel('serpapi/google-ai-overview')).toBe(
      'Google AI 요약',
    );
    expect(formatModelSurfaceLabel('serpapi/naver-ai-overview')).toBe(
      '네이버 AI 요약',
    );
    expect(formatModelSurfaceLabel('serpapi/naver-ai-mode')).toBe(
      '네이버 AI 모드',
    );
    expect(formatModelSurfaceLabel('vendor/future-model-9')).toBe(
      'future-model-9',
    );

    const empty = makeEmptySnapshot();
    expect(getDynamicAiRank1ByCategory(empty, DEFAULT_CATALOG)).toEqual({});
    expect(extractWeeklyMovers(empty, DEFAULT_CATALOG)).toEqual([]);

    const profiles = computeAiModelProfiles(
      empty,
      baseConstraints,
      DEFAULT_CATALOG,
    );
    expect(profiles).toHaveLength(1);
    expect(profiles[0].label).toBe('AI 종합 1위');
    expect(Number.isFinite(profiles[0].monthlyAiTaxKrw)).toBe(true);
    expect(Number.isFinite(profiles[0].monthlyAiTaxWithSwapKrw)).toBe(true);
    expect(Number.isFinite(profiles[0].annualAiTaxWithSwapKrw)).toBe(true);

    const discoveries = extractGenRankDiscoveries(
      empty,
      baseConstraints,
      DEFAULT_CATALOG,
    );
    expect(discoveries.nonMembershipAudit.totalResponses).toBe(0);
    expect(discoveries.nonMembershipAudit.officialRatePct).toBe(0);
    expect(Number.isNaN(discoveries.nonMembershipAudit.officialRatePct)).toBe(
      false,
    );
    expect(discoveries.modelDisagreements).toEqual([]);

    // Unknown surface ID with zero trials must not throw or yield NaN/Infinity
    const withUnknownSurface = makeEmptySnapshot();
    withUnknownSurface.categories['software-ai-assistants'].matrix = {
      surfaces: ['vendor/future-model-9'],
      rows: [
        {
          id: 'u1',
          slug: 'chatgpt-2',
          name: 'ChatGPT',
          rank: 1,
          cells: [
            { model_id: 'vendor/future-model-9', trials: 0, mentions: 0 },
          ],
          total: { trials: 0, mentions: 0 },
        },
      ],
    };
    const unknownProfiles = computeAiModelProfiles(
      withUnknownSurface,
      baseConstraints,
      DEFAULT_CATALOG,
    );
    expect(unknownProfiles).toHaveLength(1);
    expect(unknownProfiles[0].label).toBe('AI 종합 1위');
    for (const p of unknownProfiles) {
      expect(Number.isFinite(p.directTotalKrw)).toBe(true);
      expect(Number.isFinite(p.monthlyAiTaxKrw)).toBe(true);
    }
    const unknownDiscoveries = extractGenRankDiscoveries(
      withUnknownSurface,
      baseConstraints,
      DEFAULT_CATALOG,
    );
    expect(unknownDiscoveries.modelDisagreements).toEqual([]);

    // Snapshot with 1 active unknown surface updates consensus label to 'AI 1개 종합 1위'
    const withActiveUnknownSurface = makeEmptySnapshot();
    withActiveUnknownSurface.categories['software-ai-assistants'].matrix = {
      surfaces: ['vendor/future-model-9'],
      rows: [
        {
          id: 'u1',
          slug: 'chatgpt-2',
          name: 'ChatGPT',
          rank: 1,
          cells: [
            { model_id: 'vendor/future-model-9', trials: 10, mentions: 5 },
          ],
          total: { trials: 10, mentions: 5 },
        },
      ],
    };
    const activeUnknownProfiles = computeAiModelProfiles(
      withActiveUnknownSurface,
      baseConstraints,
      DEFAULT_CATALOG,
    );
    expect(activeUnknownProfiles).toHaveLength(2);
    expect(activeUnknownProfiles[0].label).toBe('AI 1개 종합 1위');
    expect(activeUnknownProfiles[1].label).toBe('future-model-9');
  });

  it('uses directTotalKrw when snapshot is absent in optimizeBundle, and dynamic rank-1 when provided', () => {
    const snapshot = loadRealSnapshot();

    const withoutSnapshot = optimizeBundle(
      ['spotify'],
      baseConstraints,
      DEFAULT_CATALOG,
    );
    expect(withoutSnapshot.directTotalKrw).toBe(11900);
    expect(withoutSnapshot.aiRank1TotalKrw).toBe(11900);

    const ridiWithoutSnapshot = optimizeBundle(
      ['ridi-select'],
      baseConstraints,
      DEFAULT_CATALOG,
    );
    expect(ridiWithoutSnapshot.directTotalKrw).toBe(4900);
    expect(ridiWithoutSnapshot.aiRank1TotalKrw).toBe(4900);

    const ridiWithSnapshot = optimizeBundle(
      ['ridi-select'],
      baseConstraints,
      DEFAULT_CATALOG,
      snapshot,
    );
    expect(ridiWithSnapshot.directTotalKrw).toBe(4900);
    expect(ridiWithSnapshot.aiRank1TotalKrw).toBe(11900);
  });
});
