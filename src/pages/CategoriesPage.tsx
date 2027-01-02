import type { MouseEvent } from 'react';
import { GENRANK_BASE_URL, genrankCategoryUrl, genrankEntityUrl } from '../engine/aiTax';
import { isUnofficialDomain } from '../engine/audit';
import type {
  CatalogLedger,
  GenRankCategoryKey,
  SnapshotData,
} from '../engine/types';
import { buildBrandPath, buildCategoryPath } from '../router';

export interface CategoriesPageProps {
  snapshot: SnapshotData;
  catalog: CatalogLedger;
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

export function CategoriesPage({
  snapshot,
  catalog,
  onNavigate,
}: CategoriesPageProps) {
  const categories = ORDERED_CATEGORY_KEYS.map((key) => snapshot.categories[key]).filter(
    Boolean,
  );

  const brandByCategoryAndSlug = new Map(
    catalog.brands.map((b) => [`${b.genrankCategoryKey}:${b.genrankSlug}`, b]),
  );

  return (
    <div className="space-y-6">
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
          <span className="font-bold text-[#3A2415]">분야별 순위</span>
        </nav>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-serif-kr mt-1 text-2xl font-bold tracking-tight text-[#3A2415] sm:text-3xl">
              분야별 AI 추천 순위
            </h1>
            <p className="mt-2 max-w-2xl text-base text-[#6B4B2E] break-keep">
              5개 구독 분야의 주간 추천 순위, 측정 문항 수, 인용 도메인 현황을
              원본 데이터 기준으로 비교합니다.
            </p>
          </div>
          <div className="flex flex-col items-start gap-1 text-[13px] sm:items-end tabular-nums">
            <span className="font-semibold text-[#3A2415]">
              측정 주: {snapshot.weekStart} (GenRank v{snapshot.methodologyVersion})
            </span>
            <a
              href={GENRANK_BASE_URL}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#3A2415] underline underline-offset-2"
            >
              출처 GenRank.com ↗
            </a>
          </div>
        </div>
      </section>

      <section
        aria-label="분야 목록"
        className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6"
      >
        {categories.map((cat, index) => {
          const catHref = buildCategoryPath(cat.key);
          const auditedQuestions = cat.questions.filter((q) => Boolean(q.audit));
          const unofficial = cat.citations.domains.filter((d) => isUnofficialDomain(d.domain));
          const unofficialHits = unofficial.reduce((sum, d) => sum + d.responses, 0);
          const topRankings = cat.rankings.slice(0, 3);

          return (
            <article
              key={cat.key}
              className={`flex flex-col justify-between rounded-2xl bg-[#FFFDF7] p-5 ${
                index < 2 ? 'lg:col-span-3' : 'lg:col-span-2'
              } ${index === 0 ? 'md:max-lg:col-span-2' : ''}`}
            >
              <div>
                <div>
                    <h2 className="font-serif-kr text-lg font-bold text-[#3A2415]">
                      <a
                        href={catHref}
                        onClick={(e) => handleNavClick(e, catHref, onNavigate)}
                        className="hover:text-[#80603F] hover:underline hover:underline-offset-4"
                      >
                        {cat.nameKo}
                      </a>
                    </h2>
                    <p className="mt-0.5 text-[13px] text-[#6B4B2E] tabular-nums">
                      문항 {cat.questionsTotal}개 · 감사 {auditedQuestions.length}개 · 인용 답변 {cat.citations.answers}건
                    </p>
                    {unofficialHits > 0 && (
                      <p className="mt-1 text-[13px] text-[#A9311D] break-keep">
                        답변 {unofficialHits}개가 공식 판매처가 아닌{' '}
                        {unofficial.map((d) => d.domain).join(', ')}를 근거로 들었어요.
                      </p>
                    )}
                </div>

                <ol className="mt-4 divide-y divide-[#E6D6B8] rounded-xl border border-[#E6D6B8] bg-[#FFFDF7]">
                  {topRankings.map((entry) => {
                    const matched = brandByCategoryAndSlug.get(`${cat.key}:${entry.slug}`);
                    const delta =
                      typeof entry.previous_rank === 'number'
                        ? entry.previous_rank - entry.rank
                        : 0;
                    return (
                      <li
                        key={entry.id}
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-[13px]"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="font-display font-bold text-[#6B4B2E] tabular-nums">
                            #{entry.rank}
                          </span>
                          {matched ? (
                            <a
                              href={buildBrandPath(matched.id)}
                              onClick={(e) =>
                                handleNavClick(e, buildBrandPath(matched.id), onNavigate)
                              }
                              className="truncate font-bold text-[#3A2415] hover:text-[#80603F] hover:underline"
                            >
                              {matched.name}
                            </a>
                          ) : (
                            <a
                              href={genrankEntityUrl(entry.slug)}
                              target="_blank"
                              rel="noreferrer"
                              className="truncate font-bold text-[#3A2415] hover:text-[#80603F] hover:underline"
                            >
                              {entry.name} ↗
                            </a>
                          )}
                        </div>
                        {delta !== 0 ? (
                          <span
                            className={`shrink-0 font-bold tabular-nums ${
                              delta > 0 ? 'text-[#4B6F1B]' : 'text-[#A9311D]'
                            }`}
                          >
                            {delta > 0 ? `↑${delta}` : `↓${Math.abs(delta)}`}
                          </span>
                        ) : (
                          <span className="shrink-0 text-[#6B4B2E]">—</span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6D6B8] pt-3 text-[13px]">
                <a
                  href={catHref}
                  onClick={(e) => handleNavClick(e, catHref, onNavigate)}
                  className="font-bold text-[#3A2415] hover:text-[#80603F] hover:underline underline-offset-4"
                >
                  상세 순위·모델 비교 →
                </a>
                <a
                  href={genrankCategoryUrl(cat.key)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-[#3A2415] hover:underline underline-offset-2"
                >
                  GenRank 원문 ↗
                </a>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
