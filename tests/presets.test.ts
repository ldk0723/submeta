import { describe, expect, it } from 'vitest';
import snapshotJson from '../data/snapshot.json';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import {
  getDefaultBrandIds,
  resolvePreset,
  resolvePresets,
  summarizeQuestionMentions,
} from '../src/engine/presets';
import type { PresetDef, SnapshotData } from '../src/engine/types';

const snapshot = snapshotJson as unknown as SnapshotData;
const preset = (id: string) =>
  DEFAULT_CATALOG.presets.find((p) => p.id === id) as PresetDef;

describe('GenRank 질문별 추천 조합', () => {
  it('최근 4주 모델별 집계를 구독별 언급 횟수로 합치고 많이 나온 순서로 정렬한다', () => {
    const summary = summarizeQuestionMentions({
      entities: [
        { id: 'a', slug: 'tving' },
        { id: 'b', slug: '넷플릭스' },
      ],
      cells_4w: {
        from_week: '2026-12-06',
        to_week: '2026-12-27',
        cells: [
          { entity_id: 'a', model_id: 'm1', trials: 4, mentions: 4, mean_rank: 1 },
          { entity_id: 'a', model_id: 'm2', trials: 4, mentions: 2, mean_rank: 4 },
          { entity_id: 'b', model_id: 'm1', trials: 4, mentions: 3, mean_rank: 2 },
        ],
      },
    });
    expect(summary).toEqual({
      fromWeek: '2026-12-06',
      toWeek: '2026-12-27',
      trials: 8,
      brands: [
        { slug: 'tving', mentions: 6, meanRank: 2 },
        { slug: '넷플릭스', mentions: 3, meanRank: 2 },
      ],
    });
    expect(summarizeQuestionMentions({})).toBeNull();
  });

  it('모든 조합이 현재 스냅샷 통계로 만들어지고, 저장값과 같다', () => {
    for (const resolved of resolvePresets(snapshot, DEFAULT_CATALOG)) {
      expect(resolved.evidence.length, resolved.id).toBe(resolved.brandIds.length);
      expect(resolved.brandIds, resolved.id).toEqual(preset(resolved.id).brandIds);
      for (const item of resolved.evidence) expect(item.trials).toBe(24);
    }
    expect(getDefaultBrandIds(snapshot, DEFAULT_CATALOG)).toEqual([
      'netflix',
      'youtube-premium',
      'naver-membership',
      'chatgpt',
    ]);
  });

  it('통계가 바뀌면 조합도 바뀌고, 결제 상품이 다른 앱은 원래 이름을 남긴다', () => {
    const changed = structuredClone(snapshot);
    for (const category of Object.values(changed.categories)) {
      for (const question of category.questions) {
        if (question.slug === 'entertainment-videostreaming-best-general-2') {
          question.mentions4w!.brands = [
            { slug: 'wavve', mentions: 20, meanRank: 1 },
            { slug: '쿠팡플레이', mentions: 19, meanRank: 1 },
          ];
        }
      }
    }
    const sports = resolvePreset(preset('sports'), changed, DEFAULT_CATALOG);
    expect(sports.brandIds).toEqual(['wavve', 'coupang-wow']);
    expect(sports.evidence[1].mentionedAs).toBe('쿠팡플레이');
  });

  it('대학생 조합은 공식 학생 할인이 있는 구독만 담는다', () => {
    const student = resolvePreset(preset('student'), snapshot, DEFAULT_CATALOG);
    for (const id of student.brandIds) {
      expect(
        DEFAULT_CATALOG.offers.some((o) => o.requiresStudent && o.covers.includes(id)),
      ).toBe(true);
    }
  });

  it('통계를 못 받으면 저장된 조합을 쓰고 근거를 지어내지 않는다', () => {
    const fallback = resolvePreset(preset('basic'), null, DEFAULT_CATALOG);
    expect(fallback.brandIds).toEqual(preset('basic').brandIds);
    expect(fallback.evidence).toEqual([]);
  });
});
