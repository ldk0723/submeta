import { useMemo, useState, type MouseEvent } from 'react';
import { genrankCategoryUrl, genrankQuestionUrl } from '../engine/aiTax';
import type { GenRankCategoryKey, SnapshotData } from '../engine/types';
import { buildCategoryPath, buildQuestionPath } from '../router';

export interface QuestionsPageProps {
  snapshot: SnapshotData;
  onNavigate?: (href: string) => void;
}

const ORDERED_CATEGORY_KEYS: readonly GenRankCategoryKey[] = [
  'software-ai-assistants',
  'software-entertainment-videostreaming',
  'software-entertainment-musicstreaming',
  'content-online',
  'services-subscription',
];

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

export function QuestionsPage({ snapshot, onNavigate }: QuestionsPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | GenRankCategoryKey>('all');
  const [auditedOnly, setAuditedOnly] = useState(false);

  const groups = useMemo(() => {
    return ORDERED_CATEGORY_KEYS.filter((key) =>
      selectedCategory === 'all' ? true : key === selectedCategory,
    )
      .map((key) => {
        const cat = snapshot.categories[key];
        if (!cat) return null;
        const questions = [...cat.questions]
          .filter((q) => (auditedOnly ? Boolean(q.audit) : true))
          .sort((a, b) => Number(Boolean(b.audit)) - Number(Boolean(a.audit)));
        return { key, nameKo: cat.nameKo, questionsTotal: cat.questionsTotal, questions };
      })
      .filter(
        (
          group,
        ): group is {
          key: GenRankCategoryKey;
          nameKo: string;
          questionsTotal: number;
          questions: SnapshotData['categories'][GenRankCategoryKey]['questions'];
        } => Boolean(group && group.questions.length > 0),
      );
  }, [snapshot, selectedCategory, auditedOnly]);

  const audit = snapshot.globalAudit;

  return (
    <div className="space-y-6">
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
          <span className="font-bold text-[#191715]">질문 감사</span>
        </nav>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono-label text-[10px] font-bold text-[#A9311D]">
              QUESTION AUDIT LOG
            </p>
            <h1 className="font-serif-kr mt-1 text-2xl font-bold tracking-tight text-[#191715] sm:text-3xl">
              AI 추천 질문 감사 로그
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#59534B] break-keep">
              총 {snapshot.totalQuestions}개 측정 질문 가운데 대표 질문의 실제
              응답을 대조해 공식 결합 경로·가격·인앱 수수료 경고 누락률을 집계합니다.
            </p>
          </div>
          <div className="flex flex-col items-start gap-1 text-xs sm:items-end tabular-nums">
            <span className="font-semibold text-[#191715]">
              측정 주: {snapshot.weekStart} (GenRank v{snapshot.methodologyVersion})
            </span>
            <a
              href={genrankCategoryUrl('software-ai-assistants')}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#146B4A] underline underline-offset-2"
            >
              GenRank 원본 순위 보기 ↗
            </a>
          </div>
        </div>

        {/* Global Audit KPI Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-[#DCD5C9] bg-white p-4 tabular-nums">
            <p className="text-xs font-semibold text-[#59534B]">감사 응답 수</p>
            <p className="font-display mt-1 text-2xl font-bold text-[#191715]">
              {audit.totalAuditedResponses}건
            </p>
          </div>
          <div className="rounded-xl border border-[#E5B0A8] bg-[#FAEAE7] p-4 tabular-nums">
            <p className="text-xs font-semibold text-[#8C2818]">공식 결합 언급률</p>
            <p className="font-display mt-1 text-2xl font-bold text-[#8C2818]">
              {audit.officialRouteRatePct}%
            </p>
            <p className="text-[11px] text-[#59534B]">
              {audit.officialRouteMentions}/{audit.totalAuditedResponses}건
            </p>
          </div>
          <div className="rounded-xl border border-[#DCD5C9] bg-white p-4 tabular-nums">
            <p className="text-xs font-semibold text-[#59534B]">가격 언급률</p>
            <p className="font-display mt-1 text-2xl font-bold text-[#191715]">
              {audit.priceMentionRatePct}%
            </p>
            <p className="text-[11px] text-[#59534B]">
              {audit.priceMentions}/{audit.totalAuditedResponses}건
            </p>
          </div>
          <div className="rounded-xl border border-[#E5C18A] bg-[#FDF2E0] p-4 tabular-nums">
            <p className="text-xs font-semibold text-[#7A4100]">인앱 수수료 경고</p>
            <p className="font-display mt-1 text-2xl font-bold text-[#7A4100]">
              {audit.inAppWarningRatePct}%
            </p>
            <p className="text-[11px] text-[#59534B]">
              비공식 인용 {audit.unofficialCitationCount}건
              {audit.unofficialDomains.length > 0
                ? ` (${audit.unofficialDomains.slice(0, 2).join(', ')})`
                : ''}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCD5C9] pt-4">
          <div
            className="flex min-w-0 max-w-full flex-nowrap gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap"
            role="group"
            aria-label="분야별 질문 필터"
          >
            <button
              type="button"
              aria-pressed={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`tap-target shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                selectedCategory === 'all'
                  ? 'border-[#191715] bg-[#191715] text-[#F7F3EC]'
                  : 'border-[#DCD5C9] bg-white text-[#59534B] hover:border-[#191715]'
              }`}
            >
              전체
            </button>
            {ORDERED_CATEGORY_KEYS.map((key) => {
              const cat = snapshot.categories[key];
              if (!cat) return null;
              const active = selectedCategory === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCategory(key)}
                  className={`tap-target shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? 'border-[#191715] bg-[#191715] text-[#F7F3EC]'
                      : 'border-[#DCD5C9] bg-white text-[#59534B] hover:border-[#191715]'
                  }`}
                >
                  {cat.nameKo}
                </button>
              );
            })}
          </div>

          <label className="tap-target inline-flex shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs font-bold text-[#191715]">
            <input
              type="checkbox"
              checked={auditedOnly}
              onChange={(e) => setAuditedOnly(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[#146B4A]"
            />
            실측 감사 완료만 보기
          </label>
        </div>
      </section>

      {groups.length === 0 ? (
        <section className="rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-6 text-sm text-[#59534B]">
          조건에 해당하는 질문이 없습니다. 필터를 변경해 주세요.
        </section>
      ) : (
        groups.map((group) => (
          <section
            key={group.key}
            className="rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-5 sm:p-6"
          >
            <div className="flex flex-nowrap items-center justify-between gap-2">
              <h2 className="font-serif-kr min-w-0 truncate text-lg font-bold text-[#191715]">
                <a
                  href={buildCategoryPath(group.key)}
                  onClick={(e) =>
                    handleNavClick(e, buildCategoryPath(group.key), onNavigate)
                  }
                  className="hover:text-[#A9311D] hover:underline"
                >
                  {group.nameKo}
                </a>
              </h2>
              <a
                href={genrankCategoryUrl(group.key)}
                target="_blank"
                rel="noreferrer"
                className="shrink-0 whitespace-nowrap text-xs font-bold text-[#146B4A] hover:underline"
              >
                GenRank 분야 ↗
              </a>
            </div>

            <ul className="mt-3 divide-y divide-[#DCD5C9] rounded-xl border border-[#DCD5C9] bg-white">
              {group.questions.map((q) => {
                const qHref = buildQuestionPath(q.slug);
                return (
                  <li
                    key={q.slug}
                    className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap text-[11px]">
                        {q.audit ? (
                          <span className="shrink-0 whitespace-nowrap rounded bg-[#E6F3ED] px-2 py-0.5 font-bold text-[#0E4D35]">
                            실측 감사 완료
                          </span>
                        ) : (
                          <span className="shrink-0 whitespace-nowrap rounded bg-[#EFECE7] px-2 py-0.5 font-semibold text-[#59534B]">
                            순위 집계 포함
                          </span>
                        )}
                        {q.status === 'retired' && (
                          <span className="shrink-0 whitespace-nowrap rounded bg-[#EFECE7] px-2 py-0.5 font-bold text-[#59534B]">
                            종료
                          </span>
                        )}
                        <span className="shrink-0 whitespace-nowrap text-[#59534B] tabular-nums">
                          {q.weeks_measured}주 측정
                        </span>
                      </div>

                      <a
                        href={qHref}
                        onClick={(e) => handleNavClick(e, qHref, onNavigate)}
                        className="mt-1.5 block text-sm font-bold text-[#191715] break-keep hover:text-[#A9311D] hover:underline"
                      >
                        {q.text}
                      </a>

                      {q.audit && (
                        <p className="mt-1 text-xs text-[#59534B] tabular-nums">
                          응답 {q.audit.totalResponses}건 · 공식 결합 {q.audit.officialRouteMentions}건 ({q.audit.officialRouteRatePct}%) · 가격 {q.audit.priceMentionRatePct}% · 인앱 경고 {q.audit.inAppWarningRatePct}%
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-3 text-xs">
                      <a
                        href={qHref}
                        onClick={(e) => handleNavClick(e, qHref, onNavigate)}
                        className="font-bold text-[#191715] hover:text-[#A9311D] hover:underline"
                      >
                        분석 보기 →
                      </a>
                      <a
                        href={genrankQuestionUrl(q.slug)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-bold text-[#146B4A] hover:underline"
                      >
                        GenRank ↗
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
