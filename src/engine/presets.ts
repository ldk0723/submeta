import type {
  CatalogLedger,
  PresetDef,
  SnapshotData,
  SnapshotQuestion,
  SnapshotQuestionMentions,
} from './types';

/** 앱 이름으로 추천받지만 결제는 다른 상품으로 하는 구독. */
const PAID_AS: Record<string, string> = {
  'youtube-music': 'youtube-premium',
  'coupang-play': 'coupang-wow',
};

/** 배달앱으로 추천받지만 구독료는 그 앱의 멤버십으로 내는 경우(GenRank 이름 기준). */
export const MEMBERSHIP_OF_APP: Record<string, { brandId: string; name: string }> = {
  쿠팡이츠: { brandId: 'coupang-wow', name: '쿠팡이츠' },
  배달의민족: { brandId: 'baemin-club', name: '배달의민족' },
  요기요: { brandId: 'yogipass-x', name: '요기요' },
};

export interface PresetEvidence {
  brandId: string;
  /** GenRank 답변에 나온 이름이 결제 상품과 다를 때의 원래 이름 */
  mentionedAs?: string;
  questionSlug: string;
  questionText: string;
  mentions: number;
  trials: number;
}

export interface ResolvedPreset extends PresetDef {
  /** 비어 있으면 통계를 못 받아 원장에 저장된 조합을 쓴 것이다. */
  evidence: PresetEvidence[];
}

interface ResultsCell {
  entity_id: string;
  model_id: string;
  trials: number;
  mentions: number;
  mean_rank: number | null;
}

/** GenRank `/questions/{slug}/results`의 최근 4주 집계를 구독별 언급 횟수로 합친다. */
export function summarizeQuestionMentions(
  results: {
    entities?: Array<{ id: string; slug: string }>;
    cells_4w?: { from_week: string; to_week: string; cells?: ResultsCell[] };
  },
  limit = 12,
): SnapshotQuestionMentions | null {
  const cells = results.cells_4w?.cells ?? [];
  if (!results.cells_4w || cells.length === 0) return null;

  const slugById = new Map((results.entities ?? []).map((e) => [e.id, e.slug]));
  const trialsByModel = new Map<string, number>();
  const totals = new Map<string, { mentions: number; rankSum: number }>();
  for (const cell of cells) {
    trialsByModel.set(
      cell.model_id,
      Math.max(trialsByModel.get(cell.model_id) ?? 0, cell.trials),
    );
    const slug = slugById.get(cell.entity_id);
    if (!slug || cell.mentions <= 0) continue;
    const total = totals.get(slug) ?? { mentions: 0, rankSum: 0 };
    total.mentions += cell.mentions;
    total.rankSum += (cell.mean_rank ?? 0) * cell.mentions;
    totals.set(slug, total);
  }

  return {
    fromWeek: results.cells_4w.from_week,
    toWeek: results.cells_4w.to_week,
    trials: [...trialsByModel.values()].reduce((sum, n) => sum + n, 0),
    brands: [...totals]
      .map(([slug, total]) => ({
        slug,
        mentions: total.mentions,
        meanRank: Math.round((total.rankSum / total.mentions) * 100) / 100,
      }))
      .sort((a, b) => b.mentions - a.mentions || a.meanRank - b.meanRank)
      .slice(0, limit),
  };
}

export function getPresetQuestionSlugs(catalog: CatalogLedger): string[] {
  return [
    ...new Set(catalog.presets.flatMap((p) => p.picks.map((pick) => pick.question))),
  ];
}

/** 조합마다 정해 둔 질문에서, 답변에 가장 많이 나온 구독을 순서대로 담는다. */
export function resolvePreset(
  preset: PresetDef,
  snapshot: SnapshotData | null,
  catalog: CatalogLedger,
): ResolvedPreset {
  const fallback: ResolvedPreset = { ...preset, evidence: [] };
  if (!snapshot) return fallback;

  const questions = new Map<string, SnapshotQuestion>(
    Object.values(snapshot.categories).flatMap((category) =>
      (category?.questions ?? []).map((q) => [q.slug, q] as const),
    ),
  );
  const hasStudentPrice = (brandId: string) =>
    catalog.offers.some((o) => o.requiresStudent && o.covers.includes(brandId));

  const evidence: PresetEvidence[] = [];
  for (const pick of preset.picks) {
    const question = questions.get(pick.question);
    if (!question?.mentions4w) return fallback;
    let taken = 0;
    for (const row of question.mentions4w.brands) {
      if (taken === pick.take) break;
      const app = MEMBERSHIP_OF_APP[row.slug];
      const mentioned = catalog.brands.find((b) => b.genrankSlug === row.slug);
      const brandId = app?.brandId ?? (mentioned && (PAID_AS[mentioned.id] ?? mentioned.id));
      if (!brandId) continue;
      if (pick.studentPriceOnly && !hasStudentPrice(brandId)) continue;
      if (evidence.some((e) => e.brandId === brandId)) continue;
      evidence.push({
        brandId,
        ...(brandId !== mentioned?.id ? { mentionedAs: app?.name ?? mentioned?.name } : {}),
        questionSlug: question.slug,
        questionText: question.text,
        mentions: row.mentions,
        trials: question.mentions4w.trials,
      });
      taken += 1;
    }
    if (taken < pick.take) return fallback;
  }
  return { ...preset, brandIds: evidence.map((e) => e.brandId), evidence };
}

export function resolvePresets(
  snapshot: SnapshotData | null,
  catalog: CatalogLedger,
): ResolvedPreset[] {
  return catalog.presets.map((preset) => resolvePreset(preset, snapshot, catalog));
}

/** 첫 화면에 미리 담아 두는 조합. 원장의 첫 번째 조합이다. */
export function getDefaultBrandIds(
  snapshot: SnapshotData | null,
  catalog: CatalogLedger,
): string[] {
  const [first] = catalog.presets;
  return first ? resolvePreset(first, snapshot, catalog).brandIds : [];
}
