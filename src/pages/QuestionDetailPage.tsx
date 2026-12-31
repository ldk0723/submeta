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
      <div className="rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-6">
        <p className="text-sm font-bold text-[#191715]">질문 정보를 찾을 수 없습니다.</p>
        <a
          href="/questions"
          onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
          className="mt-3 inline-flex text-xs font-bold text-[#146B4A] underline"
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
      <section className="rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-5 sm:p-7">
        <nav aria-label="현재 위치" className="text-xs text-[#59534B]">
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/', onNavigate)}
            className="font-semibold hover:text-[#191715] hover:underline"
          >
            홈
          </a>
          <span className="mx-1.5">/</span>
          <a
            href="/questions"
            onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
            className="font-semibold hover:text-[#191715] hover:underline"
          >
            질문 감사
          </a>
          <span className="mx-1.5">/</span>
          <a
            href={buildCategoryPath(categoryKey)}
            onClick={(e) =>
              handleNavClick(e, buildCategoryPath(categoryKey), onNavigate)
            }
            className="font-semibold hover:text-[#191715] hover:underline"
          >
            {matchedCategory.nameKo}
          </a>
        </nav>

        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap text-xs">
              {audit ? (
                <span className="shrink-0 whitespace-nowrap rounded bg-[#E6F3ED] px-2.5 py-0.5 font-bold text-[#0E4D35]">
                  실측 감사 완료
                </span>
              ) : (
                <span className="shrink-0 whitespace-nowrap rounded bg-[#EFECE7] px-2.5 py-0.5 font-semibold text-[#59534B]">
                  순위 집계 포함
                </span>
              )}
              {matchedQuestion.status === 'retired' && (
                <span className="shrink-0 whitespace-nowrap rounded bg-[#EFECE7] px-2.5 py-0.5 font-bold text-[#59534B]">
                  종료 문항
                </span>
              )}
              <span className="shrink-0 whitespace-nowrap font-semibold text-[#59534B] tabular-nums">
                측정 주: {snapshot.weekStart} (GenRank v{snapshot.methodologyVersion})
              </span>
            </div>

            <h1 className="font-serif-kr mt-2 text-xl font-bold leading-snug tracking-tight text-[#191715] break-keep sm:text-3xl">
              “{matchedQuestion.text}”
            </h1>
            <p className="mt-1.5 text-xs text-[#59534B] tabular-nums">
              분야: {matchedCategory.nameKo} · 측정 기간: {matchedQuestion.weeks_measured}주 · 요금 확인일: {catalog.catalogCheckedAt}
            </p>
          </div>

          <a
            href={genrankQuestionUrl(matchedQuestion.slug)}
            target="_blank"
            rel="noreferrer"
            className="tap-target inline-flex shrink-0 items-center rounded-xl border border-[#191715] bg-white px-4 py-2 text-xs font-bold text-[#191715] hover:bg-[#191715] hover:text-[#F7F3EC]"
          >
            GenRank 질문 원문 ↗
          </a>
        </div>
      </section>

      {/* Audit Stats */}
      <section className="rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-5 sm:p-6">
        <h2 className="font-serif-kr text-xl font-bold text-[#191715]">
          실측 감사 지표
        </h2>

        {audit ? (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              <div className="rounded-xl border border-[#DCD5C9] bg-white p-4 tabular-nums">
                <p className="text-xs font-semibold text-[#59534B]">분석 응답</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#191715]">
                  {audit.totalResponses}건
                </p>
              </div>
              <div className="rounded-xl border border-[#E5B0A8] bg-[#FAEAE7] p-4 tabular-nums">
                <p className="text-xs font-semibold text-[#8C2818]">공식 결합 경로 언급</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#8C2818]">
                  {audit.officialRouteRatePct}%
                </p>
                <p className="text-[11px] text-[#59534B]">
                  {audit.officialRouteMentions}/{audit.totalResponses}건
                </p>
              </div>
              <div className="rounded-xl border border-[#DCD5C9] bg-white p-4 tabular-nums">
                <p className="text-xs font-semibold text-[#59534B]">가격 언급</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#191715]">
                  {audit.priceMentionRatePct}%
                </p>
                <p className="text-[11px] text-[#59534B]">
                  {audit.priceMentions}/{audit.totalResponses}건
                </p>
              </div>
              <div className="rounded-xl border border-[#E5C18A] bg-[#FDF2E0] p-4 tabular-nums">
                <p className="text-xs font-semibold text-[#7A4100]">인앱 수수료 경고</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#7A4100]">
                  {audit.inAppWarningRatePct}%
                </p>
                <p className="text-[11px] text-[#59534B]">
                  {audit.inAppWarningMentions}/{audit.totalResponses}건
                </p>
              </div>
              <div className="rounded-xl border border-[#DCD5C9] bg-white p-4 tabular-nums">
                <p className="text-xs font-semibold text-[#59534B]">비공식 도메인 인용</p>
                <p className="font-display mt-1 text-2xl font-bold text-[#191715]">
                  {audit.unofficialDomainHits}건
                </p>
              </div>
            </div>

            {audit.sampleExcerpt && (
              <div className="rounded-xl border border-[#DCD5C9] bg-white p-4 text-xs leading-relaxed text-[#59534B]">
                <p className="font-bold text-[#191715]">
                  응답 발췌 (100자 이내)
                </p>
                <p className="mt-1.5 break-keep">
                  {stripMarkdown(audit.sampleExcerpt)}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3 rounded-xl border border-[#DCD5C9] bg-white p-4 text-sm text-[#59534B] break-keep">
            이 질문은 순위·동반언급 그래프·모델별 언급 매트릭스 집계에 포함됩니다.
            원문 답변 텍스트 감사는 각 분야의 대표 상위 문항에서 별도로 수집되며,
            아래 다른 질문 또는{' '}
            <a
              href={genrankQuestionUrl(matchedQuestion.slug)}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#146B4A] underline"
            >
              GenRank 원문 페이지 ↗
            </a>
            에서 직접 확인할 수 있습니다.
          </div>
        )}
      </section>

      {/* Related Brands & Sibling Questions */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-kr text-lg font-bold text-[#191715]">
              이 분야 주요 브랜드 최적가
            </h2>
            <a
              href={buildCategoryPath(categoryKey)}
              onClick={(e) =>
                handleNavClick(e, buildCategoryPath(categoryKey), onNavigate)
              }
              className="text-xs font-bold text-[#191715] underline underline-offset-4 hover:text-[#A9311D]"
            >
              분야 전체 →
            </a>
          </div>

          <ul className="mt-3 divide-y divide-[#DCD5C9] rounded-xl border border-[#DCD5C9] bg-white">
            {catScores.map((s) => (
              <li
                key={s.brandId}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs tabular-nums"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="font-display font-bold text-[#59534B]">
                    #{s.rank ?? '-'}
                  </span>
                  <a
                    href={buildBrandPath(s.brandId)}
                    onClick={(e) =>
                      handleNavClick(e, buildBrandPath(s.brandId), onNavigate)
                    }
                    className="truncate font-bold text-[#191715] hover:text-[#A9311D] hover:underline"
                  >
                    {s.brandName}
                  </a>
                  <a
                    href={genrankEntityUrl(s.genrankSlug)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-[#146B4A] hover:underline"
                  >
                    ↗
                  </a>
                </div>
                <span className="font-display font-bold text-[#146B4A]">
                  월 {s.bestPriceKrw.toLocaleString('ko-KR')}원
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-5">
          <h2 className="font-serif-kr text-lg font-bold text-[#191715]">
            같은 분야 다른 질문
          </h2>
          <ul className="mt-3 divide-y divide-[#DCD5C9] rounded-xl border border-[#DCD5C9] bg-white">
            {siblingQuestions.map((q) => (
              <li
                key={q.slug}
                className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <a
                    href={buildQuestionPath(q.slug)}
                    onClick={(e) =>
                      handleNavClick(e, buildQuestionPath(q.slug), onNavigate)
                    }
                    className="font-bold text-[#191715] break-keep hover:text-[#A9311D] hover:underline"
                  >
                    {q.text}
                  </a>
                  {q.audit && (
                    <span className="ml-1.5 rounded bg-[#E6F3ED] px-1.5 py-0.5 text-[10px] font-bold text-[#0E4D35]">
                      감사 완료
                    </span>
                  )}
                </div>
                <a
                  href={genrankQuestionUrl(q.slug)}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 font-bold text-[#146B4A] hover:underline"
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
