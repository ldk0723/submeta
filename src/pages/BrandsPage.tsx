import { useMemo, useState } from 'react';
import { MiniPotato } from '../components/MiniPotato';
import { handleNavClick } from '../components/navClick';
import { PageHeader } from '../components/PageHeader';
import { GENRANK_BASE_URL, genrankEntityUrl } from '../engine/aiTax';
import { CATEGORY_META } from '../engine/catalog';
import { describeModelSupport, FLEXIBILITY_NOTE } from '../engine/flexibilityParts';
import type { CatalogLedger, FlexibilityScore, SnapshotData, UiCategory } from '../engine/types';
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
  { key: 'music', label: '음악' },
  { key: 'reading', label: '독서' },
  { key: 'membership', label: '멤버십' },
];

const won = (value: number) => `월 ${value.toLocaleString('ko-KR')}원`;

export function BrandsPage({ snapshot, catalog, flexibilityScores, onNavigate }: BrandsPageProps) {
  const [filter, setFilter] = useState<'all' | UiCategory>('all');
  const [query, setQuery] = useState('');

  const flexById = useMemo(
    () => new Map(flexibilityScores.map((s) => [s.brandId, s])),
    [flexibilityScores],
  );

  const visibleBrands = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    return catalog.brands
      .filter((b) => filter === 'all' || b.uiCategory === filter)
      .filter((b) => `${b.name} ${b.tierLabel} ${b.id}`.toLowerCase().includes(trimmed))
      .sort((a, b) => {
        const ra = flexById.get(a.id)?.rank ?? 999;
        const rb = flexById.get(b.id)?.rank ?? 999;
        return ra - rb || a.name.localeCompare(b.name, 'ko-KR');
      });
  }, [catalog.brands, filter, query, flexById]);

  return (
    <div className="space-y-7">
      <PageHeader
        here="구독별 요금"
        title={`구독 ${catalog.brands.length}개, 얼마까지 깎일까요?`}
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        catalogCheckedAt={catalog.catalogCheckedAt}
        genrankHref={GENRANK_BASE_URL}
        art={<MiniPotato peeledPct={45} />}
        onNavigate={onNavigate}
      >
        <p>
          감자 껍질이 많이 벗겨진 구독일수록 정가보다 많이 싸져요. 한 달씩 결제할 때 가장 싼 공식
          가격이고, 광고형처럼 낮은 요금제도 들어 있어요.
        </p>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="분야 고르기">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className="chip"
            >
              {f.label}
            </button>
          ))}
        </div>
        <label className="w-full sm:ml-auto sm:w-72">
          <span className="sr-only">구독 찾기</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="구독 이름으로 찾기"
            className="tap-target w-full rounded-full border border-[#CDB48F] bg-[#FFFDF7] px-5 text-base placeholder:text-[#80603F]"
          />
        </label>
      </div>

      {visibleBrands.length === 0 ? (
        <p className="text-base">
          찾는 구독이 없어요. 다른 이름으로 찾거나 분야를 전체로 바꿔 보세요.
        </p>
      ) : (
        <ul
          aria-label="구독 목록"
          className="grid gap-x-12 border-t border-[#CDB48F] text-base lg:grid-cols-2"
        >
          {visibleBrands.map((brand) => {
            const flex = flexById.get(brand.id);
            const href = buildBrandPath(brand.id);
            const directKrw = flex?.directPriceKrw ?? brand.directPriceKrw;
            const bestKrw = flex?.bestPriceKrw ?? directKrw;
            const savedPct = Math.max(0, (1 - bestKrw / Math.max(1, directKrw)) * 100);
            return (
              <li
                key={brand.id}
                className="flex items-center gap-4 border-b border-[#E6D6B8] py-4 sm:gap-5"
              >
                <MiniPotato peeledPct={savedPct} className="w-14 shrink-0 sm:w-20" />
                <div className="min-w-0 flex-1 break-keep">
                  <h2 className="font-serif-kr text-lg">
                    <a
                      href={href}
                      onClick={(e) => handleNavClick(e, href, onNavigate)}
                      className="hover:underline hover:underline-offset-4"
                    >
                      {brand.name}
                    </a>
                  </h2>
                  <p className="text-[15px] text-[#6B4B2E] tabular-nums break-keep">
                    {CATEGORY_META[brand.uiCategory].label}{' '}
                    {flex?.rank ? `${flex.rank}위` : '순위 밖'}
                    {flex && `, ${describeModelSupport(flex.supportedModels, flex.totalModels)}`}
                  </p>
                  <p className="text-sm text-[#6B4B2E] tabular-nums">
                    {flex && `갈아타기 점수 ${flex.totalScore}점 `}
                    <a
                      href={genrankEntityUrl(brand.genrankSlug)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${brand.name} GenRank 원문`}
                      className="text-link whitespace-nowrap"
                    >
                      GenRank 원문
                    </a>
                  </p>
                </div>
                <p className="shrink-0 text-right tabular-nums">
                  {bestKrw < directKrw && (
                    <s className="block text-sm text-[#80603F]">{won(directKrw)}</s>
                  )}
                  <span className="font-jua text-xl whitespace-nowrap">{won(bestKrw)}</span>
                </p>
              </li>
            );
          })}
        </ul>
      )}
      <p className="max-w-[46em] text-sm text-[#6B4B2E] break-keep">
        갈아타기 점수는 {FLEXIBILITY_NOTE}
      </p>
    </div>
  );
}
