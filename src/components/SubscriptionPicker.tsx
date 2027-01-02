import { useEffect, useState } from 'react';
import { genrankEntityUrl, genrankQuestionUrl } from '../engine/aiTax';
import { findHigherPlan } from '../engine/aiPlans';
import { BRANDS, calcDynamicKrw, CATEGORY_META, DEFAULT_FX_RATE } from '../engine/catalog';
import type { ResolvedPreset } from '../engine/presets';
import type {
  AiPlanLevel,
  AiPlans,
  BrandDef,
  FlexibilityScore,
  PresetDef,
  UiCategory,
} from '../engine/types';
import { buildBrandPath } from '../router';
import { describeRankMove, getSproutTrend, Sprout } from './Sprout';
import { MiniPotato } from './MiniPotato';
import { handleNavClick } from './navClick';

export interface SubscriptionPickerProps {
  selectedBrandIds: string[];
  onToggleBrand: (brandId: string) => void;
  flexMap: Map<string, FlexibilityScore>;
  /** 고른 구독의 월 정가 합계. 첫 화면 감자의 시작 금액과 같은 값을 넘긴다. */
  totalKrw: number;
  weekStart: string;
  methodologyVersion: string;
  onApplyPreset: (preset: PresetDef) => void;
  naverClub?: boolean;
  onToggleNaverClub?: (on: boolean) => void;
  aiPlans?: AiPlans;
  onChangeAiPlan?: (brandId: string, level: AiPlanLevel | null) => void;
  fxRate?: number;
  /** 지금 조건으로 다 깎았을 때 금액 */
  peeledTotalKrw?: number;
  filter?: 'all' | UiCategory;
  onFilterChange?: (next: 'all' | UiCategory) => void;
  brands?: BrandDef[];
  presets?: ResolvedPreset[];
  onNavigate?: (href: string) => void;
}

const FILTER_TABS: Array<{ key: 'all' | UiCategory; label: string }> = [
  { key: 'all', label: '전체' },
  { key: 'ott', label: 'OTT' },
  { key: 'music', label: '음악' },
  { key: 'reading', label: '독서' },
  { key: 'ai', label: 'AI' },
  { key: 'membership', label: '멤버십' },
];

/** 펼치기 전에 보이는 아홉 가지. 기본으로 뽑혀 있는 감자와 싹이 번갈아 보이는 순서다. */
const FRONT_ROW_IDS = [
  'netflix',
  'claude',
  'youtube-premium',
  'tving',
  'naver-membership',
  'spotify',
  'chatgpt',
  'gemini',
  'coupang-wow',
];

const won = (value: number) => value.toLocaleString('ko-KR');

export function SubscriptionPicker({
  selectedBrandIds,
  onToggleBrand,
  flexMap,
  totalKrw,
  weekStart,
  methodologyVersion,
  onApplyPreset,
  naverClub = false,
  onToggleNaverClub,
  aiPlans,
  onChangeAiPlan,
  fxRate = DEFAULT_FX_RATE,
  peeledTotalKrw,
  filter = 'all',
  onFilterChange,
  brands = BRANDS,
  presets = [],
  onNavigate,
}: SubscriptionPickerProps) {
  const [expanded, setExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  // 앞줄에 없는 구독을 한 번 뽑으면, 접혀 있어도 밭에서 사라지지 않게 기억한다.
  const [keptIds, setKeptIds] = useState<string[]>(selectedBrandIds);
  useEffect(() => {
    setKeptIds((prev) => {
      const added = selectedBrandIds.filter((id) => !prev.includes(id));
      return added.length > 0 ? [...prev, ...added] : prev;
    });
  }, [selectedBrandIds]);

  const count = selectedBrandIds.length;
  const activePreset = presets.find(
    (preset) =>
      preset.brandIds.length === count &&
      preset.brandIds.every((id) => selectedBrandIds.includes(id)),
  );
  const query = searchQuery.trim().toLowerCase();
  const showAll = expanded || filter !== 'all' || query !== '';

  const ordered = [
    ...FRONT_ROW_IDS.flatMap((id) => brands.filter((b) => b.id === id)),
    ...brands.filter((b) => !FRONT_ROW_IDS.includes(b.id)),
  ];
  const isVisible = (brand: BrandDef) => {
    if (!showAll) {
      return (
        FRONT_ROW_IDS.includes(brand.id) ||
        keptIds.includes(brand.id) ||
        selectedBrandIds.includes(brand.id)
      );
    }
    return (
      (filter === 'all' || brand.uiCategory === filter) &&
      (query === '' ||
        [brand.name, brand.tierLabel, brand.id].some((text) =>
          text.toLowerCase().includes(query),
        ))
    );
  };
  const hasVisible = ordered.some(isVisible);

  const collapse = () => {
    setExpanded(false);
    setSearchQuery('');
    onFilterChange?.('all');
  };

  const planPriceKrw = (plan: { directPriceKrw: number; usdPrice?: number }) =>
    plan.usdPrice === undefined ? plan.directPriceKrw : calcDynamicKrw(plan.usdPrice, fxRate);
  const pickedAi = brands.filter(
    (brand) => brand.higherPlans?.length && selectedBrandIds.includes(brand.id),
  );

  const hasAiPlans = onChangeAiPlan !== undefined && pickedAi.length > 0;
  const hasNaverClub =
    onToggleNaverClub !== undefined &&
    (naverClub ||
      selectedBrandIds.includes('naver-membership') ||
      Boolean(activePreset?.constraints.naverClub));

  const replantAll = () => selectedBrandIds.forEach(onToggleBrand);

  return (
    <section
      id="subscription-picker"
      aria-labelledby="potato-field-heading"
      className="potato-field -mx-4 scroll-mt-32 bg-[#6B4322] px-4 pt-9 text-[#FFF6DF] sm:mx-0 sm:rounded-[28px] sm:px-8 sm:pt-11"
    >
      <h2
        id="potato-field-heading"
        className="font-serif-kr text-[28px] leading-tight sm:text-[36px]"
      >
        감자밭에서 내 구독 캐기
      </h2>
      <p className="mt-2 max-w-[46em] text-base break-keep">
        쓰는 구독을 톡 뽑으면 내 감자가 커져요. 싹이 클수록 이번 주 AI 추천 순위가 오른
        구독이에요.
      </p>

      {showAll && (
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label="구독 분야"
            className="no-scrollbar flex gap-5 overflow-x-auto"
          >
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                aria-pressed={filter === tab.key}
                onClick={() => {
                  setExpanded(true);
                  onFilterChange?.(tab.key);
                }}
                className={`tap-target shrink-0 cursor-pointer border-b-2 text-[15px] whitespace-nowrap ${
                  filter === tab.key
                    ? 'border-[#FFF6DF] font-bold'
                    : 'border-transparent font-medium hover:border-[#B9854D]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="brand-picker-search" className="sr-only">
              구독 이름 검색
            </label>
            <input
              id="brand-picker-search"
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="구독 이름 검색"
              className="tap-target w-full min-w-0 rounded-full bg-[#FCF5E3] px-4 text-base text-[#3A2415] placeholder:text-[#80603F] sm:w-52"
            />
          </div>
        </div>
      )}

      {/* 접혀 있어도 모든 구독과 GenRank 링크가 첫 HTML에 남도록 숨기기만 한다. */}
      <ul
        className={`mt-5 grid grid-cols-3 gap-x-1 gap-y-3 sm:grid-cols-5 lg:grid-cols-9 ${
          hasVisible ? '' : 'hidden'
        }`}
      >
        {ordered.map((brand) => {
          const picked = selectedBrandIds.includes(brand.id);
          const flex = flexMap.get(brand.id);
          const plan = findHigherPlan(brand, aiPlans?.[brand.id]);
          const brandHref = buildBrandPath(brand.id);
          return (
            <li key={brand.id} className={isVisible(brand) ? 'min-w-0' : 'hidden'}>
              <button
                type="button"
                onClick={() => onToggleBrand(brand.id)}
                aria-pressed={picked}
                className={`plant-button flex h-[calc(100%-44px)] flex-col justify-start w-full cursor-pointer rounded-[18px] px-1 pb-2.5 text-center leading-snug ${
                  picked ? 'bg-[#85562F]' : 'hover:bg-[#764B27]'
                }`}
              >
                <Sprout
                  trend={getSproutTrend(flex?.rank, flex?.previousRank)}
                  picked={picked}
                  className="mx-auto block w-full max-w-[104px]"
                />
                <span className="block text-[15px] font-semibold break-keep">{brand.name}</span>
                <span className="mt-0.5 block text-[13px] tabular-nums">
                  {describeRankMove(flex?.rank, flex?.previousRank)}
                </span>
                <span className="block text-[13px] tabular-nums">
                  월{' '}
                  {won(plan ? planPriceKrw(plan) : (flex?.directPriceKrw ?? brand.directPriceKrw))}원
                </span>
              </button>
              <div className="flex items-center justify-center gap-2.5 text-[13px] whitespace-nowrap">
                <a
                  href={genrankEntityUrl(brand.genrankSlug)}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${brand.name} GenRank 원문`}
                  className="tap-target inline-flex items-center underline underline-offset-2"
                >
                  GenRank
                </a>
                <a
                  href={brandHref}
                  onClick={(event) => handleNavClick(event, brandHref, onNavigate)}
                  aria-label={`${brand.name} 상세 보기`}
                  className="tap-target inline-flex items-center underline underline-offset-2"
                >
                  상세
                </a>
              </div>
            </li>
          );
        })}
      </ul>

      {!hasVisible && (
        <p role="status" className="mt-6 text-base">
          '{searchQuery.trim()}'와 맞는 구독이 이 밭에는 없어요.
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-x-5 text-[15px]">
        <button
          type="button"
          aria-expanded={showAll}
          onClick={() => (showAll ? collapse() : setExpanded(true))}
          className="tap-target cursor-pointer font-bold underline underline-offset-4"
        >
          {showAll ? '접기' : `${brands.length}개 모두 보기`}
        </button>
        {count > 0 && (
          <button
            type="button"
            onClick={replantAll}
            className="tap-target cursor-pointer underline underline-offset-4"
          >
            모두 다시 심기
          </button>
        )}
        {filter !== 'all' && (
          <a
            href={CATEGORY_META[filter].genrankUrl}
            target="_blank"
            rel="noreferrer"
            className="tap-target inline-flex items-center underline underline-offset-4"
          >
            {CATEGORY_META[filter].label} GenRank 순위
          </a>
        )}
      </div>

      <div className="mt-4 grid gap-x-14 gap-y-5 lg:grid-cols-[repeat(auto-fit,minmax(26rem,1fr))]">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-[15px]">
            <span className="mr-1 font-semibold">한 번에 캐기</span>
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                aria-pressed={activePreset === preset}
                onClick={() => onApplyPreset(preset)}
                className={`tap-target cursor-pointer rounded-full px-4 font-medium whitespace-nowrap ${
                  activePreset === preset
                    ? 'bg-[#FCF5E3] text-[#3A2415]'
                    : 'bg-[#563519] hover:bg-[#4A2D14]'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {activePreset && (
            <div className="mt-3 max-w-[46em] text-[15px] leading-relaxed break-keep">
              <p className="font-semibold">{activePreset.description}</p>
              {activePreset.evidence.length > 0 && (
                <>
                  <ul className="mt-1">
                    {activePreset.evidence.map((item) => (
                      <li key={item.brandId}>
                        {brands.find((brand) => brand.id === item.brandId)?.name}
                        {item.mentionedAs && `(${item.mentionedAs} 기준)`}:{' '}
                        <a
                          href={genrankQuestionUrl(item.questionSlug)}
                          target="_blank"
                          rel="noreferrer"
                          className="underline underline-offset-4"
                        >
                          {item.questionText}
                        </a>{' '}
                        답변 {item.trials}개 중 {item.mentions}개
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-sm">
                    최근 4주 GenRank 답변에 많이 나온 구독이에요. 질문은 감자 깎기가 골랐고, 이용자
                    수는 아니에요.
                  </p>
                </>
              )}
              {activePreset.note && <p className="mt-1 text-sm">{activePreset.note}</p>}
            </div>
          )}
        </div>
        {(hasAiPlans || hasNaverClub) && (
          <div className="space-y-4">
          {hasAiPlans && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[15px]">
              {pickedAi.map((brand) => (
                <label key={brand.id} className="flex max-w-full flex-wrap items-center gap-x-2.5 gap-y-1.5">
                  <span className="shrink-0 font-semibold">{brand.name} 요금제</span>
                  <select
                    value={aiPlans?.[brand.id] ?? ''}
                    onChange={(event) =>
                      onChangeAiPlan(brand.id, (event.target.value || null) as AiPlanLevel | null)
                    }
                    className="tap-target min-w-0 cursor-pointer rounded-full bg-[#FCF5E3] px-4 text-base text-[#3A2415] tabular-nums"
                  >
                    <option value="">기본 {won(planPriceKrw(brand))}원</option>
                    {brand.higherPlans?.map((plan) => (
                      <option key={plan.level} value={plan.level}>
                        {plan.label} {won(planPriceKrw(plan))}원
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
          {hasNaverClub && (
              <div className="text-[15px] leading-relaxed break-keep">
                <label className="tap-target inline-flex cursor-pointer items-center gap-2.5 font-semibold">
                  <input
                    type="checkbox"
                    checked={naverClub}
                    onChange={(e) => onToggleNaverClub(e.target.checked)}
                    className="h-5 w-5 shrink-0 accent-[#FCF5E3]"
                  />
                  2004~2008년생이라 네이버 멤버십이 1년 무료예요
                </label>
                <p className="text-sm">
                  스무살클럽에서 계정당 한 번 받고, 1년 뒤에는 월 4,900원이 더 나가요.
                  {peeledTotalKrw !== undefined &&
                    ` 지금 조건으로 다 깎으면 월 ${peeledTotalKrw.toLocaleString('ko-KR')}원이에요.`}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      <p className="mt-4 pb-6 text-sm">
        순위는 월요일마다 바뀌어요. 측정 주: {weekStart} (GenRank v{methodologyVersion}){' '}
        <a
          href="https://www.genrank.com/ko-kr"
          target="_blank"
          rel="noreferrer"
          className="whitespace-nowrap underline underline-offset-2"
        >
          출처 GenRank.com
        </a>
      </p>

      <div className="field-bar sticky bottom-0 z-20 -mx-4 flex items-center gap-3 bg-[#3A2415] px-4 py-3 sm:-mx-8 sm:rounded-b-[28px] sm:px-8">
        <span className="flex h-12 w-14 shrink-0 items-center justify-center" aria-hidden="true">
          {count > 0 && (
            <MiniPotato
              className="transition-[width] duration-300"
              style={{ width: `${Math.min(100, 40 + count * 10)}%` }}
            />
          )}
        </span>
        <p aria-live="polite" className="min-w-0 flex-1 text-sm leading-tight">
          {count > 0 ? (
            <>
              내 감자 {count}개
              <span className="font-jua mt-0.5 block text-[22px] whitespace-nowrap tabular-nums sm:text-[26px]">
                월 {won(totalKrw)}원
              </span>
            </>
          ) : (
            '쓰는 구독을 하나 이상 뽑아 주세요'
          )}
        </p>
        {count > 0 && (
          <a
            href="#potato-board"
            className="peel-press font-jua flex min-h-[52px] shrink-0 items-center justify-center rounded-full bg-[#FCF5E3] px-5 text-[17px] whitespace-nowrap text-[#3A2415] hover:bg-[#F1E2C3] sm:px-8 sm:text-xl"
          >
            <span className="hidden sm:inline">이 감자&nbsp;</span>깎으러 가기
          </a>
        )}
      </div>
    </section>
  );
}
