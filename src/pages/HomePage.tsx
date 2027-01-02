import { useEffect, useState } from 'react';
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
import { describeRankMove } from '../components/Sprout';
import { SwitchSteps } from '../components/SwitchSteps';
import { WeeklySproutAlert } from '../components/WeeklySproutAlert';
import type {
  AiModelProfile,
  CrossDataDiscoverySet,
  WeeklyMover,
  WeeklyReceiptImpact,
} from '../engine/aiTax';
import { getRouteMentionEvidence } from '../engine/routeMentions';
import { getDefaultBrandIds, resolvePresets } from '../engine/presets';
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
import { handleNavClick } from '../components/navClick';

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

const TOOL_LINKS = [
  { href: '/tools/budget', title: '예산 맞추기', desc: '한 달 예산 안에서 고를 수 있는 구독' },
  { href: '/tools/benefits', title: '숨은 혜택 찾기', desc: '내 통신사와 멤버십으로 싸지는 구독' },
  { href: '/tools/split', title: '나눠 내기', desc: '가족과 함께 쓸 때 한 사람 몫' },
] as const;

const JUMP_LINKS = [
  { href: '#potato-board', label: '감자 깎기' },
  { href: '#diagnostic-workspace', label: '감자밭' },
  { href: '#receipt-panel', label: '감자 영수증' },
  { href: '#evidence-section', label: '자세한 근거' },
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

  const isExample =
    !lastParseResult &&
    selectedBrandIds.join(',') === getDefaultBrandIds(snapshot, catalog).join(',');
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

  const directory = [
    {
      href: '/categories',
      label: '분야별 AI 추천 순위',
      links: categoryList.map((cat) => ({ href: buildCategoryPath(cat.key), label: cat.nameKo })),
    },
    {
      href: '/brands',
      label: `구독 ${catalog.brands.length}개 요금 모두 보기`,
      links: catalog.brands
        .filter((brand) => FEATURED_BRAND_IDS.some((id) => id === brand.id))
        .map((brand) => ({ href: buildBrandPath(brand.id), label: brand.name })),
    },
    {
      href: '/questions',
      label: `질문 ${snapshot.totalQuestions}개 모두 보기`,
      links: sampleQuestions.map((q) => ({ href: buildQuestionPath(q.slug), label: q.text })),
    },
  ];

  const topMoversSummary = movers
    .slice(0, 2)
    .map((m) => `${m.brandName} ${describeRankMove(m.rank, m.previousRank)}`)
    .join(', ');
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
        isExample={isExample}
        answerStats={{
          total: snapshot.globalAudit.totalAuditedResponses,
          missed:
            snapshot.globalAudit.totalAuditedResponses -
            snapshot.globalAudit.officialRouteMentions,
        }}
      />

      {!isStatusUrgent && statusBanner}

      {/* Hydration-safe mobile sticky jump tabs */}
      <nav
        aria-label="모바일 빠른 이동"
        className="mobile-tab-bar flex min-w-0 flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar py-2 lg:hidden"
      >
        {JUMP_LINKS.map((link) => (
          <a key={link.href} href={link.href} className="chip">
            {link.label}
          </a>
        ))}
      </nav>

      <AiMissedFacts snapshot={snapshot}>
        <div className="border-t border-[#CDB48F]">
        <EvidenceDisclosure
          title="AI마다 추천한 조합, 그대로 결제하면 얼마일까"
          summaryLine={`AI ${Math.max(0, aiModelProfiles.length - 1)}개가 꼽은 1위 구독으로 비교했어요`}
        >
          <AiPotatoScale
            profiles={aiModelProfiles}
            globalAudit={snapshot.globalAudit}
            activeModelId={activeModelId}
            onSelectModelPotato={onSelectModelPotato}
            onNavigate={onNavigate}
          />
        </EvidenceDisclosure>
        </div>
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
          aria-label="감자 영수증"
          className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-2"
        >
          <ReceiptSidebar
            result={result}
            constraints={constraints}
            weekStart={snapshot.weekStart}
            methodologyVersion={snapshot.methodologyVersion}
            catalogCheckedAt={catalog.catalogCheckedAt}
            fxRate={fxRate}
            onSaveCombo={onSaveCombo}
            onCopyLink={onCopyLink}
            actionMessage={actionMessage}
            onFillAiRank1={onFillAiRank1}
            onApplyPreset={onApplyDefaultPreset}
            onNavigate={onNavigate}
            diagnosis={diagnosis}
            preSwapBaseline={preSwapBaseline}
            routeEvidence={getRouteMentionEvidence(diagnosis.lineItems, result, snapshot)}
          />
        </aside>

        <div className="min-w-0 space-y-7">
          <RouteAndSwapPanel
            weekStart={snapshot.weekStart}
            result={result}
            swaps={swaps}
            onApplySwap={onApplySwap}
            swapAppliedBanner={swapAppliedBanner}
            onUndoSwap={onUndoSwap}
            onNavigate={onNavigate}
          />
          <SwitchSteps
            result={result}
            checkedSteps={checkedSteps}
            onToggleStep={onToggleStep}
            detectedIosBrandIds={detectedIosBrandIds}
            onToggleIosBrand={onToggleIosBrand}
            onNavigate={onNavigate}
          />
        </div>
      </div>

      {/* Folded Evidence & Analysis Disclosures (Zero data deleted, 100% SSR HTML intact) */}
      <section
        id="evidence-section"
        aria-label="더 아끼는 방법과 자세한 근거"
        className="scroll-mt-20 pt-6"
      >
        <h2 className="font-serif-kr border-b border-[#CDB48F] pb-4 text-[26px] leading-tight sm:text-[32px]">
          더 아끼는 방법과 자세한 근거
        </h2>

        <EvidenceDisclosure
          title="3개월 동안 번갈아 쓰기"
          summaryLine={
            rotationPlan.extra3MonthSavingsKrw > 0
              ? '같은 분야 구독을 한 달씩 돌아가며 켜요'
              : '지금 조합은 번갈아 쓰는 것보다 다 같이 쓰는 편이 싸요'
          }
          cutText={
            rotationPlan.extra3MonthSavingsKrw > 0
              ? `-${rotationPlan.extra3MonthSavingsKrw.toLocaleString('ko-KR')}원`
              : undefined
          }
        >
          <RotationTimelinePanel
            plan={rotationPlan}
            billingDay={billingDay}
            onBillingDayChange={onBillingDayChange}
            onFillAiRank1={onFillAiRank1}
          />
        </EvidenceDisclosure>

        <EvidenceDisclosure
          title="이번 주에 싹이 자라고 시든 구독"
          summaryLine={topMoversSummary || '이번 주에는 순위가 바뀐 구독이 없어요'}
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
            title="AI 순위와 실제 요금을 맞대 보니"
            summaryLine={`비슷한 순위인데 내는 돈은 최대 ${topRatio}배 차이 나요`}
            cutText={topCliffPct > 0 ? `최대 -${topCliffPct}%` : undefined}
          >
            <CrossDataDiscoveries
              discoveries={crossDiscoveries}
              onApplyPair={onApplyPair}
              onNavigate={onNavigate}
            />
          </EvidenceDisclosure>
        </div>

        <EvidenceDisclosure
          titleId="directory-index-heading"
          title="분야, 구독, 질문 모아 보기"
          summaryLine={`분야 ${categoryList.length}개, 구독 ${catalog.brands.length}개, GenRank 질문 ${snapshot.totalQuestions}개`}
        >
          <div className="grid gap-x-10 gap-y-6 text-base sm:grid-cols-2 lg:grid-cols-4">
            {directory.map((group) => (
              <div key={group.href}>
                <h4 className="font-semibold">
                  <a
                    href={group.href}
                    onClick={(e) => handleNavClick(e, group.href, onNavigate)}
                    className="text-link tap-target inline-flex items-center"
                  >
                    {group.label}
                  </a>
                </h4>
                <ul>
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        onClick={(e) => handleNavClick(e, link.href, onNavigate)}
                        className="tap-target flex items-center leading-snug break-keep hover:underline hover:underline-offset-4"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div>
              <h4 className="tap-target flex items-center font-semibold">계산 도구</h4>
              <ul>
                {TOOL_LINKS.map((tool) => (
                  <li key={tool.href}>
                    <a
                      href={tool.href}
                      onClick={(e) => handleNavClick(e, tool.href, onNavigate)}
                      className="tap-target block py-2 leading-snug break-keep hover:underline hover:underline-offset-4"
                    >
                      {tool.title}
                      <span className="block text-sm text-[#6B4B2E]">{tool.desc}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </EvidenceDisclosure>
      </section>

      {/* Mobile Sticky Bottom Summary Bar */}
      <div
        role="region"
        aria-label="지금 금액"
        className={`mobile-sticky-bar fixed inset-x-0 bottom-0 z-30 border-t border-[#E6D6B8] bg-[#FFFDF7] px-4 pt-2.5 shadow-[0_-6px_20px_-10px_rgba(31,26,22,0.18)] lg:hidden ${hasOwnTotal ? 'invisible' : ''}`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1 tabular-nums">
            <p className="truncate whitespace-nowrap text-[13px] font-bold text-[#6B4B2E]">
              {savingsView.hasSwapBaseline
                ? `처음 금액 ${savingsView.anchorOriginalKrw.toLocaleString('ko-KR')}원`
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
