import { useMemo, useState } from 'react';
import { CATEGORY_META } from '../engine/catalog';
import type {
  FlexibilityScore,
  GenRankCategoryKey,
  SnapshotData,
} from '../engine/types';

interface FlexibilityAuditTabProps {
  snapshot: SnapshotData | null;
  flexibilityScores: FlexibilityScore[];
  selectedBrandIds: string[];
  onAddBrandToReceipt: (brandId: string) => void;
}

const CAT_OPTIONS: Array<{ key: GenRankCategoryKey; label: string }> = [
  { key: 'software-ai-assistants', label: 'AI 어시스턴트 및 챗봇' },
  { key: 'software-entertainment-videostreaming', label: '영상 스트리밍 앱' },
  { key: 'software-entertainment-musicstreaming', label: '음악 스트리밍 앱' },
  { key: 'content-online', label: '콘텐츠 플랫폼' },
  { key: 'services-subscription', label: '멤버십 및 구독 박스' },
];

function meterBar(score: number, max: number): string {
  const filled = Math.max(0, Math.min(5, Math.round((score / max) * 5)));
  return `${'▓'.repeat(filled)}${'░'.repeat(5 - filled)}`;
}

export function FlexibilityAuditTab({
  snapshot,
  flexibilityScores,
  selectedBrandIds,
  onAddBrandToReceipt,
}: FlexibilityAuditTabProps) {
  const [selectedCat, setSelectedCat] = useState<GenRankCategoryKey>(
    'software-ai-assistants',
  );
  const [selectedSlug, setSelectedSlug] = useState<string>('');

  const catData = snapshot?.categories[selectedCat];
  const questions = catData?.questions ?? [];

  const activeQuestion = useMemo(() => {
    if (questions.length === 0) return null;
    return (
      questions.find((q) => q.slug === selectedSlug) ??
      questions.find((q) => q.audit) ??
      questions[0]
    );
  }, [questions, selectedSlug]);

  const catScores = useMemo(
    () =>
      flexibilityScores
        .filter((s) => s.genrankCategoryKey === selectedCat)
        .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)),
    [flexibilityScores, selectedCat],
  );

  const inversionPairs = useMemo(() => {
    const rigid = catScores.find(
      (s) => s.rank !== null && s.rank <= 2 && (s.grade === 'C' || s.grade === 'D'),
    );
    const flex = catScores.find((s) => s.isInversionHighlight);
    return rigid && flex ? { rigid, flex } : null;
  }, [catScores]);

  const selectedSet = new Set(selectedBrandIds);
  const catLink = `https://www.genrank.com/ko-kr/c/${selectedCat}`;
  const totalQuestions = snapshot?.totalQuestions ?? 30;

  return (
    <section className="space-y-5">
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-[var(--ink-primary)]">
              GenRank 실제 {totalQuestions}문항 사각지대 · 구독 유연성 도감
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              출처: GenRank.com ({snapshot?.weekStart ?? '2026-12-27'} · v
              {snapshot?.methodologyVersion ?? '7.3'}) · 공식 경유 개방성과 6개 AI 모델 합의를 동시에 비교합니다.
            </p>
          </div>
          <a
            href={catLink}
            target="_blank"
            rel="noreferrer"
            className="tap-target inline-flex items-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-1.5 text-xs font-bold text-[var(--save-emerald)] hover:border-[var(--save-emerald)]"
          >
            GenRank 카테고리 원문 ↗
          </a>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="block">
            <span className="text-xs font-bold text-[var(--ink-secondary)]">
              카테고리 선택
            </span>
            <select
              value={selectedCat}
              onChange={(e) => {
                setSelectedCat(e.target.value as GenRankCategoryKey);
                setSelectedSlug('');
              }}
              className="tap-target mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-2 text-sm font-semibold text-[var(--ink-primary)]"
            >
              {CAT_OPTIONS.map((o) => {
                const count = snapshot?.categories[o.key]?.questionsTotal ?? 0;
                return (
                  <option key={o.key} value={o.key}>
                    {o.label} ({count}문항)
                  </option>
                );
              })}
            </select>
          </label>

          <label className="block">
            <span className="text-xs font-bold text-[var(--ink-secondary)]">
              실제 측정 질문 선택
            </span>
            <select
              value={activeQuestion?.slug ?? ''}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="tap-target mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-2 text-sm font-semibold text-[var(--ink-primary)]"
            >
              {questions.map((q) => (
                <option key={q.slug} value={q.slug}>
                  {q.text}
                  {q.status === 'retired' ? ' (종료)' : ''}
                  {q.audit ? ' · 실측 감사 완료' : ''}
                </option>
              ))}
            </select>
          </label>
        </div>

        {activeQuestion && (
          <div className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-paper)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-extrabold text-[var(--ink-primary)]">
                “{activeQuestion.text}”
              </div>
              <a
                href={`https://www.genrank.com/ko-kr/q/${encodeURIComponent(activeQuestion.slug)}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs font-bold text-[var(--save-emerald)] underline"
              >
                질문 근거 보기 ↗
              </a>
            </div>
            {activeQuestion.audit ? (
              <div className="mt-2 space-y-1.5 text-xs">
                <div className="flex flex-wrap gap-2 tabular-nums">
                  <span className="rounded bg-[var(--stamp-red-soft)] px-2 py-1 font-bold text-[var(--stamp-red)]">
                    공식 경유 언급 {activeQuestion.audit.officialRouteMentions}/
                    {activeQuestion.audit.totalResponses} ({activeQuestion.audit.officialRouteRatePct}%)
                  </span>
                  <span className="rounded bg-white px-2 py-1 font-semibold text-[var(--ink-primary)]">
                    가격 언급 {activeQuestion.audit.priceMentions}/
                    {activeQuestion.audit.totalResponses}
                  </span>
                  <span className="rounded bg-white px-2 py-1 font-semibold text-[var(--ink-primary)]">
                    인앱 수수료 경고 {activeQuestion.audit.inAppWarningMentions}/
                    {activeQuestion.audit.totalResponses}
                  </span>
                </div>
                {activeQuestion.audit.sampleExcerpt && (
                  <p className="text-[var(--ink-secondary)]">
                    응답 발췌(100자 이내): {activeQuestion.audit.sampleExcerpt}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-2 text-xs text-[var(--ink-secondary)]">
                이 질문은 순위·동반언급 집계에 포함되며, 대표 상위 2문항의 AI 답변 원문 감사 배지는 별도로 수집됩니다.
              </p>
            )}
          </div>
        )}

        {inversionPairs && (
          <div className="mt-4 rounded-lg border border-[#A5D1BE] bg-[var(--save-emerald-soft)] p-3.5 text-sm text-[#0E4D35]">
            <strong>역전 발견:</strong> AI #{inversionPairs.rigid.rank}{' '}
            {inversionPairs.rigid.brandName}는 경직형 [{inversionPairs.rigid.grade}·
            {inversionPairs.rigid.totalScore}점]인 반면, AI #{inversionPairs.flex.rank}{' '}
            {inversionPairs.flex.brandName}는 유연형 [{inversionPairs.flex.grade}·
            {inversionPairs.flex.totalScore}점]으로 공식 할인 경로가 훨씬 넓습니다.
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-[var(--ink-primary)] text-xs font-bold text-[var(--ink-secondary)]">
                <th className="py-2 pr-3">AI 순위 · 브랜드</th>
                <th className="py-2 pr-3">모델 합의</th>
                <th className="py-2 pr-3">유연성 등급</th>
                <th className="py-2 pr-3">경유 개방성</th>
                <th className="py-2 pr-3">최저 공식가</th>
                <th className="py-2 text-right">담기</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] tabular-nums">
              {catScores.map((s) => {
                const inReceipt = selectedSet.has(s.brandId);
                return (
                  <tr key={s.brandId} className="hover:bg-[var(--bg-paper)]">
                    <td className="py-3 pr-3 font-bold text-[var(--ink-primary)]">
                      #{s.rank ?? '-'} {s.brandName}
                      {s.isInversionHighlight && (
                        <span className="ml-1.5 rounded bg-[var(--save-emerald-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--save-emerald)]">
                          역전 추천
                        </span>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-xs font-semibold text-[var(--ink-secondary)]">
                      {s.supportedModels}/{s.totalModels} 지지
                    </td>
                    <td className="py-3 pr-3">
                      <span
                        className={`inline-flex rounded border px-2 py-0.5 text-xs font-extrabold ${
                          s.grade === 'S' || s.grade === 'A'
                            ? 'border-[#A5D1BE] bg-[var(--save-emerald-soft)] text-[var(--save-emerald)]'
                            : s.grade === 'B'
                              ? 'border-[#D7CEC0] bg-[#F3EFE6] text-[#59534B]'
                              : 'border-[#E5B0A8] bg-[var(--stamp-red-soft)] text-[var(--stamp-red)]'
                        }`}
                      >
                        {s.grade} · {s.totalScore}
                      </span>
                    </td>
                    <td
                      className="py-3 pr-3 font-mono text-xs text-[var(--ink-primary)]"
                      aria-label={`경유 개방성 ${s.routeOpenness}/25`}
                    >
                      {meterBar(s.routeOpenness, 25)}
                    </td>
                    <td className="py-3 pr-3 text-xs font-bold text-[var(--save-emerald)]">
                      월 {s.bestPriceKrw.toLocaleString('ko-KR')}원
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onAddBrandToReceipt(s.brandId)}
                        className="tap-target cursor-pointer rounded-md border border-[var(--ink-primary)] bg-[var(--bg-card)] px-3 py-1.5 text-xs font-bold text-[var(--ink-primary)] hover:bg-[var(--ink-primary)] hover:text-[#F7F3EC]"
                      >
                        {inReceipt ? '영수증 보기' : '영수증 담기'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
          <span>
            인용 출처 분석 대상 답변:{' '}
            {typeof catData?.citations.answers === 'number'
              ? catData.citations.answers
              : Array.isArray(catData?.citations.answers)
                ? (
                    catData.citations.answers as Array<{ answers?: number }>
                  ).reduce((sum, item) => sum + (Number(item?.answers) || 0), 0)
                : 0}
            건 · 상위 도메인:{' '}
            {(catData?.citations.domains ?? [])
              .slice(0, 3)
              .map((d) => d.domain)
              .join(', ') || '수집 중'}
          </span>
          <a
            href={CATEGORY_META[catScores[0]?.uiCategory ?? 'ai'].genrankUrl}
            target="_blank"
            rel="noreferrer"
            className="font-semibold underline"
          >
            전체 출처 확인 ↗
          </a>
        </div>
      </div>
    </section>
  );
}
