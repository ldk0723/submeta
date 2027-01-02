import type { MouseEvent } from 'react';
import { AiPotatoScale } from '../components/AiPotatoScale';
import { CrossDataDiscoveries } from '../components/CrossDataDiscoveries';
import { DataStatusBanner, type FetchStatus } from '../components/DataStatusBanner';
import { PotatoPeelBoard } from '../components/PotatoPeelBoard';
import { ReceiptSidebar } from '../components/ReceiptSidebar';
import { RotationTimelinePanel } from '../components/RotationTimelinePanel';
import { RouteAndSwapPanel } from '../components/RouteAndSwapPanel';
import { SubscriptionPicker } from '../components/SubscriptionPicker';
import { WeeklySproutAlert } from '../components/WeeklySproutAlert';
import type {
  AiModelProfile,
  CrossDataDiscoverySet,
  WeeklyMover,
  WeeklyReceiptImpact,
} from '../engine/aiTax';
import type { RedPenDiagnosis } from '../engine/redPenDiagnosis';
import type { RotationPlan } from '../engine/rotation';
import type { ParsedStatementResult } from '../engine/statementParser';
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
import {
  buildBrandPath,
  buildCategoryPath,
  buildQuestionPath,
} from '../router';

export interface HomePageProps {
  snapshot: SnapshotData;
  catalog: CatalogLedger;
  fxRate: number;
  fetchStatus: FetchStatus;
  fetchError: string | null;
  editionSource: 'snapshot' | 'live' | 'fallback';
  rankChangeNotice?: string | null;
  onRetry: () => void;
  aiModelProfiles: AiModelProfile[];
  activeModelId: string | null;
  onSelectModelPotato: (profile: AiModelProfile) => void;
  onResetToConsensus: () => void;
  movers: WeeklyMover[];
  weeklyImpact: WeeklyReceiptImpact;
  diagnosis: RedPenDiagnosis;
  onApplyStatementText: (text: string) => ParsedStatementResult;
  lastParseResult: ParsedStatementResult | null;
  detectedIosBrandIds: string[];
  onToggleIosBrand: (brandId: string) => void;
  rotationPlan: RotationPlan;
  billingDay: number;
  onBillingDayChange: (day: number) => void;
  crossDiscoveries: CrossDataDiscoverySet;
  onApplyPair: (brandIds: string[]) => void;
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
  { href: '/tools/budget', title: '월 예산 맞춤 설계', desc: '예산 내 공식 조합 탐색' },
  { href: '/tools/benefits', title: '숨은 혜택 찾기', desc: '통신사·멤버십 중복 대조' },
  { href: '/tools/split', title: '공식 공동·분담 정산', desc: '가구·추가회원 정산' },
] as const;

const FEATURED_BRAND_IDS = [
  'chatgpt',
  'claude',
  'netflix',
  'tving',
  'spotify',
  'youtube-music',
  'millie',
  'coupang-wow',
] as const;

export function HomePage({
  snapshot,
  catalog,
  fxRate,
  fetchStatus,
  fetchError,
  editionSource,
  rankChangeNotice = null,
  onRetry,
  aiModelProfiles,
  activeModelId,
  onSelectModelPotato,
  onResetToConsensus,
  movers,
  weeklyImpact,
  diagnosis,
  onApplyStatementText,
  lastParseResult,
  detectedIosBrandIds,
  onToggleIosBrand,
  rotationPlan,
  billingDay,
  onBillingDayChange,
  crossDiscoveries,
  onApplyPair,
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
  const sampleQuestion = crossDiscoveries.citationBlindSpot.sampleQuestionSlug;
  const activeModelLabel =
    activeModelId && activeModelId !== 'consensus'
      ? aiModelProfiles.find((p) => p.id === activeModelId)?.label ?? null
      : null;

  const sampleQuestions = categoryList
    .flatMap((cat) => cat.questions.slice(0, 1))
    .slice(0, 4);

  const featuredBrands = FEATURED_BRAND_IDS.map((id) =>
    catalog.brands.find((b) => b.id === id),
  ).filter((b): b is NonNullable<typeof b> => Boolean(b));

  return (
    <div className="space-y-4 pb-24 lg:space-y-7 lg:pb-0">
      <DataStatusBanner
        status={fetchStatus}
        errorMessage={fetchError}
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        editionSource={bannerSource}
        onRetry={onRetry}
        movers={movers}
        weeklyImpact={weeklyImpact}
        onNavigate={onNavigate}
      />

      <PotatoPeelBoard
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        diagnosis={diagnosis}
        result={result}
        swaps={swaps}
        onApplyStatementText={onApplyStatementText}
        lastParseResult={lastParseResult}
        onApplySwap={onApplySwap}
        onUndoSwap={onUndoSwap}
        canUndoSwap={Boolean(onUndoSwap)}
        detectedIosBrandIds={detectedIosBrandIds}
        onToggleIosBrand={onToggleIosBrand}
        activeModelLabel={activeModelLabel}
        onResetToConsensus={onResetToConsensus}
      />

      {/* Hydration-safe mobile sticky jump tabs */}
      <nav
        aria-label="모바일 빠른 이동"
        className="mobile-tab-bar flex min-w-0 flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar py-2 lg:hidden"
      >
        <a
          href="#potato-board"
          className="tap-target peel-press inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#7A4B2A] bg-[#7A4B2A] px-3.5 py-1.5 text-xs font-bold text-[#FFFDF7]"
        >
          도마·깎기
        </a>
        <a
          href="#sec-ai-scale"
          className="tap-target peel-press inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#D8CCB6] bg-[#FFFDF7] px-3.5 py-1.5 text-xs font-bold text-[#1F1A16]"
        >
          AI 감자 저울
        </a>
        <a
          href="#receipt-panel"
          className="tap-target peel-press inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#D8CCB6] bg-[#FFFDF7] px-3.5 py-1.5 text-xs font-bold text-[#1F1A16]"
        >
          알감자 영수증
        </a>
        <a
          href="#sec-weekly-sprout"
          className="tap-target peel-press inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#D8CCB6] bg-[#FFFDF7] px-3.5 py-1.5 text-xs font-bold text-[#1F1A16]"
        >
          주간 싹·발견
        </a>
      </nav>

      {/* Hero Data Story: GenRank 6-Model Potato Weight Scale & 60-Response Audit */}
      <AiPotatoScale
        profiles={aiModelProfiles}
        globalAudit={snapshot.globalAudit}
        sampleQuestionSlug={sampleQuestion}
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        activeModelId={activeModelId}
        onSelectModelPotato={onSelectModelPotato}
        onNavigate={onNavigate}
      />

      {/* Weekly Return Trigger */}
      <WeeklySproutAlert
        movers={movers}
        weeklyImpact={weeklyImpact}
        rankChangeNotice={rankChangeNotice}
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        selectedBrandIds={selectedBrandIds}
        onAddOrFocusBrand={onToggleBrand}
        onNavigate={onNavigate}
      />

      {/* 2-Column Diagnostic Workspace with Desktop Sticky Receipt Sidebar */}
      <div
        id="diagnostic-workspace"
        className="scroll-mt-20 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_390px] lg:items-start lg:gap-7"
      >
        <div className="min-w-0 space-y-6">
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
            weekStart={snapshot.weekStart}
            result={result}
            swaps={swaps}
            onApplySwap={onApplySwap}
            swapAppliedBanner={swapAppliedBanner}
            onUndoSwap={onUndoSwap}
            onFillAiRank1={onFillAiRank1}
            onNavigate={onNavigate}
          />

          <RotationTimelinePanel
            plan={rotationPlan}
            billingDay={billingDay}
            onBillingDayChange={onBillingDayChange}
            weekStart={snapshot.weekStart}
            methodologyVersion={snapshot.methodologyVersion}
            onFillAiRank1={onFillAiRank1}
          />
        </div>

        <aside
          aria-label="알감자 영수증 사이드바"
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
            diagnosis={diagnosis}
            detectedIosBrandIds={detectedIosBrandIds}
            onToggleIosBrand={onToggleIosBrand}
          />
        </aside>
      </div>

      {/* Cross-Data 3 Findings */}
      <div id="cross-discoveries" data-proof="true" className="scroll-mt-20">
        <CrossDataDiscoveries
          discoveries={crossDiscoveries}
          weekStart={snapshot.weekStart}
          methodologyVersion={snapshot.methodologyVersion}
          onApplyPair={onApplyPair}
          onNavigate={onNavigate}
        />
      </div>

      {/* SEO Directory Index: Categories, Individual Brands, Sample Questions & Tools */}
      <section
        aria-labelledby="directory-index-heading"
        className="space-y-4 rounded-2xl border border-[#D8CCB6] bg-[#FFFDF7] p-5 text-[#1F1A16]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8CCB6] pb-3">
          <h2
            id="directory-index-heading"
            className="font-serif-kr text-lg font-bold tracking-tight text-[#1F1A16]"
          >
            분야·브랜드·질문별 개별 페이지 색인
          </h2>
          <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-3 overflow-x-auto no-scrollbar whitespace-nowrap text-xs font-bold">
            <a
              href="/categories"
              onClick={(e) => handleNavClick(e, '/categories', onNavigate)}
              className="shrink-0 whitespace-nowrap text-[#235D3A] hover:underline"
            >
              분야 {categoryList.length}개 →
            </a>
            <a
              href="/brands"
              onClick={(e) => handleNavClick(e, '/brands', onNavigate)}
              className="shrink-0 whitespace-nowrap text-[#235D3A] hover:underline"
            >
              브랜드 {catalog.brands.length}종 →
            </a>
            <a
              href="/questions"
              onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
              className="shrink-0 whitespace-nowrap text-[#235D3A] hover:underline"
            >
              질문·근거 {snapshot.totalQuestions}개 →
            </a>
          </div>
        </div>

        <div className="flex min-w-0 max-w-full flex-nowrap gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:gap-2">
          {categoryList.map((cat) => {
            const href = buildCategoryPath(cat.key);
            return (
              <a
                key={cat.key}
                href={href}
                onClick={(e) => handleNavClick(e, href, onNavigate)}
                className="tap-target peel-press inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border border-[#D8CCB6] bg-[#F6F1E3] px-3 py-1.5 text-xs font-bold text-[#1F1A16] hover:border-[#7A4B2A]"
              >
                {cat.nameKo}
              </a>
            );
          })}
          {featuredBrands.map((brand) => {
            const href = buildBrandPath(brand.id);
            return (
              <a
                key={brand.id}
                href={href}
                onClick={(e) => handleNavClick(e, href, onNavigate)}
                className="tap-target peel-press inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border border-[#D8CCB6] bg-[#FFFDF7] px-3 py-1.5 text-xs font-semibold text-[#1F1A16] hover:border-[#7A4B2A]"
              >
                {brand.name}
              </a>
            );
          })}
        </div>

        {sampleQuestions.length > 0 && (
          <div className="flex flex-wrap gap-2 text-xs">
            {sampleQuestions.map((q) => (
              <a
                key={q.slug}
                href={buildQuestionPath(q.slug)}
                onClick={(e) => handleNavClick(e, buildQuestionPath(q.slug), onNavigate)}
                className="rounded-lg border border-[#D8CCB6] bg-[#F6F1E3]/60 px-2.5 py-1.5 font-semibold text-[#5E5348] hover:border-[#7A4B2A] hover:text-[#1F1A16]"
              >
                Q. {q.text}
              </a>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-t border-[#D8CCB6] pt-3">
          {TOOL_LINKS.map((tool) => (
            <a
              key={tool.href}
              href={tool.href}
              onClick={(e) => handleNavClick(e, tool.href, onNavigate)}
              className="tap-target peel-press inline-flex flex-1 min-w-[180px] items-center justify-between gap-2 rounded-xl border border-[#D8CCB6] bg-[#FFFDF7] px-3.5 py-2.5 text-xs hover:border-[#7A4B2A]"
            >
              <span>
                <strong className="block font-bold text-[#1F1A16]">
                  {tool.title}
                </strong>
                <span className="text-[11px] text-[#5E5348]">{tool.desc}</span>
              </span>
              <span aria-hidden="true" className="font-bold text-[#7A4B2A]">
                →
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* Mobile Sticky Bottom Summary Bar */}
      <div
        role="region"
        aria-label="모바일 알감자 절약 요약"
        className="mobile-sticky-bar fixed inset-x-0 bottom-0 z-30 border-t border-[#D8CCB6] bg-[#FFFDF7] px-4 pt-2.5 shadow-[0_-6px_20px_-10px_rgba(31,26,22,0.18)] lg:hidden"
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
          <div className="min-w-0 flex-1 tabular-nums">
            <p className="truncate whitespace-nowrap text-[11px] font-bold text-[#5E5348]">
              {diagnosis.persona.title}
            </p>
            <div className="flex flex-nowrap items-baseline gap-x-2 whitespace-nowrap">
              <span className="font-display shrink-0 whitespace-nowrap text-lg font-bold text-[#235D3A]">
                월 {result.optimalTotalKrw.toLocaleString('ko-KR')}원
              </span>
              {diagnosis.totalHeadlineCutKrw > 0 && (
                <span className="shrink-0 whitespace-nowrap text-xs font-extrabold text-[#B83B22]">
                  -{diagnosis.totalHeadlineCutKrw.toLocaleString('ko-KR')}원
                </span>
              )}
            </div>
          </div>
          <a
            href="#receipt-panel"
            className="tap-target peel-press inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-[#7A4B2A] px-4 py-2 text-xs font-bold text-[#FFFDF7] hover:bg-[#4A2C17]"
          >
            영수증 보기 ↑
          </a>
        </div>
      </div>
    </div>
  );
}
