import { useMemo, useState } from 'react';
import { CATEGORY_META } from '../engine/catalog';
import type {
  FlexibilityScore,
  GenRankCategoryKey,
  SnapshotData,
} from '../engine/types';
import { ScrollRevealSection } from './ScrollRevealSection';

interface FlexibilityAuditTabProps {
  snapshot: SnapshotData | null;
  flexibilityScores: FlexibilityScore[];
  selectedBrandIds: string[];
  onAddBrandToReceipt: (brandId: string) => void;
}

const CAT_OPTIONS: Array<{ key: GenRankCategoryKey; label: string; short: string }> = [
  { key: 'software-ai-assistants', label: 'AI 어시스턴트 및 챗봇', short: 'AI' },
  { key: 'software-entertainment-videostreaming', label: '영상 스트리밍 앱', short: '영상 OTT' },
  { key: 'software-entertainment-musicstreaming', label: '음악 스트리밍 앱', short: '음악' },
  { key: 'content-online', label: '콘텐츠 플랫폼', short: '독서·콘텐츠' },
  { key: 'services-subscription', label: '멤버십 및 구독 박스', short: '멤버십' },
];

function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#+\s+/gm, '')
    .trim();
}

function OpennessSegments({
  score,
  max = 25,
}: {
  score: number;
  max?: number;
}) {
  const filled = Math.max(0, Math.min(5, Math.round((score / max) * 5)));
  return (
    <div
      className="inline-flex items-center gap-2"
      aria-label={`경유 개방성 ${score}/${max}`}
    >
      <div className="inline-flex items-center gap-1" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((idx) => (
          <span
            key={idx}
            className={`animate-segment-grow h-2 w-4 rounded-sm 2xl:h-2.5 2xl:w-6 ${
              idx < filled ? 'bg-[var(--ink-primary)]' : 'bg-[#D4CAB8]'
            }`}
            style={{ animationDelay: `${idx * 45}ms` }}
          />
        ))}
      </div>
      <span className="text-[11px] font-semibold text-[var(--ink-secondary)] tabular-nums">
        {score}/{max}
      </span>
    </div>
  );
}

function gradeBadgeClass(grade: string): string {
  if (grade === 'S' || grade === 'A') {
    return 'border-[#A5D1BE] bg-[var(--save-emerald-soft)] text-[var(--save-emerald)]';
  }
  if (grade === 'B') {
    return 'border-[#D4CAB8] bg-[#F5F1EA] text-[#59534B]';
  }
  return 'border-[#E5B0A8] bg-[var(--stamp-red-soft)] text-[var(--stamp-red)]';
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

  const audit = snapshot?.globalAudit;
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
  const totalQuestions = snapshot?.totalQuestions ?? 36;

  const citationsAnswerCount =
    typeof catData?.citations.answers === 'number'
      ? catData.citations.answers
      : Array.isArray(catData?.citations.answers)
        ? (catData.citations.answers as Array<{ answers?: number }>).reduce(
            (sum, item) => sum + (Number(item?.answers) || 0),
            0,
          )
        : 0;

  const handleCategoryChange = (next: GenRankCategoryKey) => {
    setSelectedCat(next);
    setSelectedSlug('');
  };

  return (
    <>
      {/* 05 / AI BLIND-SPOT AUDIT */}
      <ScrollRevealSection id="sec-audit" ariaLabel="05 AI 36문항 사각지대">
        <div className="gogung-panel rounded-2xl p-5 sm:p-7 2xl:p-9">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono-label text-[10px] font-bold text-[var(--stamp-red)]">
                05 / AI BLIND-SPOT AUDIT
              </p>
              <h2 className="font-serif-kr mt-0.5 text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl 2xl:text-[28px]">
                GenRank 실제 {totalQuestions}문항 사각지대
              </h2>
              <p className="mt-1 text-xs text-[var(--ink-secondary)] break-keep 2xl:text-sm">
                출처: GenRank.com ({snapshot?.weekStart ?? '2026-12-27'} · v
                {snapshot?.methodologyVersion ?? '7.3'}) · AI 추천 답변이 공식 할인 경유지를 얼마나 놓치는지 실측했습니다.
              </p>
            </div>
            <a
              href={catLink}
              target="_blank"
              rel="noreferrer"
              className="tap-target inline-flex items-center rounded-xl border border-[var(--ink-primary)] bg-[var(--bg-paper)] px-3.5 py-2 text-xs font-bold text-[var(--ink-primary)] transition-colors hover:bg-[var(--ink-primary)] hover:text-[#F7F3EC]"
            >
              GenRank 카테고리 원문 ↗
            </a>
          </div>

          {/* 3-Column Live GenRank KPI Strip */}
          <div className="mt-5 grid grid-cols-3 divide-x divide-[#1C1B19]/12 rounded-xl border border-[#1C1B19]/10 bg-[var(--bg-paper)]/85 py-3.5 2xl:py-5">
            <div className="px-3 sm:px-5 2xl:px-7">
              <div className="font-display text-2xl leading-none font-bold text-[var(--stamp-red)] tabular-nums sm:text-3xl 2xl:text-4xl">
                {audit?.officialRouteRatePct ?? 0}%
              </div>
              <div className="mt-1 text-[11px] font-bold text-[#1C1B19] sm:text-xs 2xl:text-sm">
                공식 결합 언급
              </div>
              <div className="mt-0.5 text-[10px] text-[#6E6E6E] tabular-nums 2xl:text-xs">
                인앱 경고 {audit?.inAppWarningRatePct ?? 0}%
              </div>
            </div>
            <div className="px-3 sm:px-5 2xl:px-7">
              <div className="font-display text-2xl leading-none font-bold text-[var(--stamp-red)] tabular-nums sm:text-3xl 2xl:text-4xl">
                {audit?.hubInMembershipTop25 ?? 0}건
              </div>
              <div className="mt-1 text-[11px] font-bold text-[#1C1B19] sm:text-xs 2xl:text-sm">
                허브 TOP 25
              </div>
              <a
                href="https://www.genrank.com/ko-kr/c/services-subscription"
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 inline-block text-[10px] font-semibold text-[var(--save-emerald)] underline underline-offset-2 2xl:text-xs"
              >
                {audit?.hubInMembershipTop25 === 0
                  ? '유독·T우주 누락 ↗'
                  : '순위 근거 ↗'}
              </a>
            </div>
            <div className="px-3 sm:px-5 2xl:px-7">
              <div className="font-display text-2xl leading-none font-bold text-[#1C1B19] tabular-nums sm:text-3xl 2xl:text-4xl">
                {audit?.unofficialCitationCount ?? 0}건
              </div>
              <div className="mt-1 text-[11px] font-bold text-[#1C1B19] sm:text-xs 2xl:text-sm">
                비공식 인용
              </div>
              <div className="mt-0.5 truncate text-[10px] text-[#6E6E6E] 2xl:text-xs">
                {audit?.unofficialDomains?.length
                  ? audit.unofficialDomains.join(', ')
                  : '공식 경로 검증'}
              </div>
            </div>
          </div>

          {/* Styled Studio Selects */}
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="block">
              <span className="font-mono-label text-[10px] font-bold text-[var(--ink-secondary)]">
                CATEGORY
              </span>
              <select
                value={selectedCat}
                onChange={(e) =>
                  handleCategoryChange(e.target.value as GenRankCategoryKey)
                }
                className="studio-select tap-target mt-1 w-full cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--ink-primary)]"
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
              <span className="font-mono-label text-[10px] font-bold text-[var(--ink-secondary)]">
                QUESTION
              </span>
              <select
                value={activeQuestion?.slug ?? ''}
                onChange={(e) => setSelectedSlug(e.target.value)}
                className="studio-select tap-target mt-1 w-full cursor-pointer rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--ink-primary)]"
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

          {/* Active Question Audit Panel */}
          {activeQuestion && (
            <div
              key={activeQuestion.slug}
              className="animate-gallery-fade mt-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-paper)] p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="text-sm font-extrabold text-[var(--ink-primary)] break-keep sm:text-base">
                  “{activeQuestion.text}”
                </div>
                <a
                  href={`https://www.genrank.com/ko-kr/q/${encodeURIComponent(activeQuestion.slug)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-xs font-bold text-[var(--save-emerald)] underline underline-offset-2"
                >
                  질문 근거 보기 ↗
                </a>
              </div>
              {activeQuestion.audit ? (
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex flex-wrap gap-2 tabular-nums">
                    <span className="rounded-md bg-[var(--stamp-red-soft)] px-2.5 py-1 font-extrabold text-[var(--stamp-red)]">
                      공식 경유 언급 {activeQuestion.audit.officialRouteMentions}/
                      {activeQuestion.audit.totalResponses} ({activeQuestion.audit.officialRouteRatePct}%)
                    </span>
                    <span className="rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-1 font-bold text-[var(--ink-primary)]">
                      가격 언급 {activeQuestion.audit.priceMentions}/
                      {activeQuestion.audit.totalResponses}
                    </span>
                    <span className="rounded-md border border-[var(--border-subtle)] bg-white px-2.5 py-1 font-bold text-[var(--ink-primary)]">
                      인앱 수수료 경고 {activeQuestion.audit.inAppWarningMentions}/
                      {activeQuestion.audit.totalResponses}
                    </span>
                  </div>
                  {activeQuestion.audit.sampleExcerpt && (
                    <p className="leading-relaxed text-[var(--ink-secondary)] break-keep">
                      <strong className="text-[var(--ink-primary)]">
                        응답 발췌(100자 이내):
                      </strong>{' '}
                      {stripMarkdown(activeQuestion.audit.sampleExcerpt)}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-xs text-[var(--ink-secondary)] break-keep">
                  이 질문은 순위·동반언급 집계에 포함되며, 대표 상위 2문항의 AI 답변 원문 감사 배지는 별도로 수집됩니다.
                </p>
              )}
            </div>
          )}
        </div>
      </ScrollRevealSection>

      {/* 06 / FLEXIBILITY INDEX (synchronized with 05 category state) */}
      <ScrollRevealSection id="sec-flexibility" ariaLabel="06 구독 유연성 도감">
        <div className="gogung-panel rounded-2xl p-5 sm:p-7 2xl:p-9">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono-label text-[10px] font-bold text-[var(--save-emerald)]">
                06 / FLEXIBILITY INDEX
              </p>
              <h2 className="font-serif-kr mt-0.5 text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl 2xl:text-[28px]">
                구독 유연성 도감 (S~D)
              </h2>
              <p className="mt-1 text-xs text-[var(--ink-secondary)] break-keep">
                공식 경유 개방성과 6개 AI 모델 합의를 비교합니다 · 05 사각지대와 카테고리가 자동 연동됩니다.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CAT_OPTIONS.map((o) => {
                const active = selectedCat === o.key;
                return (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => handleCategoryChange(o.key)}
                    className={`cursor-pointer rounded-full border px-3 py-1 text-[11.5px] font-bold transition-colors ${
                      active
                        ? 'border-[#1C1B19] bg-[#1C1B19] text-[#F7F3EC]'
                        : 'border-[#D4CAB8] bg-[#F5F1EA] text-[#1C1B19] hover:border-[#1C1B19]'
                    }`}
                  >
                    {o.short}
                  </button>
                );
              })}
            </div>
          </div>

          {inversionPairs && (
            <div
              key={`inv-${selectedCat}`}
              className="animate-gallery-fade mt-5 flex flex-col gap-2.5 rounded-xl bg-[#1C1B19] p-4 text-sm text-[#F7F3EC] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="break-keep">
                <span className="font-mono-label mr-2 text-[10px] font-bold text-[var(--save-emerald-bright)]">
                  INVERSION
                </span>
                <strong>역전 발견:</strong> AI #{inversionPairs.rigid.rank}{' '}
                {inversionPairs.rigid.brandName}는 경직형 [
                {inversionPairs.rigid.grade}·{inversionPairs.rigid.totalScore}점]인
                반면, AI #{inversionPairs.flex.rank}{' '}
                {inversionPairs.flex.brandName}는 유연형 [
                <span className="text-[var(--save-emerald-bright)]">
                  {inversionPairs.flex.grade}·{inversionPairs.flex.totalScore}점
                </span>
                ]으로 공식 할인 경로가 훨씬 넓습니다.
              </div>
              <button
                type="button"
                onClick={() => onAddBrandToReceipt(inversionPairs.flex.brandId)}
                className="tap-target shrink-0 cursor-pointer rounded-lg bg-[var(--save-emerald)] px-4 py-2 text-xs font-bold text-white transition-opacity hover:opacity-90"
              >
                {inversionPairs.flex.brandName} 담기
              </button>
            </div>
          )}

          {/* Mobile Stacked Cards */}
          <div
            key={`cards-${selectedCat}`}
            className="animate-gallery-fade mt-4 space-y-2.5 md:hidden"
          >
            {catScores.map((s) => {
              const inReceipt = selectedSet.has(s.brandId);
              return (
                <div
                  key={s.brandId}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-display text-sm font-bold text-[var(--ink-secondary)] tabular-nums">
                          #{s.rank ?? '-'}
                        </span>
                        <span className="text-base font-extrabold text-[var(--ink-primary)]">
                          {s.brandName}
                        </span>
                        {s.isInversionHighlight && (
                          <span className="rounded bg-[var(--save-emerald-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--save-emerald)]">
                            역전 추천
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs font-semibold text-[var(--ink-secondary)] tabular-nums">
                        모델 합의 {s.supportedModels}/{s.totalModels} 지지
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-2 py-1 text-xs font-extrabold tabular-nums ${gradeBadgeClass(
                        s.grade,
                      )}`}
                    >
                      {s.grade} · {s.totalScore}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <OpennessSegments score={s.routeOpenness} />
                    <span className="font-display text-base font-bold text-[var(--save-emerald)] tabular-nums">
                      월 {s.bestPriceKrw.toLocaleString('ko-KR')}원
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAddBrandToReceipt(s.brandId)}
                    className={`tap-target mt-3 w-full cursor-pointer rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                      inReceipt
                        ? 'border-[var(--ink-primary)] bg-[var(--bg-paper)] text-[var(--ink-primary)]'
                        : 'border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[#F7F3EC]'
                    }`}
                  >
                    {inReceipt ? '영수증 보기' : '영수증 담기'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Desktop Archive Table */}
          <div className="mt-5 hidden md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b-2 border-[var(--ink-primary)] text-xs font-bold text-[var(--ink-secondary)]">
                  <th className="py-2.5 pr-4">AI 순위 · 브랜드</th>
                  <th className="py-2.5 pr-4">모델 합의</th>
                  <th className="py-2.5 pr-4">유연성 등급</th>
                  <th className="py-2.5 pr-4">경유 개방성</th>
                  <th className="py-2.5 pr-4">최저 공식가</th>
                  <th className="py-2.5 text-right">담기</th>
                </tr>
              </thead>
              <tbody
                key={`tbody-${selectedCat}`}
                className="animate-gallery-fade divide-y divide-[var(--border-subtle)] tabular-nums"
              >
                {catScores.map((s) => {
                  const inReceipt = selectedSet.has(s.brandId);
                  return (
                    <tr
                      key={s.brandId}
                      className="gogung-row transition-colors hover:bg-[var(--bg-paper)]/80"
                    >
                      <td className="py-3.5 pr-4 font-extrabold text-[var(--ink-primary)]">
                        <span className="font-display mr-2 text-[var(--ink-secondary)]">
                          #{s.rank ?? '-'}
                        </span>
                        {s.brandName}
                        {s.isInversionHighlight && (
                          <span className="ml-2 rounded bg-[var(--save-emerald-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--save-emerald)]">
                            역전 추천
                          </span>
                        )}
                        <span
                          aria-hidden="true"
                          className="gogung-arrow ml-2 inline-block text-xs font-normal text-[#6E6E6E]"
                        >
                          →
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 text-xs font-semibold text-[var(--ink-secondary)]">
                        {s.supportedModels}/{s.totalModels} 지지
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-extrabold ${gradeBadgeClass(
                            s.grade,
                          )}`}
                        >
                          {s.grade} · {s.totalScore}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4">
                        <OpennessSegments score={s.routeOpenness} />
                      </td>
                      <td className="py-3.5 pr-4 font-display text-sm font-bold text-[var(--save-emerald)]">
                        월 {s.bestPriceKrw.toLocaleString('ko-KR')}원
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => onAddBrandToReceipt(s.brandId)}
                          className={`tap-target cursor-pointer rounded-lg border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                            inReceipt
                              ? 'border-[#C43A24] bg-[#FAEAE7] text-[#C43A24] hover:bg-[#F3D7D2]'
                              : 'border-[#1C1B19] bg-white text-[#1C1B19] hover:bg-[#1C1B19] hover:text-[#F7F3EC]'
                          }`}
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

          {/* Unconditional /graph & /matrix verification summary */}
          {catData && (
            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#DCD5C9] pt-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#DCD5C9] bg-[#F7F3EC] p-3.5 text-xs">
                <p className="font-bold text-[#1C1B19]">동반언급 그래프 요약</p>
                <p className="mt-1 text-[#59534B] tabular-nums">
                  노드 {catData.graph.nodes.length}개 · 연결 엣지 {catData.graph.edges.length}개
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {catData.graph.edges.slice(0, 3).map((e, i) => {
                    const a = catData.graph.nodes.find((n) => n.id === e.a)?.name ?? e.a.slice(0, 6);
                    const b = catData.graph.nodes.find((n) => n.id === e.b)?.name ?? e.b.slice(0, 6);
                    return (
                      <span
                        key={`${e.a}-${e.b}-${i}`}
                        className="rounded-full border border-[#DCD5C9] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1C1B19]"
                      >
                        {a} ↔ {b} ({e.answers}건)
                      </span>
                    );
                  })}
                </div>
              </div>
              <div className="rounded-xl border border-[#DCD5C9] bg-[#F7F3EC] p-3.5 text-xs">
                <p className="font-bold text-[#1C1B19]">AI 모델 지지 매트릭스</p>
                <p className="mt-1 text-[#59534B] tabular-nums">
                  측정 모델 {catData.matrix.surfaces.length}종 · 비교 브랜드 {catData.matrix.rows.length}종
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {catData.matrix.rows.slice(0, 4).map((r) => {
                    const supported = r.cells.filter((c) => c.mentions > 0).length;
                    const total = r.cells.length || catData.matrix.surfaces.length || 6;
                    return (
                      <span
                        key={r.id}
                        className="rounded-full border border-[#E5B0A8] bg-[#FAEAE7] px-2 py-0.5 text-[11px] font-bold text-[#C43A24] tabular-nums"
                      >
                        {r.name} {supported}/{total}
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-3.5 text-xs text-[var(--ink-secondary)]">
            <span>
              인용 출처 분석 대상 답변: {citationsAnswerCount}건 · 상위 도메인:{' '}
              {(catData?.citations.domains ?? [])
                .slice(0, 3)
                .map((d) => d.domain)
                .join(', ') || '수집 중'}
            </span>
            <a
              href={CATEGORY_META[catScores[0]?.uiCategory ?? 'ai'].genrankUrl}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#C43A24] underline underline-offset-2"
            >
              전체 출처 확인 ↗
            </a>
          </div>
        </div>
      </ScrollRevealSection>
    </>
  );
}
