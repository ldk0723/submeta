import type { MouseEvent } from 'react';
import { AiTaxHero } from '../components/AiTaxHero';
import { DataStatusBanner, type FetchStatus } from '../components/DataStatusBanner';
import { GenRankDiscoveries } from '../components/GenRankDiscoveries';
import { ReceiptSidebar } from '../components/ReceiptSidebar';
import { RouteAndSwapPanel } from '../components/RouteAndSwapPanel';
import { SubscriptionPicker } from '../components/SubscriptionPicker';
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

      <GenRankDiscoveries
        discoveries={discoveries}
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        onNavigate={onNavigate}
      />

      <div id="calculator-workspace" className="scroll-mt-20 space-y-6 lg:space-y-8">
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

        <ReceiptSidebar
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
      </div>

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
