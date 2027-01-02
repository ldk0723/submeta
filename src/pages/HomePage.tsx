import { useEffect, useState, type MouseEvent } from 'react';
import { AiMissedFacts } from '../components/AiMissedFacts';
import { AiPotatoScale } from '../components/AiPotatoScale';
import { CrossDataDiscoveries } from '../components/CrossDataDiscoveries';
import { DataStatusBanner, type FetchStatus } from '../components/DataStatusBanner';
import { DiscountConditions } from '../components/DiscountConditions';
import { EvidenceDisclosure } from '../components/EvidenceDisclosure';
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
import { getRouteMentionEvidence } from '../engine/routeMentions';
import { resolvePresets } from '../engine/presets';
import {
  computeLockedSavingsView,
  type RedPenDiagnosis,
  type SwapBaselineSnapshot,
} from '../engine/redPenDiagnosis';
import type { RotationPlan } from '../engine/rotation';
import type { ParsedStatementResult } from '../engine/statementParser';
import type {
  AiPlanLevel,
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
  onResetToDefault: () => void;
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
  onChangeAiPlan: (brandId: string, level: AiPlanLevel | null) => void;
  flexMap: Map<string, FlexibilityScore>;
  onApplyPreset: (preset: PresetDef) => void;
  onApplyDefaultPreset: () => void;
  onFillAiRank1: () => void;
  pickerFilter: 'all' | UiCategory;
  onPickerFilterChange: (next: 'all' | UiCategory) => void;
  result: OptimizeResult;
  swaps: SwapSuggestion[];
  onApplySwap: (swap: SwapSuggestion) => void;
  swapAppliedBanner: string | null;
  preSwapBaseline: SwapBaselineSnapshot | null;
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
  onResetToDefault,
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
  onChangeAiPlan,
  flexMap,
  onApplyPreset,
  onApplyDefaultPreset,
  onFillAiRank1,
  pickerFilter,
  onPickerFilterChange,
  result,
  swaps,
  onApplySwap,
  swapAppliedBanner,
  preSwapBaseline,
  onUndoSwap,
  checkedSteps,
  onToggleStep,
  onSaveCombo,
  onCopyLink,
  actionMessage,
  onNavigate,
}: HomePageProps) {
  // 감자나 감자밭이 보이는 동안은 하단 요약 막대를 숨겨 금액이 두 번 나오지 않게 한다.
  const [hasOwnTotal, setHasOwnTotal] = useState(true);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setHasOwnTotal(false);
      return;
    }
    const onScreen = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) onScreen.add(entry.target);
        else onScreen.delete(entry.target);
      }
      setHasOwnTotal(onScreen.size > 0);
    });
    document
      .querySelectorAll('.peel-hero, .potato-field')
      .forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  const bannerSource = editionSource === 'fallback' ? 'snapshot' : editionSource;
  const categoryList = Object.values(snapshot.categories);
  const activeModelLabel =
    activeModelId && activeModelId !== 'consensus'
      ? aiModelProfiles.find((p) => p.id === activeModelId)?.label ?? null
      : null;

  const savingsView = computeLockedSavingsView(
    diagnosis,
    result,
    preSwapBaseline,
  );

  const sampleQuestions = categoryList
    .flatMap((cat) => cat.questions.slice(0, 1))
    .slice(0, 4);

  const featuredBrands = FEATURED_BRAND_IDS.map((id) =>
    catalog.brands.find((b) => b.id === id),
  ).filter((b): b is NonNullable<typeof b> => Boolean(b));

  const topMoversSummary = movers
    .slice(0, 2)
    .map((m) => `${m.brandName} ${m.delta > 0 ? `↑${m.delta}` : `↓${Math.abs(m.delta)}`}`)
    .join(' · ');
  const topCliffPct = Math.max(
    0,
    ...crossDiscoveries.coMentionBundleCliffs.map((c) => c.savingsPct),
  );
  const topRatio = Math.max(
    0,
    ...crossDiscoveries.rankPriceInversions.map((i) => i.ratio),
  );

  // 오류나 지연은 맨 위에서 알리고, 평소에는 감자가 먼저 보이게 아래로 내린다.
  const isStatusUrgent = ['slow', 'error', 'fallback', 'empty'].includes(fetchStatus);
  const statusBanner = (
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
  );

  return (
    <div className="space-y-4 pb-24 lg:space-y-6 lg:pb-0">
      {isStatusUrgent && statusBanner}

      <PotatoPeelBoard
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        diagnosis={diagnosis}
        result={result}
        swaps={swaps}
        preSwapBaseline={preSwapBaseline}
        onApplyStatementText={onApplyStatementText}
        lastParseResult={lastParseResult}
        onApplySwap={onApplySwap}
        onUndoSwap={onUndoSwap}
        canUndoSwap={Boolean(onUndoSwap)}
        detectedIosBrandIds={detectedIosBrandIds}
        activeModelLabel={activeModelLabel}
        onResetToDefault={onResetToDefault}
      />

      {!isStatusUrgent && statusBanner}

      {/* Hydration-safe mobile sticky jump tabs */}
      <nav
        aria-label="모바일 빠른 이동"
        className="mobile-tab-bar flex min-w-0 flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar py-2 lg:hidden"
      >
        <a
          href="#potato-board"
          className="tap-target peel-press inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#E6D6B8] bg-[#FFFDF7] px-3.5 text-[13px] font-bold text-[#3A2415]"
        >
          감자 깎기
        </a>
        <a
          href="#diagnostic-workspace"
          className="tap-target peel-press inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#E6D6B8] bg-[#FFFDF7] px-3.5 text-[13px] font-bold text-[#3A2415]"
        >
          감자밭
        </a>
        <a
          href="#receipt-panel"
          className="tap-target peel-press inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#E6D6B8] bg-[#FFFDF7] px-3.5 text-[13px] font-bold text-[#3A2415]"
        >
          절약 영수증
        </a>
        <a
          href="#evidence-section"
          className="tap-target peel-press inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#E6D6B8] bg-[#FFFDF7] px-3.5 text-[13px] font-bold text-[#3A2415]"
        >
          상세 근거
        </a>
      </nav>

      <AiMissedFacts snapshot={snapshot}>
        <EvidenceDisclosure
          eyebrow="AUDIT"
          title="AI 모델별로 비교하기"
          summaryLine="1위 추천을 그대로 결제하면 얼마일까"
        >
          <AiPotatoScale
            profiles={aiModelProfiles}
            globalAudit={snapshot.globalAudit}
            weekStart={snapshot.weekStart}
            methodologyVersion={snapshot.methodologyVersion}
            activeModelId={activeModelId}
            onSelectModelPotato={onSelectModelPotato}
            onNavigate={onNavigate}
          />
        </EvidenceDisclosure>
      </AiMissedFacts>

      {/* 감자밭에서 구독 고르기 → 할인 조건 → 영수증 → 결제 경로 */}
      <div
        id="diagnostic-workspace"
        className="scroll-mt-32 grid grid-cols-1 gap-6 lg:scroll-mt-20 lg:grid-cols-[minmax(0,1fr)_390px] lg:grid-rows-[auto_auto_1fr] lg:items-start lg:gap-7"
      >
        <div className="min-w-0 lg:col-span-2">
          <SubscriptionPicker
            selectedBrandIds={selectedBrandIds}
            onToggleBrand={onToggleBrand}
            flexMap={flexMap}
            totalKrw={diagnosis.originalPaidTotalKrw}
            weekStart={snapshot.weekStart}
            methodologyVersion={snapshot.methodologyVersion}
            onApplyPreset={onApplyPreset}
            filter={pickerFilter}
            onFilterChange={onPickerFilterChange}
            brands={catalog.brands}
            aiPlans={constraints.aiPlans}
            onChangeAiPlan={onChangeAiPlan}
            fxRate={fxRate}
            presets={resolvePresets(snapshot, catalog)}
            naverClub={Boolean(constraints.naverClub)}
            onToggleNaverClub={(on) => onUpdateConstraints({ naverClub: on })}
            peeledTotalKrw={diagnosis.optimalTotalKrw}
            onNavigate={onNavigate}
          />
        </div>

        <div className="min-w-0">
          <DiscountConditions
            constraints={constraints}
            onUpdateConstraints={onUpdateConstraints}
          />
        </div>

        <aside
          aria-label="알감자 영수증 사이드바"
          className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-2 lg:sticky lg:top-20 lg:max-h-[calc(100svh-5.5rem)] lg:overflow-y-auto lg:pr-1"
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
            preSwapBaseline={preSwapBaseline}
            detectedIosBrandIds={detectedIosBrandIds}
            onToggleIosBrand={onToggleIosBrand}
            routeEvidence={getRouteMentionEvidence(diagnosis.lineItems, result, snapshot)}
          />
        </aside>

        <div className="min-w-0 space-y-6">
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
        </div>
      </div>

      {/* Folded Evidence & Analysis Disclosures (Zero data deleted, 100% SSR HTML intact) */}
      <section
        id="evidence-section"
        aria-label="상세 근거 및 추가 분석"
        className="scroll-mt-20 space-y-3"
      >
        <h2 className="font-serif-kr px-0.5 text-lg font-bold tracking-tight text-[#3A2415] sm:text-xl">
          자세한 근거와 추가 분석
        </h2>

        <EvidenceDisclosure
          eyebrow="ROTATION"
          title="3개월 구독 로테이션 (.ics)"
          summaryLine={`${rotationPlan.simultaneous3MonthKrw.toLocaleString('ko-KR')}원 → ${rotationPlan.rotation3MonthKrw.toLocaleString('ko-KR')}원`}
          badgeText={
            rotationPlan.extra3MonthSavingsKrw > 0
              ? `-${rotationPlan.extra3MonthSavingsKrw.toLocaleString('ko-KR')}원`
              : '유지'
          }
          badgeTone={rotationPlan.extra3MonthSavingsKrw > 0 ? 'green' : 'neutral'}
        >
          <RotationTimelinePanel
            plan={rotationPlan}
            billingDay={billingDay}
            onBillingDayChange={onBillingDayChange}
            weekStart={snapshot.weekStart}
            methodologyVersion={snapshot.methodologyVersion}
            onFillAiRank1={onFillAiRank1}
          />
        </EvidenceDisclosure>

        <EvidenceDisclosure
          eyebrow="WEEKLY"
          title="주간 순위 변동 · 알림"
          summaryLine={topMoversSummary || `측정 주 ${snapshot.weekStart}`}
          badgeText={`변동 ${movers.length}건`}
          badgeTone="neutral"
        >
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
        </EvidenceDisclosure>

        <div id="cross-discoveries" data-proof="true" className="scroll-mt-20">
          <EvidenceDisclosure
            eyebrow="FINDINGS"
            title="교차 데이터 3대 발견"
            summaryLine={`결합 절벽 · 실체감가 최대 ${topRatio}배 역전`}
            badgeText={`최대 -${topCliffPct}%`}
            badgeTone="green"
          >
            <CrossDataDiscoveries
              discoveries={crossDiscoveries}
              weekStart={snapshot.weekStart}
              methodologyVersion={snapshot.methodologyVersion}
              onApplyPair={onApplyPair}
              onNavigate={onNavigate}
            />
          </EvidenceDisclosure>
        </div>

        <EvidenceDisclosure
          titleId="directory-index-heading"
          eyebrow="INDEX"
          title="분야·브랜드·질문 색인"
          summaryLine={`분야 ${categoryList.length} · 브랜드 ${catalog.brands.length} · 질문 ${snapshot.totalQuestions}`}
        >
          <div className="space-y-4 text-[#3A2415]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6D6B8] pb-3">
              <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-3 overflow-x-auto no-scrollbar whitespace-nowrap text-[13px] font-bold">
                <a
                  href="/categories"
                  onClick={(e) => handleNavClick(e, '/categories', onNavigate)}
                  className="tap-target inline-flex shrink-0 items-center whitespace-nowrap text-[#3A2415] hover:underline"
                >
                  분야 {categoryList.length}개 →
                </a>
                <a
                  href="/brands"
                  onClick={(e) => handleNavClick(e, '/brands', onNavigate)}
                  className="tap-target inline-flex shrink-0 items-center whitespace-nowrap text-[#3A2415] hover:underline"
                >
                  브랜드 {catalog.brands.length}종 →
                </a>
                <a
                  href="/questions"
                  onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
                  className="tap-target inline-flex shrink-0 items-center whitespace-nowrap text-[#3A2415] hover:underline"
                >
                  질문·근거 {snapshot.totalQuestions}개 →
                </a>
              </div>
            </div>

            <div className="flex min-w-0 max-w-full flex-nowrap gap-2 overflow-x-auto no-scrollbar sm:flex-wrap">
              {categoryList.map((cat) => {
                const href = buildCategoryPath(cat.key);
                return (
                  <a
                    key={cat.key}
                    href={href}
                    onClick={(e) => handleNavClick(e, href, onNavigate)}
                    className="tap-target peel-press inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border border-[#E6D6B8] bg-[#FCF5E3] px-3.5 text-[13px] font-bold text-[#3A2415] hover:border-[#80603F]"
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
                    className="tap-target peel-press inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border border-[#E6D6B8] bg-[#FFFDF7] px-3.5 text-[13px] font-semibold text-[#3A2415] hover:border-[#80603F]"
                  >
                    {brand.name}
                  </a>
                );
              })}
            </div>

            {sampleQuestions.length > 0 && (
              <div className="flex flex-wrap gap-2 text-[13px]">
                {sampleQuestions.map((q) => (
                  <a
                    key={q.slug}
                    href={buildQuestionPath(q.slug)}
                    onClick={(e) => handleNavClick(e, buildQuestionPath(q.slug), onNavigate)}
                    className="tap-target inline-flex items-center rounded-lg border border-[#E6D6B8] bg-[#FCF5E3]/60 px-3 py-2 font-semibold text-[#6B4B2E] hover:border-[#80603F] hover:text-[#3A2415]"
                  >
                    Q. {q.text}
                  </a>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 border-t border-[#E6D6B8] pt-3">
              {TOOL_LINKS.map((tool) => (
                <a
                  key={tool.href}
                  href={tool.href}
                  onClick={(e) => handleNavClick(e, tool.href, onNavigate)}
                  className="tap-target peel-press inline-flex min-w-[180px] flex-1 items-center justify-between gap-2 rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] px-4 py-3 text-[13px] hover:border-[#80603F]"
                >
                  <span>
                    <strong className="block font-bold text-[#3A2415]">
                      {tool.title}
                    </strong>
                    <span className="text-[13px] text-[#6B4B2E]">{tool.desc}</span>
                  </span>
                  <span aria-hidden="true" className="font-bold text-[#80603F]">
                    →
                  </span>
                </a>
              ))}
            </div>
          </div>
        </EvidenceDisclosure>
      </section>

      {/* Mobile Sticky Bottom Summary Bar */}
      <div
        role="region"
        aria-label="모바일 알감자 절약 요약"
        className={`mobile-sticky-bar fixed inset-x-0 bottom-0 z-30 border-t border-[#E6D6B8] bg-[#FFFDF7] px-4 pt-2.5 shadow-[0_-6px_20px_-10px_rgba(31,26,22,0.18)] lg:hidden ${hasOwnTotal ? 'invisible' : ''}`}
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
          <div className="min-w-0 flex-1 tabular-nums">
            <p className="truncate whitespace-nowrap text-[13px] font-bold text-[#6B4B2E]">
              {savingsView.hasSwapBaseline
                ? `최초 ${savingsView.anchorOriginalKrw.toLocaleString('ko-KR')}원 기준`
                : diagnosis.persona.title}
            </p>
            <div className="flex flex-nowrap items-baseline gap-x-2 whitespace-nowrap">
              <span className="font-display shrink-0 whitespace-nowrap text-lg font-bold text-[#3A2415]">
                월 {savingsView.currentOptimalKrw.toLocaleString('ko-KR')}원
              </span>
              {savingsView.totalSavingsVsAnchorKrw > 0 && (
                <span className="shrink-0 whitespace-nowrap rounded-full bg-[#C9F24B] px-2.5 py-0.5 text-[#3A2415] text-[13px] font-bold">
                  -{savingsView.totalSavingsVsAnchorKrw.toLocaleString('ko-KR')}원
                </span>
              )}
            </div>
          </div>
          <a
            href="#receipt-panel"
            className="tap-target peel-press inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-[#3A2415] px-4 text-[13px] font-bold text-[#FFFDF7] hover:bg-[#573620]"
          >
            영수증 보기
          </a>
        </div>
      </div>
    </div>
  );
}
