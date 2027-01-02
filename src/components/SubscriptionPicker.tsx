import { useRef, useState, type MouseEvent } from 'react';
import { genrankEntityUrl } from '../engine/aiTax';
import {
  BRANDS,
  CARRIER_LABELS,
  CATEGORY_META,
  PRESETS,
} from '../engine/catalog';
import { useSlidingIndicator } from '../hooks/useMotion';
import { buildBrandPath } from '../router';
import { ScrollRevealSection } from './ScrollRevealSection';
import type {
  BrandDef,
  Carrier,
  FlexibilityScore,
  PresetDef,
  UiCategory,
  UserConstraints,
} from '../engine/types';

interface SubscriptionPickerProps {
  selectedBrandIds: string[];
  onToggleBrand: (brandId: string) => void;
  constraints: UserConstraints;
  onUpdateConstraints: (patch: Partial<UserConstraints>) => void;
  flexMap: Map<string, FlexibilityScore>;
  activePresetId: string | null;
  onApplyPreset: (preset: PresetDef) => void;
  onReset: () => void;
  filter?: 'all' | UiCategory;
  onFilterChange?: (next: 'all' | UiCategory) => void;
  brands?: BrandDef[];
  presets?: PresetDef[];
  onNavigate?: (href: string) => void;
}

const FILTER_TABS: Array<{ key: 'all' | UiCategory; label: string }> = [
  { key: 'all', label: '전체' },
  { key: 'ott', label: 'OTT' },
  { key: 'music', label: '영상·음악' },
  { key: 'reading', label: '독서' },
  { key: 'ai', label: 'AI' },
  { key: 'membership', label: '멤버십' },
];

const GRADE_STYLES: Record<string, string> = {
  S: 'bg-[var(--save-emerald-soft)] text-[var(--save-emerald)] border-[#A5D1BE]',
  A: 'bg-[#F3E5D5] text-[#4A2C17] border-[#D0B496]',
  B: 'bg-[#EFE7D3] text-[#5E5348] border-[#D8CCB6]',
  C: 'bg-[var(--warn-amber-soft)] text-[var(--warn-amber)] border-[#E5C18A]',
  D: 'bg-[var(--stamp-red-soft)] text-[var(--stamp-red)] border-[#E2C2B9]',
};

const CARRIERS: Carrier[] = ['MVNO', 'SKT', 'KT', 'LGU'];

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

export function SubscriptionPicker({
  selectedBrandIds,
  onToggleBrand,
  constraints,
  onUpdateConstraints,
  flexMap,
  activePresetId,
  onApplyPreset,
  onReset,
  filter: controlledFilter,
  onFilterChange,
  brands = BRANDS,
  presets = PRESETS,
  onNavigate,
}: SubscriptionPickerProps) {
  const [internalFilter, setInternalFilter] = useState<'all' | UiCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const activeFilter = controlledFilter ?? internalFilter;
  const setFilter = (next: 'all' | UiCategory) => {
    if (onFilterChange) {
      onFilterChange(next);
    } else {
      setInternalFilter(next);
    }
  };

  const tablistRef = useRef<HTMLDivElement | null>(null);
  const tabIndicator = useSlidingIndicator(tablistRef, activeFilter);
  const carrierIdx = Math.max(0, CARRIERS.indexOf(constraints.carrier));
  const selectedSet = new Set(selectedBrandIds);
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const categoryFiltered =
    activeFilter === 'all'
      ? brands
      : brands.filter((b) => b.uiCategory === activeFilter);
  const visibleBrands = normalizedQuery
    ? categoryFiltered.filter(
        (b) =>
          b.name.toLowerCase().includes(normalizedQuery) ||
          b.tierLabel.toLowerCase().includes(normalizedQuery) ||
          b.id.toLowerCase().includes(normalizedQuery),
      )
    : categoryFiltered;

  const toggleOwned = (id: string) => {
    const exists = constraints.ownedMemberships.includes(id);
    onUpdateConstraints({
      ownedMemberships: exists
        ? constraints.ownedMemberships.filter((m) => m !== id)
        : [...constraints.ownedMemberships, id],
    });
  };

  return (
    <ScrollRevealSection id="sec-picker" ariaLabel="01 구독 고르기">
      <div
        id="subscription-picker"
        className="gogung-panel rounded-2xl p-5 sm:p-7 2xl:p-9"
      >
      {/* Tab 1 Scoped Quick Preset Rail (single-line scrollable on mobile) */}
      <div className="mb-4 flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar sm:gap-2">
        <span className="font-mono-label mr-1 shrink-0 whitespace-nowrap text-[10px] font-bold text-[var(--ink-secondary)]">
          PRESET
        </span>
        {presets.map((preset) => {
          const active = activePresetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset)}
              className={`tap-target peel-press shrink-0 cursor-pointer rounded-full border px-3.5 py-2 text-[11.5px] font-bold whitespace-nowrap sm:text-xs ${
                active
                  ? 'border-[#7A4B2A] bg-[#7A4B2A] text-[#FFFDF7]'
                  : 'border-[var(--border-subtle)] bg-[#FFFDF7] text-[var(--ink-primary)] hover:border-[#7A4B2A]'
              }`}
            >
              {active ? '• ' : ''}
              {preset.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onReset}
          className="tap-target peel-press shrink-0 cursor-pointer whitespace-nowrap px-2.5 text-xs font-semibold text-[var(--ink-secondary)] underline underline-offset-4 hover:text-[var(--ink-primary)]"
        >
          초기화
        </button>
      </div>

      {/* Editorial Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-2 border-t border-[var(--border-subtle)] pt-4">
        <div>
          <p className="font-mono-label text-[10px] font-bold text-[#7A4B2A]">
            01 / SUBSCRIPTIONS
          </p>
          <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-[var(--ink-primary)]">
            도마에 올릴 구독 고르기
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
            선택 즉시 감자와 영수증이 갱신됩니다 · 현재{' '}
            <strong className="text-[var(--ink-primary)] tabular-nums">
              {selectedBrandIds.length}종
            </strong>{' '}
            선택
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="brand-picker-search" className="sr-only">
            구독 브랜드 검색
          </label>
          <input
            id="brand-picker-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="브랜드 검색 (예: 넷플릭스)"
            className="min-h-[38px] w-44 rounded-lg border border-[#D8CCB6] bg-[#FFFDF7] px-3 text-base text-[#1F1A16] placeholder:text-[#786D61] focus:border-[#7A4B2A] sm:w-52 sm:text-xs"
          />
          {activeFilter !== 'all' && (
            <a
              href={CATEGORY_META[activeFilter].genrankUrl}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 whitespace-nowrap text-xs font-bold text-[var(--save-emerald)] underline underline-offset-2"
            >
              GenRank 순위 근거 ↗
            </a>
          )}
        </div>
      </div>

      {/* Single-Row Sliding Underline Category Tabs */}
      <div
        ref={tablistRef}
        role="tablist"
        aria-label="구독 카테고리 필터"
        className="relative mt-4 flex flex-nowrap gap-4 overflow-x-auto no-scrollbar border-b border-[var(--border-subtle)] sm:gap-6"
      >
        {FILTER_TABS.map((t) => {
          const active = activeFilter === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              data-tab-key={t.key}
              aria-selected={active}
              onClick={() => setFilter(t.key)}
              className={`tap-target relative shrink-0 cursor-pointer pb-2 text-sm font-bold whitespace-nowrap transition-colors ${
                active
                  ? 'text-[var(--ink-primary)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {t.label}
            </button>
          );
        })}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 h-[2px] bg-[#7A4B2A] transition-[transform,width,opacity] duration-200"
          style={{
            width: tabIndicator.ready ? `${tabIndicator.width}px` : '0px',
            transform: `translateX(${tabIndicator.left}px)`,
            opacity: tabIndicator.ready ? 1 : 0,
            transitionTimingFunction: 'var(--ease-out)',
          }}
        />
      </div>

      {/* Empty Search Result State */}
      {visibleBrands.length === 0 ? (
        <div
          role="status"
          className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-[#D8CCB6] bg-[#F6F1E3] p-4 text-xs text-[#5E5348] sm:flex-row sm:items-center"
        >
          <p className="font-semibold break-keep">
            {searchQuery.trim()
              ? `검색어 '${searchQuery.trim()}'와 일치하는 구독이 없습니다.`
              : '선택한 분류에 표시할 구독이 없습니다.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setFilter('all');
            }}
            className="tap-target peel-press shrink-0 cursor-pointer rounded-lg border border-[#7A4B2A] bg-[#FFFDF7] px-3.5 py-2 font-bold text-[#4A2C17] hover:bg-[#F3E5D5]"
          >
            검색·필터 초기화
          </button>
        </div>
      ) : (
      /* Compact Responsive Grid (2-col mobile, 3-col tablet/desktop left col, 4-col 1536px+) */
      <div
        key={`${activeFilter}-${normalizedQuery}`}
        className="animate-gallery-fade mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 lg:grid-cols-3 2xl:grid-cols-4 2xl:gap-3"
      >
        {visibleBrands.map((brand) => {
          const checked = selectedSet.has(brand.id);
          const flex = flexMap.get(brand.id);
          const grade = flex?.grade ?? 'B';
          const brandHref = buildBrandPath(brand.id);
          return (
            <div
              key={brand.id}
              className={`studio-card-hover flex flex-col justify-between rounded-xl border ${
                checked
                  ? 'border-[#7A4B2A] bg-[#F3E5D5]/55 shadow-[inset_0_0_0_1px_#7A4B2A]'
                  : 'border-[var(--border-subtle)] bg-[#FFFDF7] hover:border-[#7A4B2A]/60'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleBrand(brand.id)}
                aria-pressed={checked}
                className="tap-target flex w-full cursor-pointer flex-col gap-1 px-2.5 pt-2.5 pb-1.5 text-left sm:px-3"
              >
                <div className="flex w-full min-w-0 items-center gap-1.5">
                  <span
                    className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border text-[10px] font-bold transition-colors ${
                      checked
                        ? 'animate-check-pop border-[#7A4B2A] bg-[#7A4B2A] text-[#FFFDF7]'
                        : 'border-[#CBB99B] bg-[#FFFDF7] text-transparent'
                    }`}
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                  <span className="truncate text-[12.5px] font-extrabold text-[var(--ink-primary)] sm:text-[13px]">
                    {brand.name}
                  </span>
                </div>
                <span className="w-full truncate pl-5 text-[10.5px] text-[var(--ink-secondary)] sm:text-[11px]">
                  {brand.tierLabel}
                </span>
              </button>

              <div className="flex flex-nowrap items-center justify-between gap-1 border-t border-[var(--border-subtle)]/70 px-2.5 text-[10px] sm:px-3 sm:text-[10.5px]">
                <span className="flex min-w-0 shrink-0 items-center gap-1 whitespace-nowrap">
                  <span
                    className={`rounded border px-1 py-0.5 text-[9.5px] font-extrabold leading-none tabular-nums sm:text-[10px] ${
                      GRADE_STYLES[grade]
                    }`}
                    title="구독 유연성 등급"
                  >
                    {grade}
                  </span>
                  <a
                    href={genrankEntityUrl(brand.genrankSlug)}
                    target="_blank"
                    rel="noreferrer"
                    className="whitespace-nowrap font-bold tabular-nums text-[#235D3A] hover:underline"
                  >
                    {flex?.rank ? `GenRank #${flex.rank} ↗` : 'GenRank ↗'}
                  </a>
                </span>
                <a
                  href={brandHref}
                  onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                  aria-label={`${brand.name} 상세 보기`}
                  className="tap-target inline-flex shrink-0 items-center whitespace-nowrap px-1 font-bold text-[var(--ink-secondary)] hover:text-[#7A4B2A] hover:underline hover:underline-offset-2"
                >
                  상세 →
                </a>
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Preferences Panel */}
      <div className="mt-5 border-t border-[var(--border-subtle)] pt-5">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[var(--ink-primary)]">
            내 입맛 조건
          </h3>
          <span className="font-mono-label text-[10px] text-[var(--ink-secondary)]">
            01-B / PREFERENCES
          </span>
        </div>

        <div className="mt-3 space-y-3 2xl:grid 2xl:grid-cols-[1.15fr_1.45fr_0.9fr] 2xl:items-start 2xl:gap-6 2xl:space-y-0">
          {/* Equal-width 4-segment Carrier Control with Sliding Charcoal Thumb */}
          <div>
            <span className="mb-1.5 block text-xs font-bold text-[var(--ink-secondary)]">
              통신사
            </span>
            <div className="relative grid grid-cols-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-lg bg-[var(--ink-primary)] shadow-sm transition-transform duration-300"
                style={{
                  width: 'calc((100% - 8px) / 4)',
                  transform: `translateX(${carrierIdx * 100}%)`,
                  transitionTimingFunction: 'var(--ease-gogung)',
                }}
              />
              {CARRIERS.map((c) => {
                const active = constraints.carrier === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onUpdateConstraints({
                        carrier: c,
                        uplusVip: c === 'LGU' ? constraints.uplusVip : false,
                      })
                    }
                    className={`tap-target relative z-10 cursor-pointer whitespace-nowrap rounded-lg text-xs font-bold transition-colors sm:text-sm ${
                      active
                        ? 'text-[#F7F3EC]'
                        : 'text-[var(--ink-primary)] hover:text-[#000000]'
                    }`}
                  >
                    {CARRIER_LABELS[c]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conditions Toggle Grid */}
          <div>
            <span className="mb-1.5 hidden text-xs font-bold text-[var(--ink-secondary)] 2xl:block">
              할인 조건
            </span>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[var(--ink-primary)] sm:text-[13px]">
            <input
              type="checkbox"
              checked={constraints.allowAds}
              onChange={(e) =>
                onUpdateConstraints({ allowAds: e.target.checked })
              }
              className="h-4 w-4 shrink-0 accent-[#191715]"
            />
            광고형 허용
          </label>
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[var(--ink-primary)] sm:text-[13px]">
            <input
              type="checkbox"
              checked={constraints.allowContract}
              onChange={(e) =>
                onUpdateConstraints({ allowContract: e.target.checked })
              }
              className="h-4 w-4 shrink-0 accent-[#191715]"
            />
            12개월 약정
          </label>
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[var(--ink-primary)] sm:text-[13px]">
            <input
              type="checkbox"
              checked={constraints.allowAnnual}
              onChange={(e) =>
                onUpdateConstraints({ allowAnnual: e.target.checked })
              }
              className="h-4 w-4 shrink-0 accent-[#191715]"
            />
            연간 결제
          </label>
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[var(--ink-primary)] sm:text-[13px]">
            <input
              type="checkbox"
              checked={constraints.isStudent}
              onChange={(e) =>
                onUpdateConstraints({ isStudent: e.target.checked })
              }
              className="h-4 w-4 shrink-0 accent-[#191715]"
            />
            대학생 인증
          </label>
          {constraints.carrier === 'LGU' && (
            <label className="tap-target col-span-2 inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--stamp-red)] bg-[var(--stamp-red-soft)] px-3 py-1.5 text-xs font-bold text-[var(--stamp-red)] sm:text-[13px]">
              <input
                type="checkbox"
                checked={Boolean(constraints.uplusVip)}
                onChange={(e) =>
                  onUpdateConstraints({ uplusVip: e.target.checked })
                }
                className="h-4 w-4 shrink-0 accent-[#C43A24]"
              />
              U+ VIP콕 (-4,000원)
            </label>
          )}
            </div>
          </div>

          {/* Owned Memberships (clean block label + 2-col row) */}
          <div>
            <span className="mb-1.5 block text-xs font-bold text-[var(--ink-secondary)]">
              이미 쓰는 멤버십
            </span>
            <div className="grid grid-cols-2 gap-2">
              <label className="tap-target inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[var(--ink-primary)] sm:text-[13px]">
                <input
                  type="checkbox"
                  checked={constraints.ownedMemberships.includes('naver-membership')}
                  onChange={() => toggleOwned('naver-membership')}
                  className="h-4 w-4 shrink-0 accent-[#191715]"
                />
                네이버 멤버십
              </label>
              <label className="tap-target inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold transition-colors hover:border-[var(--ink-primary)] sm:text-[13px]">
                <input
                  type="checkbox"
                  checked={constraints.ownedMemberships.includes('coupang-wow')}
                  onChange={() => toggleOwned('coupang-wow')}
                  className="h-4 w-4 shrink-0 accent-[#191715]"
                />
                쿠팡 와우
              </label>
            </div>
          </div>
        </div>
      </div>
      </div>
    </ScrollRevealSection>
  );
}
