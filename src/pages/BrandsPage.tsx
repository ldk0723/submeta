import { useMemo, useState, type MouseEvent } from 'react';
import { genrankCategoryUrl, genrankEntityUrl } from '../engine/aiTax';
import { CATEGORY_META } from '../engine/catalog';
import type {
  CatalogLedger,
  FlexibilityScore,
  SnapshotData,
  UiCategory,
} from '../engine/types';
import { buildBrandPath } from '../router';

export interface BrandsPageProps {
  snapshot: SnapshotData;
  catalog: CatalogLedger;
  flexibilityScores: FlexibilityScore[];
  onNavigate?: (href: string) => void;
}

const FILTERS: Array<{ key: 'all' | UiCategory; label: string }> = [
  { key: 'all', label: '전체' },
  { key: 'ai', label: 'AI' },
  { key: 'ott', label: 'OTT' },
  { key: 'music', label: '영상·음악' },
  { key: 'reading', label: '독서' },
  { key: 'membership', label: '멤버십' },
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

function gradeBadgeClass(grade: string): string {
  if (grade === 'S' || grade === 'A') {
    return 'border-[#A5D1BE] bg-[#E6F3ED] text-[#0E4D35]';
  }
  if (grade === 'B') {
    return 'border-[#D4CAB8] bg-[#EFECE7] text-[#59534B]';
  }
  return 'border-[#E5B0A8] bg-[#FAEAE7] text-[#8C2818]';
}

export function BrandsPage({
  snapshot,
  catalog,
  flexibilityScores,
  onNavigate,
}: BrandsPageProps) {
  const [filter, setFilter] = useState<'all' | UiCategory>('all');
  const [query, setQuery] = useState('');

  const flexById = useMemo(
    () => new Map(flexibilityScores.map((s) => [s.brandId, s])),
    [flexibilityScores],
  );

  const visibleBrands = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    return catalog.brands
      .filter((b) => (filter === 'all' ? true : b.uiCategory === filter))
      .filter((b) =>
        trimmed
          ? b.name.toLowerCase().includes(trimmed) ||
            b.tierLabel.toLowerCase().includes(trimmed) ||
            b.id.toLowerCase().includes(trimmed)
          : true,
      )
      .sort((a, b) => {
        const ra = flexById.get(a.id)?.rank ?? 999;
        const rb = flexById.get(b.id)?.rank ?? 999;
        return ra - rb || a.name.localeCompare(b.name, 'ko-KR');
      });
  }, [catalog.brands, filter, query, flexById]);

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
          <span className="font-bold text-[#191715]">브랜드</span>
        </nav>

        <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-mono-label text-[10px] font-bold text-[#A9311D]">
              BRAND DIRECTORY
            </p>
            <h1 className="font-serif-kr mt-1 text-2xl font-bold tracking-tight text-[#191715] sm:text-3xl">
              구독 브랜드 요금·순위 도감
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-[#59534B] break-keep">
              등록된 {catalog.brands.length}개 구독 브랜드의 정가, 통신사별 공식
              결합 최저가, 유연성 등급과 모델 언급 현황을 확인합니다.
            </p>
          </div>
          <div className="flex flex-col items-start gap-1 text-xs sm:items-end tabular-nums">
            <span className="font-semibold text-[#191715]">
              측정 주: {snapshot.weekStart} (GenRank v{snapshot.methodologyVersion})
            </span>
            <span className="text-[#59534B]">
              요금 확인일: {catalog.catalogCheckedAt}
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

        <div className="mt-5 flex flex-col gap-3 border-t border-[#DCD5C9] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div
            className="flex min-w-0 max-w-full flex-nowrap gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap"
            role="group"
            aria-label="분야 필터"
          >
            {FILTERS.map((f) => {
              const active = filter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(f.key)}
                  className={`tap-target shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? 'border-[#191715] bg-[#191715] text-[#F7F3EC]'
                      : 'border-[#DCD5C9] bg-white text-[#59534B] hover:border-[#191715] hover:text-[#191715]'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
          <label className="block sm:w-64">
            <span className="sr-only">브랜드 검색</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="브랜드 또는 요금제 검색"
              className="tap-target w-full rounded-xl border border-[#DCD5C9] bg-white px-3.5 py-2 text-xs text-[#191715] placeholder:text-[#59534B]"
            />
          </label>
        </div>
      </section>

      {visibleBrands.length === 0 ? (
        <section className="rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-6 text-sm text-[#59534B]">
          조건에 맞는 브랜드가 없습니다. 필터나 검색어를 초기화해 주세요.
        </section>
      ) : (
        <section
          aria-label="브랜드 목록"
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {visibleBrands.map((brand) => {
            const flex = flexById.get(brand.id);
            const brandHref = buildBrandPath(brand.id);
            const savings = flex
              ? Math.max(0, flex.directPriceKrw - flex.bestPriceKrw)
              : 0;
            const iosExtra =
              brand.iosPriceKrw && brand.iosPriceKrw > (flex?.directPriceKrw ?? brand.directPriceKrw)
                ? brand.iosPriceKrw - (flex?.directPriceKrw ?? brand.directPriceKrw)
                : 0;

            return (
              <article
                key={brand.id}
                className="flex flex-col justify-between rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded border border-[#DCD5C9] bg-white px-2 py-0.5 text-[11px] font-bold text-[#59534B]">
                      {CATEGORY_META[brand.uiCategory].label}
                    </span>
                    {flex && (
                      <span
                        className={`rounded-md border px-2 py-0.5 text-xs font-extrabold tabular-nums ${gradeBadgeClass(
                          flex.grade,
                        )}`}
                      >
                        {flex.grade} · {flex.totalScore}
                      </span>
                    )}
                  </div>

                  <h2 className="mt-2.5 text-lg font-extrabold text-[#191715]">
                    <a
                      href={brandHref}
                      onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                      className="hover:text-[#A9311D] hover:underline hover:underline-offset-4"
                    >
                      {brand.name}
                    </a>
                  </h2>
                  <p className="mt-0.5 text-xs text-[#59534B]">{brand.tierLabel}</p>

                  {flex && (
                    <div className="mt-3 flex flex-nowrap items-center gap-x-2 whitespace-nowrap text-xs text-[#59534B] tabular-nums">
                      <span>순위 {flex.rank ? `#${flex.rank}` : '순위 외'}</span>
                      <span>·</span>
                      <span>
                        모델 합의 {flex.supportedModels}/{flex.totalModels}
                      </span>
                    </div>
                  )}

                  <div className="mt-3 rounded-xl border border-[#DCD5C9] bg-white p-3 tabular-nums">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs text-[#59534B]">직구독 정가</span>
                      <span className="text-xs font-semibold text-[#191715]">
                        월 {(flex?.directPriceKrw ?? brand.directPriceKrw).toLocaleString('ko-KR')}원
                      </span>
                    </div>
                    {flex && (
                      <div className="mt-1 flex items-baseline justify-between gap-2">
                        <span className="text-xs font-bold text-[#0E4D35]">공식 최적가</span>
                        <span className="font-display text-lg font-bold text-[#146B4A]">
                          월 {flex.bestPriceKrw.toLocaleString('ko-KR')}원
                        </span>
                      </div>
                    )}
                    {savings > 0 && (
                      <p className="mt-1 text-right text-[11px] font-bold text-[#A9311D]">
                        정가 대비 -{savings.toLocaleString('ko-KR')}원/월
                      </p>
                    )}
                    {iosExtra > 0 && (
                      <p className="mt-1 text-[11px] font-semibold text-[#7A4100]">
                        앱스토어 결제 시 +{iosExtra.toLocaleString('ko-KR')}원
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#DCD5C9] pt-3 text-xs">
                  <a
                    href={brandHref}
                    onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                    className="font-bold text-[#191715] hover:text-[#A9311D] hover:underline underline-offset-4"
                  >
                    통신사별 비교 →
                  </a>
                  <a
                    href={genrankEntityUrl(brand.genrankSlug)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-[#146B4A] hover:underline"
                  >
                    GenRank ↗
                  </a>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
