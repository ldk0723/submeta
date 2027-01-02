import { MiniPotato } from '../components/MiniPotato';
import { handleNavClick } from '../components/navClick';
import { PageHeader } from '../components/PageHeader';
import { describeRankMove, getSproutTrend, Sprout } from '../components/Sprout';
import { GENRANK_BASE_URL, genrankCategoryUrl, genrankEntityUrl } from '../engine/aiTax';
import { isUnofficialDomain } from '../engine/audit';
import type { CatalogLedger, GenRankCategoryKey, SnapshotData } from '../engine/types';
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

export function CategoriesPage({ snapshot, catalog, onNavigate }: CategoriesPageProps) {
  const categories = ORDERED_CATEGORY_KEYS.map((key) => snapshot.categories[key]).filter(Boolean);
  const brandByCategoryAndSlug = new Map(
    catalog.brands.map((b) => [`${b.genrankCategoryKey}:${b.genrankSlug}`, b]),
  );

  return (
    <div className="space-y-9">
      <PageHeader
        here="분야별 순위"
        title="AI는 어떤 구독을 가장 많이 추천할까요?"
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        genrankHref={GENRANK_BASE_URL}
        art={<MiniPotato />}
        onNavigate={onNavigate}
      >
        <p>
          ChatGPT, Gemini 같은 AI 여섯 개에 물어 모은 분야별 1~3위예요. 지난주보다 순위가 오른
          구독은 싹이 크게 자라 있어요.
        </p>
      </PageHeader>

      <section aria-label="분야 목록" className="grid gap-x-10 gap-y-10 md:grid-cols-2">
        {categories.map((cat, index) => {
          const catHref = buildCategoryPath(cat.key);
          const unofficial = cat.citations.domains.filter((d) => isUnofficialDomain(d.domain));
          const unofficialHits = unofficial.reduce((sum, d) => sum + d.responses, 0);

          return (
            <article key={cat.key} className={index === 0 ? 'md:col-span-2' : ''}>
              <h2 className="font-serif-kr text-2xl">
                <a
                  href={catHref}
                  onClick={(e) => handleNavClick(e, catHref, onNavigate)}
                  className="hover:underline hover:underline-offset-4"
                >
                  {cat.nameKo}
                </a>
              </h2>
              <ol className="mt-3 grid grid-cols-3 gap-2 rounded-[24px] bg-[#6B4322] px-2 py-5 text-center text-[#FFF6DF]">
                {cat.rankings.slice(0, 3).map((entry) => {
                  const matched = brandByCategoryAndSlug.get(`${cat.key}:${entry.slug}`);
                  const nameClass =
                    'tap-target inline-flex items-center justify-center font-semibold leading-tight break-keep hover:underline';
                  return (
                    <li key={entry.id} className="min-w-0">
                      <Sprout
                        trend={getSproutTrend(entry.rank, entry.previous_rank)}
                        className="mx-auto w-16 sm:w-24"
                      />
                      {matched ? (
                        <a
                          href={buildBrandPath(matched.id)}
                          onClick={(e) => handleNavClick(e, buildBrandPath(matched.id), onNavigate)}
                          className={nameClass}
                        >
                          {matched.name}
                        </a>
                      ) : (
                        <a
                          href={genrankEntityUrl(entry.slug)}
                          target="_blank"
                          rel="noreferrer"
                          className={nameClass}
                        >
                          {entry.name}
                        </a>
                      )}
                      <p className="text-sm tabular-nums sm:text-[15px]">
                        {describeRankMove(entry.rank, entry.previous_rank)}
                      </p>
                    </li>
                  );
                })}
              </ol>
              {unofficialHits > 0 && (
                <p className="mt-3 text-[15px] text-[#A9311D] break-keep">
                  답변 {unofficialHits}개가 공식 판매처가 아닌{' '}
                  {unofficial.map((d) => d.domain).join(', ')}를 근거로 들었어요.
                </p>
              )}
              <p className="mt-2 flex flex-wrap gap-x-5 text-base">
                <a
                  href={catHref}
                  onClick={(e) => handleNavClick(e, catHref, onNavigate)}
                  aria-label={`${cat.nameKo} 순위와 요금 모두 보기`}
                  className="text-link tap-target inline-flex items-center"
                >
                  순위와 요금 모두 보기
                </a>
                <a
                  href={genrankCategoryUrl(cat.key)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${cat.nameKo} GenRank 원문`}
                  className="text-link tap-target inline-flex items-center"
                >
                  GenRank 원문
                </a>
              </p>
            </article>
          );
        })}
      </section>
    </div>
  );
}
