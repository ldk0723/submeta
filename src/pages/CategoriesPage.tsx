import type { MouseEvent } from 'react';
import { genrankCategoryUrl } from '../engine/aiTax';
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
              href={genrankCategoryUrl('software-ai-assistants')}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#3A2415] underline underline-offset-2"
            >
              GenRank 원본 순위 보기 ↗
            </a>
          </div>
        </div>
      </section>

      <section
        aria-label="분야 목록"
        className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
      >
        {categories.map((cat) => {
          const catHref = buildCategoryPath(cat.key);
          const auditedQuestions = cat.questions.filter((q) => Boolean(q.audit));
          const unofficialHits = cat.citations.domains
            .filter((d) => isUnofficialDomain(d.domain))
            .reduce((sum, d) => sum + d.responses, 0);
          const topRankings = cat.rankings.slice(0, 3);

          return (
            <article
              key={cat.key}
              className="flex flex-col justify-between rounded-2xl bg-[#FFFDF7] p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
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
                  </div>
                  {unofficialHits > 0 && (
                    <span className="shrink-0 rounded border border-[#E9BFAE] bg-[#FBE6DC] px-2 py-0.5 text-[13px] font-bold text-[#A9311D] tabular-nums">
                      비공식 {unofficialHits}건
                    </span>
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
                            <span className="truncate font-semibold text-[#3A2415]">
                              {entry.name}
                            </span>
                          )}
                        </div>
                        {delta !== 0 ? (
                          <span
                            className={`shrink-0 font-bold tabular-nums ${
                              delta > 0 ? 'text-[#3A2415]' : 'text-[#A9311D]'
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

      <section className="rounded-2xl bg-[#FFFDF7] p-5 sm:p-6">
        <h2 className="font-serif-kr text-lg font-bold text-[#3A2415]">
          5개 분야 측정 규모 비교
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left text-[13px] sm:text-sm">
            <thead>
              <tr className="border-b-2 border-[#3A2415] text-[13px] font-bold text-[#6B4B2E]">
                <th className="py-2.5 pr-4">분야</th>
                <th className="py-2.5 pr-4">측정 모델</th>
                <th className="py-2.5 pr-4">질문 수</th>
                <th className="py-2.5 pr-4">감사 완료</th>
                <th className="py-2.5 pr-4">인용 분석 답변</th>
                <th className="py-2.5 text-right">원본</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6D6B8] tabular-nums">
              {categories.map((cat) => {
                const auditedCount = cat.questions.filter((q) => Boolean(q.audit)).length;
                return (
                  <tr key={cat.key}>
                    <td className="py-3 pr-4 font-bold text-[#3A2415]">
                      <a
                        href={buildCategoryPath(cat.key)}
                        onClick={(e) =>
                          handleNavClick(e, buildCategoryPath(cat.key), onNavigate)
                        }
                        className="hover:text-[#80603F] hover:underline"
                      >
                        {cat.nameKo}
                      </a>
                    </td>
                    <td className="py-3 pr-4 text-[#6B4B2E]">
                      {cat.matrix.surfaces.length}종
                    </td>
                    <td className="py-3 pr-4 text-[#3A2415]">{cat.questionsTotal}개</td>
                    <td className="py-3 pr-4 text-[#3A2415]">{auditedCount}개</td>
                    <td className="py-3 pr-4 text-[#3A2415]">{cat.citations.answers}건</td>
                    <td className="py-3 text-right">
                      <a
                        href={genrankCategoryUrl(cat.key)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-bold text-[#3A2415] hover:underline"
                      >
                        GenRank ↗
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
