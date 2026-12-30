import type { MouseEvent } from 'react';
import { AiTaxHero } from '../components/AiTaxHero';
import { DataStatusBanner, type FetchStatus } from '../components/DataStatusBanner';
import { GenRankDiscoveries } from '../components/GenRankDiscoveries';
import { ReceiptSidebar } from '../components/ReceiptSidebar';
import { RouteAndSwapPanel } from '../components/RouteAndSwapPanel';
import { SubscriptionPicker } from '../components/SubscriptionPicker';
import {
  buildBrandPath,
  buildCategoryPath,
  buildQuestionPath,
} from '../router';
import type {
  AiModelProfile,
  GenRankDiscoverySet,
  WeeklyMover,
} from '../engine/aiTax';
import type {
  CatalogLedger,
  FlexibilityScore,
  OptimizeResult,
  PresetDef,
  SnapshotData,
  SwapSuggestion,
  UiCategory,
  UserConstraints,
} from '../engine/types';

export interface HomePageProps {
  snapshot: SnapshotData;
  catalog: CatalogLedger;
  fxRate: number;
  fetchStatus: FetchStatus;
  fetchError: string | null;
  editionSource: 'snapshot' | 'live' | 'fallback';
  onRetry: () => void;
  movers: WeeklyMover[];
  profiles: AiModelProfile[];
  activeProfileId: string;
  onSelectProfile: (profileId: string) => void;
  onApplyProfile: (profile: AiModelProfile) => void;
  discoveries: GenRankDiscoverySet;
  selectedBrandIds: string[];
  onToggleBrand: (brandId: string) => void;
  constraints: UserConstraints;
  onUpdateConstraints: (patch: Partial<UserConstraints>) => void;
  flexMap: Map<string, FlexibilityScore>;
  activePresetId: string | null;
  onApplyPreset: (preset: PresetDef) => void;
  onApplyDefaultPreset: () => void;
  onFillAiRank1: () => void;
  onReset: () => void;
  pickerFilter: 'all' | UiCategory;
  onPickerFilterChange: (next: 'all' | UiCategory) => void;
  result: OptimizeResult;
  swaps: SwapSuggestion[];
  onApplySwap: (swap: SwapSuggestion) => void;
  swapAppliedBanner: string | null;
  onUndoSwap: (() => void) | null;
  checkedSteps: Record<string, boolean>;
  onToggleStep: (stepKey: string) => void;
  onSaveCombo: () => void;
  onCopyLink: () => void;
  actionMessage: string | null;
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

const TOOL_LINKS = [
  {
    href: '/tools/budget',
    tag: 'TOOL 01',
    title: '월 예산 맞춤 설계',
    desc: '정한 예산 안에서 지지도가 높은 공식 조합을 찾습니다.',
  },
  {
    href: '/tools/benefits',
    tag: 'TOOL 02',
    title: '숨은 혜택 찾기',
    desc: '통신사·멤버십·대학생 조건으로 할인되는 미선택 구독을 확인합니다.',
  },
  {
    href: '/tools/split',
    tag: 'TOOL 03',
    title: '공식 공동·분담 정산',
    desc: '동일 가구 동시접속 상한과 1인 전용 제한을 반영해 나눕니다.',
  },
] as const;

export function HomePage({
  snapshot,
  catalog,
  fxRate,
  fetchStatus,
  fetchError,
  editionSource,
  onRetry,
  movers,
  profiles,
  activeProfileId,
  onSelectProfile,
  onApplyProfile,
  discoveries,
  selectedBrandIds,
  onToggleBrand,
  constraints,
  onUpdateConstraints,
  flexMap,
  activePresetId,
  onApplyPreset,
  onApplyDefaultPreset,
  onFillAiRank1,
  onReset,
  pickerFilter,
  onPickerFilterChange,
  result,
  swaps,
  onApplySwap,
  swapAppliedBanner,
  onUndoSwap,
  checkedSteps,
  onToggleStep,
  onSaveCombo,
  onCopyLink,
  actionMessage,
  onNavigate,
}: HomePageProps) {
  const bannerSource = editionSource === 'fallback' ? 'snapshot' : editionSource;
  const categoryList = Object.values(snapshot.categories);
  const auditedQuestions = categoryList.flatMap((cat) =>
    cat.questions
      .filter((q) => q.audit && q.audit.totalResponses > 0)
      .map((q) => ({
        slug: q.slug,
        text: q.text,
        categoryNameKo: cat.nameKo,
        officialMentions: q.audit!.officialRouteMentions,
        totalResponses: q.audit!.totalResponses,
        officialRatePct: q.audit!.officialRouteRatePct,
      })),
  );

  return (
    <div className="space-y-6 pb-20 lg:space-y-8 lg:pb-0">
      <DataStatusBanner
        status={fetchStatus}
        errorMessage={fetchError}
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        editionSource={bannerSource}
        onRetry={onRetry}
        movers={movers}
        onNavigate={onNavigate}
      />

      <AiTaxHero
        profiles={profiles}
        activeProfileId={activeProfileId}
        onSelectProfile={onSelectProfile}
        onApplyProfile={onApplyProfile}
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        catalogCheckedAt={catalog.catalogCheckedAt}
        fxRate={fxRate}
        onNavigate={onNavigate}
      />

      {/* 2-Column Diagnostic Workspace with Desktop Sticky Receipt Sidebar */}
      <div
        id="diagnostic-workspace"
        className="scroll-mt-20 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_390px] lg:items-start lg:gap-7"
      >
        <div className="min-w-0 space-y-6 lg:space-y-8">
          <SubscriptionPicker
            selectedBrandIds={selectedBrandIds}
            onToggleBrand={onToggleBrand}
            constraints={constraints}
            onUpdateConstraints={onUpdateConstraints}
            flexMap={flexMap}
            activePresetId={activePresetId}
            onApplyPreset={onApplyPreset}
            onReset={onReset}
            filter={pickerFilter}
            onFilterChange={onPickerFilterChange}
            brands={catalog.brands}
            presets={catalog.presets}
            onNavigate={onNavigate}
          />

          <RouteAndSwapPanel
            mode="both"
            result={result}
            swaps={swaps}
            onApplySwap={onApplySwap}
            swapAppliedBanner={swapAppliedBanner}
            onUndoSwap={onUndoSwap}
            onFillAiRank1={onFillAiRank1}
            onNavigate={onNavigate}
          />
        </div>

        <aside
          aria-label="절약 영수증 사이드바"
          className="min-w-0 lg:sticky lg:top-20 lg:max-h-[calc(100svh-5.5rem)] lg:overflow-y-auto lg:pr-1"
        >
          <ReceiptSidebar
            layout="sidebar"
            result={result}
            constraints={constraints}
            weekStart={snapshot.weekStart}
            methodologyVersion={snapshot.methodologyVersion}
            catalogCheckedAt={catalog.catalogCheckedAt}
            fxRate={fxRate}
            checkedSteps={checkedSteps}
            onToggleStep={onToggleStep}
            onSaveCombo={onSaveCombo}
            onCopyLink={onCopyLink}
            actionMessage={actionMessage}
            onFillAiRank1={onFillAiRank1}
            onApplyPreset={onApplyDefaultPreset}
            onNavigate={onNavigate}
          />
        </aside>
      </div>

      {/* GenRank 4 Discoveries */}
      <div id="genrank-discoveries" data-proof="true" className="scroll-mt-20">
        <GenRankDiscoveries
          discoveries={discoveries}
          weekStart={snapshot.weekStart}
          methodologyVersion={snapshot.methodologyVersion}
          onNavigate={onNavigate}
        />
      </div>

      {/* Directory Index (Categories, Brands, Audited Questions) */}
      <section
        aria-labelledby="directory-index-heading"
        className="space-y-5 rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-5 text-[#191715] sm:p-7"
      >
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#DCD5C9] pb-4">
          <div>
            <p className="font-mono-label text-[10px] font-bold text-[#A9311D]">
              DIRECTORY INDEX
            </p>
            <h2
              id="directory-index-heading"
              className="font-serif-kr mt-1 text-xl font-bold tracking-tight text-[#191715] sm:text-2xl"
            >
              분야·브랜드·질문 도감 색인
            </h2>
          </div>
          <span className="text-xs font-semibold text-[#59534B] tabular-nums">
            측정 주: {snapshot.weekStart} (GenRank v{snapshot.methodologyVersion})
          </span>
        </div>

        {/* 5 Categories */}
        <div>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-[#191715]">
              구독 분야 ({categoryList.length}개)
            </h3>
            <a
              href="/categories"
              onClick={(e) => handleNavClick(e, '/categories', onNavigate)}
              className="text-xs font-bold text-[#146B4A] hover:underline hover:underline-offset-2"
            >
              분야 전체 →
            </a>
          </div>
          <div className="flex flex-wrap gap-2">
            {categoryList.map((cat) => {
              const href = buildCategoryPath(cat.key);
              return (
                <a
                  key={cat.key}
                  href={href}
                  onClick={(e) => handleNavClick(e, href, onNavigate)}
                  className="tap-target inline-flex items-center gap-1.5 rounded-xl border border-[#DCD5C9] bg-white px-3.5 py-2 text-xs font-bold text-[#191715] transition-colors hover:border-[#191715]"
                >
                  <span>{cat.nameKo}</span>
                  <span className="font-semibold text-[#59534B] tabular-nums">
                    {cat.questionsTotal}문항
                  </span>
                </a>
              );
            })}
          </div>
        </div>

        {/* Brands */}
        <div className="border-t border-[#DCD5C9] pt-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-[#191715]">
              주요 구독 브랜드 ({catalog.brands.length}종)
            </h3>
            <a
              href="/brands"
              onClick={(e) => handleNavClick(e, '/brands', onNavigate)}
              className="text-xs font-bold text-[#146B4A] hover:underline hover:underline-offset-2"
            >
              브랜드 전체 →
            </a>
          </div>
          <div className="flex flex-wrap gap-2">
            {catalog.brands.map((brand) => {
              const href = buildBrandPath(brand.id);
              return (
                <a
                  key={brand.id}
                  href={href}
                  onClick={(e) => handleNavClick(e, href, onNavigate)}
                  className="tap-target inline-flex items-center rounded-full border border-[#DCD5C9] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#191715] transition-colors hover:border-[#191715]"
                >
                  {brand.name}
                </a>
              );
            })}
          </div>
        </div>

        {/* Audited Questions */}
        {auditedQuestions.length > 0 && (
          <div className="border-t border-[#DCD5C9] pt-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold text-[#191715]">
                실측 감사 완료 질문 ({auditedQuestions.length}건)
              </h3>
              <a
                href="/questions"
                onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
                className="text-xs font-bold text-[#146B4A] hover:underline hover:underline-offset-2"
              >
                질문 전체 ({snapshot.totalQuestions}개) →
              </a>
            </div>
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {auditedQuestions.map((q) => {
                const href = buildQuestionPath(q.slug);
                return (
                  <li key={q.slug}>
                    <a
                      href={href}
                      onClick={(e) => handleNavClick(e, href, onNavigate)}
                      className="tap-target flex items-center justify-between gap-3 rounded-xl border border-[#DCD5C9] bg-white px-3.5 py-2.5 text-xs transition-colors hover:border-[#191715]"
                    >
                      <span className="min-w-0 flex-1 break-keep">
                        <span className="block font-bold text-[#191715]">
                          {q.text}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-[#59534B]">
                          {q.categoryNameKo}
                        </span>
                      </span>
                      <span className="shrink-0 font-bold text-[#A9311D] tabular-nums whitespace-nowrap">
                        공식 {q.officialMentions}/{q.totalResponses} ({q.officialRatePct}%)
                      </span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {/* Auxiliary Tools Index */}
      <section aria-label="추가 계산 도구" className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {TOOL_LINKS.map((tool) => (
          <a
            key={tool.href}
            href={tool.href}
            onClick={(e) => handleNavClick(e, tool.href, onNavigate)}
            className="studio-card-hover flex flex-col justify-between rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-5 text-[#191715] hover:border-[#191715]"
          >
            <div>
              <p className="font-mono-label text-[10px] font-bold text-[#A9311D]">
                {tool.tag}
              </p>
              <h2 className="font-serif-kr mt-1 text-lg font-bold text-[#191715]">
                {tool.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#59534B] break-keep">
                {tool.desc}
              </p>
            </div>
            <span className="mt-4 inline-flex text-xs font-bold text-[#191715]">
              열기 →
            </span>
          </a>
        ))}
      </section>

      {/* Mobile Sticky Bottom Summary Bar */}
      <div
        role="region"
        aria-label="모바일 절약 요약"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-[#DCD5C9] bg-[#F7F3EC] px-4 py-2.5 shadow-[0_-6px_20px_-10px_rgba(25,23,21,0.18)] lg:hidden"
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
          <div className="min-w-0 tabular-nums">
            <p className="text-[11px] font-bold text-[#59534B]">
              공식 최적 ({result.selectedBrandIds.length}종)
            </p>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-lg font-bold text-[#146B4A]">
                월 {result.optimalTotalKrw.toLocaleString('ko-KR')}원
              </span>
              {result.savingsVsDirectKrw > 0 && (
                <span className="text-xs font-extrabold text-[#A9311D]">
                  -{result.savingsVsDirectKrw.toLocaleString('ko-KR')}원
                </span>
              )}
            </div>
          </div>
          <a
            href="#receipt-panel"
            className="tap-target inline-flex shrink-0 items-center justify-center rounded-xl bg-[#C43A24] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#A9311D]"
          >
            영수증 보기 ↓
          </a>
        </div>
      </div>
    </div>
  );
}
