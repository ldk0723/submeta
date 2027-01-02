import type { MouseEvent } from 'react';
import { genrankEntityUrl, genrankQuestionUrl } from '../engine/aiTax';
import type {
  CatalogLedger,
  FlexibilityScore,
  GenRankCategoryKey,
  SnapshotCategoryData,
  SnapshotData,
  SnapshotQuestion,
} from '../engine/types';
import {
  buildBrandPath,
  buildCategoryPath,
  buildQuestionPath,
} from '../router';

export interface QuestionDetailPageProps {
  slug: string;
  snapshot: SnapshotData;
  catalog: CatalogLedger;
  flexibilityScores: FlexibilityScore[];
  onNavigate?: (href: string) => void;
}

function handleNavClick(
  event: MouseEvent<HTMLAnchorElement>,
  href: string,
  onNavigate?: (href: string) => void,
) {
  if (
    !onNavigate ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  event.preventDefault();
  onNavigate(href);
}

function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#+\s+/gm, '')
    .trim();
}

export function QuestionDetailPage({
  slug,
  snapshot,
  catalog,
  flexibilityScores,
  onNavigate,
}: QuestionDetailPageProps) {
  let matchedCategory: SnapshotCategoryData | null = null;
  let matchedQuestion: SnapshotQuestion | null = null;

  for (const cat of Object.values(snapshot.categories)) {
    const q = cat.questions.find((item) => item.slug === slug);
    if (q) {
      matchedCategory = cat;
      matchedQuestion = q;
      break;
    }
  }

  if (!matchedCategory || !matchedQuestion) {
    return (
      <div className="rounded-2xl bg-[#FFFDF7] p-6">
        <p className="text-base font-bold text-[#3A2415]">질문 정보를 찾을 수 없습니다.</p>
        <a
          href="/questions"
          onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
          className="mt-3 inline-flex text-[13px] font-bold text-[#3A2415] underline"
        >
          질문 감사 목록으로 →
        </a>
      </div>
    );
  }

  const categoryKey: GenRankCategoryKey = matchedCategory.key;
  const catScores = flexibilityScores
    .filter((s) => s.genrankCategoryKey === categoryKey)
    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999))
    .slice(0, 6);

  const siblingQuestions = matchedCategory.questions.filter(
    (q) => q.slug !== matchedQuestion!.slug,
  );
  const audit = matchedQuestion.audit;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl bg-[#FFFDF7] p-5 sm:p-7">
        <nav aria-label="현재 위치" className="text-[13px] text-[#6B4B2E]">
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/', onNavigate)}
            className="font-semibold hover:text-[#3A2415] hover:underline"
          >
            홈
          </a>
          <span className="mx-1.5">/</span>
          <a
            href="/questions"
            onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
            className="font-semibold hover:text-[#3A2415] hover:underline"
          >
            질문 감사
          </a>
          <span className="mx-1.5">/</span>
          <a
            href={buildCategoryPath(categoryKey)}
            onClick={(e) =>
              handleNavClick(e, buildCategoryPath(categoryKey), onNavigate)
            }
            className="font-semibold hover:text-[#3A2415] hover:underline"
          >
            {matchedCategory.nameKo}
          </a>
        </nav>

        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 whitespace-nowrap text-[13px]">
              {audit ? (
                <span className="shrink-0 whitespace-nowrap rounded bg-[#F1E2C3] px-2.5 py-0.5 font-bold text-[#3A2415]">
                  실측 감사 완료
                </span>
              ) : (
                <span className="shrink-0 whitespace-nowrap rounded bg-[#F1E2C3] px-2.5 py-0.5 font-semibold text-[#6B4B2E]">
                  순위 집계 포함
                </span>
              )}
              {matchedQuestion.status === 'retired' && (
                <span className="shrink-0 whitespace-nowrap rounded bg-[#F1E2C3] px-2.5 py-0.5 font-bold text-[#6B4B2E]">
                  종료 문항
                </span>
              )}
              <span className="shrink-0 whitespace-nowrap font-semibold text-[#6B4B2E] tabular-nums">
                측정 주: {snapshot.weekStart} (GenRank v{snapshot.methodologyVersion})
              </span>
            </div>

            <h1 className="font-serif-kr mt-2 text-xl font-bold leading-snug tracking-tight text-[#3A2415] break-keep sm:text-3xl">
              “{matchedQuestion.text}”
            </h1>
            <p className="mt-1.5 text-[13px] text-[#6B4B2E] tabular-nums">
              분야: {matchedCategory.nameKo} · 측정 기간: {matchedQuestion.weeks_measured}주 · 요금 확인일: {catalog.catalogCheckedAt}
            </p>
          </div>

          <a
            href={genrankQuestionUrl(matchedQuestion.slug)}
            target="_blank"
            rel="noreferrer"
            className="tap-target inline-flex shrink-0 items-center rounded-xl border border-[#3A2415] bg-[#FFFDF7] px-4 py-2 text-[13px] font-bold text-[#3A2415] hover:bg-[#3A2415] hover:text-[#FCF5E3]"
          >
            GenRank 질문 원문 ↗
          </a>
        </div>
      </section>

      {/* Audit Stats */}
      <section className="rounded-2xl bg-[#FFFDF7] p-5 sm:p-6">
        <h2 className="font-serif-kr text-xl font-bold text-[#3A2415]">
          실측 감사 지표
        </h2>

        {audit ? (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <div className="rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4 tabular-nums">
                <p className="text-[13px] font-semibold text-[#6B4B2E]">분석 응답</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#3A2415]">
                  {audit.totalResponses}건
                </p>
              </div>
              <div className="rounded-xl border border-[#E9BFAE] bg-[#FBE6DC] p-4 tabular-nums">
                <p className="text-[13px] font-semibold text-[#A9311D]">공식 결합 경로 언급</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#A9311D]">
                  {audit.officialRouteRatePct}%
                </p>
                <p className="text-[13px] text-[#6B4B2E]">
                  {audit.officialRouteMentions}/{audit.totalResponses}건
                </p>
              </div>
              <div className="rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4 tabular-nums">
                <p className="text-[13px] font-semibold text-[#6B4B2E]">가격 언급</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#3A2415]">
                  {audit.priceMentionRatePct}%
                </p>
                <p className="text-[13px] text-[#6B4B2E]">
                  {audit.priceMentions}/{audit.totalResponses}건
                </p>
              </div>
              <div className="rounded-xl border border-[#CDB48F] bg-[#F1E2C3] p-4 tabular-nums">
                <p className="text-[13px] font-semibold text-[#6B4B2E]">인앱 수수료 경고</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#6B4B2E]">
                  {audit.inAppWarningRatePct}%
                </p>
                <p className="text-[13px] text-[#6B4B2E]">
                  {audit.inAppWarningMentions}/{audit.totalResponses}건
                </p>
              </div>
              <div className="rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4 tabular-nums">
                <p className="text-[13px] font-semibold text-[#6B4B2E]">비공식 도메인 인용</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#3A2415]">
                  {audit.unofficialDomainHits}건
                </p>
              </div>
            </div>

            {audit.sampleExcerpt && (
              <div className="rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4 text-[13px] leading-relaxed text-[#6B4B2E]">
                <p className="font-bold text-[#3A2415]">
                  응답 발췌 (100자 이내)
                </p>
                <p className="mt-1.5 break-keep">
                  {stripMarkdown(audit.sampleExcerpt)}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3 rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4 text-sm text-[#6B4B2E] break-keep">
            이 질문은 순위·동반언급 그래프·모델별 언급 매트릭스 집계에 포함됩니다.
            원문 답변 텍스트 감사는 각 분야의 대표 상위 문항에서 별도로 수집되며,
            아래 다른 질문 또는{' '}
            <a
              href={genrankQuestionUrl(matchedQuestion.slug)}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#3A2415] underline"
            >
              GenRank 원문 페이지 ↗
            </a>
            에서 직접 확인할 수 있습니다.
          </div>
        )}
      </section>

      {/* Related Brands & Sibling Questions */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl bg-[#FFFDF7] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-kr text-lg font-bold text-[#3A2415]">
              이 분야 주요 브랜드 최적가
            </h2>
            <a
              href={buildCategoryPath(categoryKey)}
              onClick={(e) =>
                handleNavClick(e, buildCategoryPath(categoryKey), onNavigate)
              }
              className="text-[13px] font-bold text-[#3A2415] underline underline-offset-4 hover:text-[#80603F]"
            >
              분야 전체 →
            </a>
          </div>

          <ul className="mt-3 divide-y divide-[#E6D6B8] rounded-xl border border-[#E6D6B8] bg-[#FFFDF7]">
            {catScores.map((s) => (
              <li
                key={s.brandId}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[13px] tabular-nums"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="font-display font-bold text-[#6B4B2E]">
                    #{s.rank ?? '-'}
                  </span>
                  <a
                    href={buildBrandPath(s.brandId)}
                    onClick={(e) =>
                      handleNavClick(e, buildBrandPath(s.brandId), onNavigate)
                    }
                    className="truncate font-bold text-[#3A2415] hover:text-[#80603F] hover:underline"
                  >
                    {s.brandName}
                  </a>
                  <a
                    href={genrankEntityUrl(s.genrankSlug)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-[#3A2415] hover:underline"
                  >
                    ↗
                  </a>
                </div>
                <span className="font-display font-bold text-[#3A2415]">
                  월 {s.bestPriceKrw.toLocaleString('ko-KR')}원
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl bg-[#FFFDF7] p-5">
          <h2 className="font-serif-kr text-lg font-bold text-[#3A2415]">
            같은 분야 다른 질문
          </h2>
          <ul className="mt-3 divide-y divide-[#E6D6B8] rounded-xl border border-[#E6D6B8] bg-[#FFFDF7]">
            {siblingQuestions.map((q) => (
              <li
                key={q.slug}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[13px]"
              >
                <div className="min-w-0 flex-1">
                  <a
                    href={buildQuestionPath(q.slug)}
                    onClick={(e) =>
                      handleNavClick(e, buildQuestionPath(q.slug), onNavigate)
                    }
                    className="font-bold text-[#3A2415] break-keep hover:text-[#80603F] hover:underline"
                  >
                    {q.text}
                  </a>
                  {q.audit && (
                    <span className="ml-1.5 rounded bg-[#F1E2C3] px-1.5 py-0.5 text-[13px] font-bold text-[#3A2415]">
                      감사 완료
                    </span>
                  )}
                </div>
                <a
                  href={genrankQuestionUrl(q.slug)}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 font-bold text-[#3A2415] hover:underline"
                >
                  GenRank ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
