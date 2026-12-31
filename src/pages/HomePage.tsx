import type { MouseEvent } from 'react';
import { CrossDataDiscoveries } from '../components/CrossDataDiscoveries';
import { DataStatusBanner, type FetchStatus } from '../components/DataStatusBanner';
import { ReceiptSidebar } from '../components/ReceiptSidebar';
import { RedPenHero } from '../components/RedPenHero';
import { RotationTimelinePanel } from '../components/RotationTimelinePanel';
import { RouteAndSwapPanel } from '../components/RouteAndSwapPanel';
import { SubscriptionPicker } from '../components/SubscriptionPicker';
import type {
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
  onRetry: () => void;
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

export function HomePage({
  snapshot,
  catalog,
  fxRate,
  fetchStatus,
  fetchError,
  editionSource,
  onRetry,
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

  return (
    <div className="space-y-3.5 pb-24 lg:space-y-7 lg:pb-0">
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

      <RedPenHero
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        diagnosis={diagnosis}
        onApplyStatementText={onApplyStatementText}
        lastParseResult={lastParseResult}
      />

      {/* Hydration-safe mobile sticky jump tabs */}
      <nav
        aria-label="모바일 빠른 이동"
        className="mobile-tab-bar flex min-w-0 flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar py-2 lg:hidden"
      >
        <a
          href="#sec-picker"
          className="tap-target inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#DCD5C9] bg-white px-3.5 py-1.5 text-xs font-bold text-[#191715]"
        >
          입력·경로
        </a>
        <a
          href="#receipt-panel"
          className="tap-target inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#191715] bg-[#191715] px-3.5 py-1.5 text-xs font-bold text-[#F7F3EC]"
        >
          빨간펜 영수증
        </a>
        <a
          href="#sec-rotation"
          className="tap-target inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#DCD5C9] bg-white px-3.5 py-1.5 text-xs font-bold text-[#191715]"
        >
          로테이션·발견
        </a>
      </nav>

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
            diagnosis={diagnosis}
            detectedIosBrandIds={detectedIosBrandIds}
            onToggleIosBrand={onToggleIosBrand}
          />
        </aside>
      </div>

      {/* Cross-Data 3 Findings (Asymmetric Editorial Layout) */}
      <div id="cross-discoveries" data-proof="true" className="scroll-mt-20">
        <CrossDataDiscoveries
          discoveries={crossDiscoveries}
          weekStart={snapshot.weekStart}
          methodologyVersion={snapshot.methodologyVersion}
          onApplyPair={onApplyPair}
          onNavigate={onNavigate}
        />
      </div>

      {/* Compact Directory Index & Auxiliary Tools */}
      <section
        aria-labelledby="directory-index-heading"
        className="space-y-4 rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-5 text-[#191715]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCD5C9] pb-3">
          <h2
            id="directory-index-heading"
            className="font-serif-kr text-lg font-bold tracking-tight text-[#191715]"
          >
            분야·브랜드·도구 색인
          </h2>
          <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-3 overflow-x-auto no-scrollbar whitespace-nowrap text-xs font-bold">
            <a
              href="/categories"
              onClick={(e) => handleNavClick(e, '/categories', onNavigate)}
              className="shrink-0 whitespace-nowrap text-[#146B4A] hover:underline"
            >
              분야 {categoryList.length}개 →
            </a>
            <a
              href="/brands"
              onClick={(e) => handleNavClick(e, '/brands', onNavigate)}
              className="shrink-0 whitespace-nowrap text-[#146B4A] hover:underline"
            >
              브랜드 {catalog.brands.length}종 →
            </a>
            <a
              href="/questions"
              onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
              className="shrink-0 whitespace-nowrap text-[#146B4A] hover:underline"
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
                className="tap-target inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs font-bold text-[#191715] hover:border-[#191715]"
              >
                {cat.nameKo}
              </a>
            );
          })}
          <a
            href={buildBrandPath('chatgpt')}
            onClick={(e) => handleNavClick(e, buildBrandPath('chatgpt'), onNavigate)}
            className="tap-target inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs font-semibold text-[#191715] hover:border-[#191715]"
          >
            ChatGPT
          </a>
          <a
            href={buildBrandPath('netflix')}
            onClick={(e) => handleNavClick(e, buildBrandPath('netflix'), onNavigate)}
            className="tap-target inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs font-semibold text-[#191715] hover:border-[#191715]"
          >
            넷플릭스
          </a>
          <a
            href={buildBrandPath('spotify')}
            onClick={(e) => handleNavClick(e, buildBrandPath('spotify'), onNavigate)}
            className="tap-target inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs font-semibold text-[#191715] hover:border-[#191715]"
          >
            Spotify
          </a>
          {sampleQuestion && (
            <a
              href={buildQuestionPath(sampleQuestion)}
              onClick={(e) =>
                handleNavClick(e, buildQuestionPath(sampleQuestion), onNavigate)
              }
              className="tap-target inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border border-[#DCD5C9] bg-white px-3 py-1.5 text-xs font-semibold text-[#59534B] hover:border-[#191715]"
            >
              표본 문항 근거
            </a>
          )}
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[#DCD5C9] pt-3">
          {TOOL_LINKS.map((tool) => (
            <a
              key={tool.href}
              href={tool.href}
              onClick={(e) => handleNavClick(e, tool.href, onNavigate)}
              className="tap-target inline-flex flex-1 min-w-[180px] items-center justify-between gap-2 rounded-xl border border-[#DCD5C9] bg-white px-3.5 py-2.5 text-xs hover:border-[#191715]"
            >
              <span>
                <strong className="block font-bold text-[#191715]">
                  {tool.title}
                </strong>
                <span className="text-[11px] text-[#59534B]">{tool.desc}</span>
              </span>
              <span aria-hidden="true" className="font-bold text-[#191715]">
                →
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* Mobile Sticky Bottom Summary Bar */}
      <div
        role="region"
        aria-label="모바일 절약 요약"
        className="mobile-sticky-bar fixed inset-x-0 bottom-0 z-30 border-t border-[#DCD5C9] bg-[#F7F3EC] px-4 pt-2.5 shadow-[0_-6px_20px_-10px_rgba(25,23,21,0.18)] lg:hidden"
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
          <div className="min-w-0 flex-1 tabular-nums">
            <p className="truncate whitespace-nowrap text-[11px] font-bold text-[#59534B]">
              {diagnosis.persona.title}
            </p>
            <div className="flex flex-nowrap items-baseline gap-x-2 whitespace-nowrap">
              <span className="font-display shrink-0 whitespace-nowrap text-lg font-bold text-[#146B4A]">
                월 {result.optimalTotalKrw.toLocaleString('ko-KR')}원
              </span>
              {diagnosis.totalHeadlineCutKrw > 0 && (
                <span className="shrink-0 whitespace-nowrap text-xs font-extrabold text-[#A9311D]">
                  -{diagnosis.totalHeadlineCutKrw.toLocaleString('ko-KR')}원
                </span>
              )}
            </div>
          </div>
          <a
            href="#receipt-panel"
            className="tap-target inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-[#C43A24] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#A9311D]"
          >
            영수증 보기 ↑
          </a>
        </div>
      </div>
    </div>
  );
}
