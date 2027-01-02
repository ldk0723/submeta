import { useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  BRAND_BY_ID,
  CARRIER_LABELS,
  CATALOG_CHECKED_AT,
  GENRANK_DISCLAIMER,
} from '../engine/catalog';
import { generateBillingIcs } from '../engine/ics';
import { generateReceiptSvg, svgToPngBlob } from '../engine/receipt';
import { buildPriceReportUrl } from '../engine/shareState';
import { useAnimatedNumber } from '../hooks/useMotion';
import { buildBrandPath } from '../router';
import {
  describeMissedRoutes,
  type RouteMentionEvidence,
} from '../engine/routeMentions';
import type { OptimizeResult, UserConstraints } from '../engine/types';
import { FoldSection } from './FoldSection';
import { buildShareText, describeLine } from './receiptText';
import { ScrollRevealSection } from './ScrollRevealSection';

import { genrankEntityUrl, genrankQuestionUrl } from '../engine/aiTax';
import {
  computeLockedSavingsView,
  type RedPenDiagnosis,
  type SwapBaselineSnapshot,
} from '../engine/redPenDiagnosis';

interface ReceiptSidebarProps {
  result: OptimizeResult;
  constraints: UserConstraints;
  weekStart: string;
  methodologyVersion: string;
  catalogCheckedAt?: string;
  fxRate: number;
  checkedSteps: Record<string, boolean>;
  onToggleStep: (stepKey: string) => void;
  onSaveCombo: () => void;
  onCopyLink: () => void;
  actionMessage: string | null;
  onOpenProof?: () => void;
  onFillAiRank1?: () => void;
  onApplyPreset?: () => void;
  onNavigate?: (href: string) => void;
  layout?: 'spread' | 'sidebar';
  diagnosis?: RedPenDiagnosis;
  preSwapBaseline?: SwapBaselineSnapshot | null;
  detectedIosBrandIds?: string[];
  onToggleIosBrand?: (brandId: string) => void;
  /** 깎인 구독마다, 그 할인을 AI 답변이 얼마나 말했는지 */
  routeEvidence?: RouteMentionEvidence[];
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

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ReceiptSidebar({
  result,
  constraints,
  weekStart,
  methodologyVersion,
  catalogCheckedAt = CATALOG_CHECKED_AT,
  fxRate,
  checkedSteps,
  onToggleStep,
  onSaveCombo,
  onCopyLink,
  actionMessage,
  onOpenProof,
  onFillAiRank1,
  onApplyPreset,
  onNavigate,
  layout = 'spread',
  diagnosis,
  preSwapBaseline = null,
  detectedIosBrandIds = [],
  onToggleIosBrand,
  routeEvidence = [],
}: ReceiptSidebarProps) {
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const missedSummary = describeMissedRoutes(routeEvidence);
  const [exporting, setExporting] = useState(false);
  const [shareState, setShareState] = useState('공유 문구 복사');
  const [stampPulsing, setStampPulsing] = useState(false);
  const savingsView = diagnosis
    ? computeLockedSavingsView(diagnosis, result, preSwapBaseline)
    : null;
  const headlineCut =
    savingsView?.totalSavingsVsAnchorKrw ?? result.savingsVsDirectKrw;
  const prevSavingsRef = useRef<number>(headlineCut);

  const animatedOptimal = useAnimatedNumber(result.optimalTotalKrw, 360);
  const animatedSavings = useAnimatedNumber(headlineCut, 360);
  const animatedAnnual = useAnimatedNumber(headlineCut * 12, 360);

  useEffect(() => {
    if (prevSavingsRef.current === headlineCut) return;
    prevSavingsRef.current = headlineCut;
    setStampPulsing(false);
    const raf = window.requestAnimationFrame(() => setStampPulsing(true));
    const timer = window.setTimeout(() => setStampPulsing(false), 450);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [headlineCut]);

  const selectedBrandNames = result.selectedBrandIds.map(
    (id) => BRAND_BY_ID[id]?.name ?? id,
  );
  const offerNames = result.chosenOffers.map((r) => r.offer.name);

  const buildSvg = () =>
    generateReceiptSvg({
      weekStart,
      methodologyVersion,
      catalogCheckedAt,
      fxRate,
      carrierLabel: CARRIER_LABELS[constraints.carrier],
      selectedBrandNames,
      offers: result.chosenOffers.map((o) => ({
        name: o.offer.name,
        hubName: o.offer.hasAds ? `${o.offer.hubName}, 광고형` : o.offer.hubName,
        priceKrw: o.effectivePriceKrw,
      })),
      aiRank1TotalKrw: result.aiRank1TotalKrw,
      directTotalKrw: result.directTotalKrw,
      optimalTotalKrw: result.optimalTotalKrw,
      savingsVsDirectKrw: headlineCut,
      annualSavingsKrw: headlineCut * 12,
      personaTitle: diagnosis?.persona.title,
      missedSummary: missedSummary ?? undefined,
      bundleMissTaxKrw: diagnosis?.bundleMissTaxKrw,
      aiPopularityTaxKrw: diagnosis?.aiPopularityTaxKrw,
      confirmedAppStoreTaxKrw: diagnosis?.confirmedAppStoreTaxKrw,
      originalPaidTotalKrw:
        savingsView?.anchorOriginalKrw ?? diagnosis?.originalPaidTotalKrw,
    });

  const handleDownloadSvg = () => {
    const svg = buildSvg();
    triggerDownload(
      new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      `gamja-peel-receipt-${weekStart}.svg`,
    );
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      const svg = buildSvg();
      const pngBlob = await svgToPngBlob(svg, 1080, 1440);
      triggerDownload(pngBlob, `gamja-peel-receipt-${weekStart}.png`);
    } catch {
      handleDownloadSvg();
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadIcs = () => {
    const now = new Date();
    const nextMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    );
    const ics = generateBillingIcs({
      title: `감자 깎기 점검 (${selectedBrandNames.slice(0, 2).join('+') || '구독'})`,
      dayOfMonth: now.getUTCDate(),
      year: nextMonth.getUTCFullYear(),
      month: nextMonth.getUTCMonth() + 1,
      description: `최적 경로: ${offerNames.join(', ')} (월 ${result.optimalTotalKrw.toLocaleString('ko-KR')}원)`,
    });
    triggerDownload(
      new Blob([ics], { type: 'text/calendar;charset=utf-8' }),
      'gamja-peel-reminder.ics',
    );
  };

  const reportUrl = buildPriceReportUrl({
    brandNames: selectedBrandNames,
    offerNames,
  });

  const isEmpty = result.selectedBrandIds.length === 0;
  const hasBreakdown = Boolean(
    diagnosis &&
      (diagnosis.bundleMissTaxKrw > 0 ||
        diagnosis.confirmedAppStoreTaxKrw > 0 ||
        diagnosis.aiPopularityTaxKrw > 0 ||
        diagnosis.potentialAppStoreTaxKrw > 0),
  );

  const handleCopyShareText = async () => {
    const text = buildShareText({
      beforeKrw: result.optimalTotalKrw + headlineCut,
      afterKrw: result.optimalTotalKrw,
      includesAds: result.chosenOffers.some((chosen) => chosen.offer.hasAds),
      url: window.location.href,
    });
    try {
      await navigator.clipboard.writeText(text);
      setShareState('복사했어요');
    } catch {
      setShareState('복사가 막혀 있어요');
    }
    window.setTimeout(() => setShareState('공유 문구 복사'), 2200);
  };
  const hasTips =
    result.iosWarnings.length > 0 ||
    result.mvnoTips.length > 0 ||
    result.advisoryCards.length > 0;

  return (
    <ScrollRevealSection id="sec-receipt" ariaLabel="04 알감자 영수증">
      <div id="receipt-panel" className="scroll-mt-32 space-y-4 lg:scroll-mt-20">
        <h2 className="font-serif-kr text-[28px] leading-tight">알감자 영수증</h2>

        {/* Desktop 2-Column Editorial Spread or Narrow Sticky Sidebar Stack (NO inner scrollbars) */}
        <div
          className={
            layout === 'sidebar'
              ? 'space-y-5'
              : 'grid grid-cols-1 gap-6 lg:grid-cols-[410px_minmax(0,1fr)] lg:items-start'
          }
        >
          {/* Left/Top: Full Physical Serrated Receipt */}
          <div className="py-2">
            <div
              className={
                layout === 'sidebar'
                  ? 'receipt-surface overflow-hidden rounded-sm'
                  : 'receipt-surface overflow-hidden rounded-sm'
              }
            >
              <div className="flex flex-nowrap items-center justify-between gap-2 bg-[#3A2415] px-4 py-3 text-[#FFFDF7] sm:px-5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <svg viewBox="0 0 28 28" className="h-7 w-7 shrink-0" aria-hidden="true">
                    <path
                      d="M6 16c-1.3-4.2 1.2-8.7 5.6-9.3 4.6-.6 8.3 3.2 7.5 8-.7 4.2-4.1 6.6-7.9 6.4-2.5-.1-4.3-2.1-5.2-5.1Z"
                      fill="#F5C748"
                      stroke="#FFF3C4"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M6 16c-1.3-4.2 1.2-8.7 5.6-9.3 1.4-.2 2.7.1 3.7.7-2.2 1.6-3.7 3.8-4.1 7-.3 2.3.1 4.4.9 6.1-3-.5-5.2-1.9-6.1-4.5Z"
                      fill="#8E542B"
                    />
                    <path d="M13.5 6.8c0-2.4 1.5-3.9 3.6-4.1-.1 2-1.4 3.5-3.6 4.1Z" fill="#8FA64A" />
                  </svg>
                  <div className="min-w-0">
                    <p className="font-serif-kr text-lg text-[#FFFDF7]">감자 깎기</p>
                  </div>
                </div>
                <span className="shrink-0 whitespace-nowrap rounded bg-[#F1E2C3] px-2 py-0.5 text-[13px] font-bold text-[#3A2415]">
                  {CARRIER_LABELS[constraints.carrier]}
                </span>
              </div>

              <div className={layout === 'sidebar' ? 'p-4 sm:p-5' : 'p-5 sm:p-6'}>

              <div className="mt-1.5 space-y-0.5 text-[13px] text-[var(--ink-secondary)] tabular-nums sm:text-[13px]">
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 whitespace-nowrap">
                  <span className="shrink-0">
                    측정 주: {weekStart} (GenRank v{methodologyVersion})
                  </span>
                  <a
                    href="https://www.genrank.com/ko-kr/c/software-ai-assistants"
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 font-bold text-[#3A2415] underline underline-offset-2 hover:text-[#80603F]"
                  >
                    출처: GenRank.com ↗
                  </a>
                </div>
                <div className="flex min-w-0 flex-nowrap items-center gap-1.5 whitespace-nowrap">
                  <span>요금 {catalogCheckedAt}</span>
                  <span aria-hidden="true">·</span>
                  <span>1$≈{Math.round(fxRate).toLocaleString('ko-KR')}원</span>
                </div>
              </div>

              <hr className="receipt-divider-strong my-3.5" />

              {diagnosis && !isEmpty && (
                <div className="mb-3 flex flex-nowrap items-center justify-between gap-2">
                  <span className="redpen-stamp shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-bold">
                    {diagnosis.persona.title}
                  </span>
                  <span className="shrink-0 whitespace-nowrap text-[13px] font-semibold text-[#80603F]">
                    {diagnosis.persona.stampLabel}
                  </span>
                </div>
              )}

              <div className="space-y-1.5 text-[13px] tabular-nums">
                {diagnosis && savingsView ? (
                  <>
                    <div className="flex flex-nowrap items-center justify-between gap-2 text-[#6B4B2E]">
                      <span className="min-w-0 truncate font-medium">
                        {savingsView.hasSwapBaseline
                          ? '최초 지출 기준 (고정)'
                          : '최초 지출 기준'}
                      </span>
                      <span
                        className={`shrink-0 whitespace-nowrap ${headlineCut > 0 ? 'redpen-strike font-bold' : ''}`}
                      >
                        월 {savingsView.anchorOriginalKrw.toLocaleString('ko-KR')}원
                      </span>
                    </div>
                    {savingsView.hasSwapBaseline ? (
                      <div className="flex flex-nowrap items-center justify-between gap-2 text-[13px] text-[#6B4B2E]">
                        <span className="min-w-0 truncate">
                          대안 교체 후 정가 (
                          {savingsView.swapsApplied
                            .map((s) => `${s.fromBrandName} → ${s.toBrandName}`)
                            .join(', ')}
                          )
                        </span>
                        <span className="shrink-0 whitespace-nowrap font-semibold">
                          월 {savingsView.currentDirectKrw.toLocaleString('ko-KR')}원
                        </span>
                      </div>
                    ) : result.directTotalKrw === savingsView.anchorOriginalKrw ? null : (
                      <div className="flex flex-nowrap items-center justify-between gap-2 text-[13px] text-[#6B4B2E]">
                        <span className="min-w-0 truncate">웹 직구독 정가 기준</span>
                        <span className="shrink-0 whitespace-nowrap">
                          월 {result.directTotalKrw.toLocaleString('ko-KR')}원
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex flex-nowrap items-center justify-between gap-2 text-[#6B4B2E]">
                      <span className="min-w-0 truncate">AI 1위 그대로 (정가)</span>
                      <span className="shrink-0 whitespace-nowrap">
                        월 {result.aiRank1TotalKrw.toLocaleString('ko-KR')}원
                      </span>
                    </div>
                    <div className="flex flex-nowrap items-center justify-between gap-2 text-[#6B4B2E]">
                      <span className="min-w-0 truncate">내 선택 직구독 합계</span>
                      <span className="shrink-0 whitespace-nowrap">
                        월 {result.directTotalKrw.toLocaleString('ko-KR')}원
                      </span>
                    </div>
                  </>
                )}
                <div className="flex flex-nowrap items-baseline justify-between gap-2 pt-1 font-bold text-[#3A2415]">
                  <span className="min-w-0 whitespace-nowrap text-sm">감자 깎기 알감자 최적</span>
                  <span
                    className={
                      layout === 'sidebar'
                        ? 'font-display shrink-0 whitespace-nowrap text-xl font-bold sm:text-2xl'
                        : 'font-display shrink-0 whitespace-nowrap text-2xl font-bold sm:text-[26px]'
                    }
                  >
                    월 {animatedOptimal.toLocaleString('ko-KR')}원
                  </span>
                </div>
              </div>

              {diagnosis && !isEmpty && hasBreakdown && (
                <div className="mt-3 space-y-1.5 rounded-xl bg-[#FCF5E3] px-3.5 py-2.5 text-[13px] tabular-nums">
                  {[
                    { label: '결합 누락 껍질', cutKrw: diagnosis.bundleMissTaxKrw },
                    { label: '앱스토어 통행 껍질', cutKrw: diagnosis.confirmedAppStoreTaxKrw },
                    { label: 'AI 1위 인기 껍질 (교체 시)', cutKrw: diagnosis.aiPopularityTaxKrw },
                  ]
                    .filter((row) => row.cutKrw > 0)
                    .map((row) => (
                      <div key={row.label} className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate text-[#6B4B2E]">{row.label}</span>
                        <span className="shrink-0 font-bold whitespace-nowrap">
                          -{row.cutKrw.toLocaleString('ko-KR')}원
                        </span>
                      </div>
                    ))}
                  {savingsView?.hasSwapBaseline && savingsView.swapExtraSavingsKrw > 0 && (
                    <div className="flex flex-nowrap items-center justify-between gap-2 border-t border-[#E6D6B8] pt-1.5">
                      <span className="min-w-0 truncate font-semibold text-[#3A2415]">· 대안 교체 절감</span>
                      <span className="shrink-0 whitespace-nowrap rounded-full bg-[#C9F24B] px-2.5 py-0.5 text-[#3A2415] font-bold">
                        -{savingsView.swapExtraSavingsKrw.toLocaleString('ko-KR')}원
                      </span>
                    </div>
                  )}
                  {diagnosis.potentialAppStoreTaxKrw > 0 && (
                    <p className="border-t border-[#F1E2C3] pt-1.5 text-[13px] text-[#6B4B2E]">
                      iOS 앱 결제 중이면 추가 -
                      {diagnosis.potentialAppStoreTaxKrw.toLocaleString('ko-KR')}원 절감 가능
                    </p>
                  )}
                </div>
              )}

              {diagnosis && diagnosis.lineItems.length > 0 && (
                <ul className="mt-2.5 divide-y divide-[#E6D6B8] text-[13px] tabular-nums">
                  {diagnosis.lineItems.map((line) => {
                    const { reason, tags } = describeLine(line, result);
                    const evidence = routeEvidence.find((e) => e.brandId === line.brandId);
                    return (
                      <li key={line.brandId} className="flex items-start justify-between gap-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <a
                            href={buildBrandPath(line.brandId)}
                            onClick={(e) =>
                              handleNavClick(e, buildBrandPath(line.brandId), onNavigate)
                            }
                            className="text-[15px] font-bold text-[#3A2415] hover:text-[#80603F] hover:underline"
                          >
                            {line.brandName}
                          </a>
                          <a
                            href={genrankEntityUrl(line.genrankSlug)}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`${line.brandName} GenRank 원문`}
                            className="ml-2 whitespace-nowrap text-[#80603F] underline underline-offset-2"
                          >
                            {line.genrankRank ? `GenRank ${line.genrankRank}위` : 'GenRank'}
                          </a>
                          <p className="mt-0.5 leading-snug text-[#6B4B2E] break-keep">
                            {reason}
                            {tags.map((tag) => (
                              <span
                                key={tag}
                                className="ml-1.5 inline-block rounded bg-[#F1E2C3] px-1.5 font-bold text-[#3A2415]"
                              >
                                {tag}
                              </span>
                            ))}
                          </p>
                          {evidence && (
                            <p className="mt-1 leading-snug font-semibold text-[#3A2415] break-keep">
                              이 구독이 나온 AI 답변 {evidence.answers}개 중{' '}
                              ‘{evidence.routeLabel}’도 말한 답변은{' '}
                              <span className="whitespace-nowrap">{evidence.mentioned}개</span>
                            </p>
                          )}
                        </div>
                        <div className="shrink-0 text-right">
                          <span className="block text-[15px] font-bold text-[#3A2415]">
                            {line.optimalAllocatedKrw.toLocaleString('ko-KR')}원
                          </span>
                          {line.deltaKrw > 0 && (
                            <s className="text-[#80603F]">{line.paidKrw.toLocaleString('ko-KR')}원</s>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {routeEvidence.length > 0 && (
                <div className="mt-1 rounded-xl bg-[#F1E2C3] px-3.5 py-3 text-[13px] leading-snug break-keep">
                  {missedSummary && <p className="text-[15px] font-bold">{missedSummary}</p>}
                  <button
                    type="button"
                    aria-expanded={evidenceOpen}
                    aria-controls="route-evidence"
                    onClick={() => setEvidenceOpen((open) => !open)}
                    className="tap-target cursor-pointer font-semibold underline underline-offset-4"
                  >
                    {evidenceOpen ? '센 질문 접기' : 'GenRank 답변 원문으로 확인하기'}
                  </button>
                  {evidenceOpen && (
                    <div id="route-evidence" className="space-y-3 tabular-nums">
                      {routeEvidence.map((evidence) => (
                        <div key={evidence.brandId}>
                          <p className="font-bold">
                            {evidence.brandName}, {evidence.routeLabel}
                          </p>
                          <ul>
                            {evidence.questions.map((question) => (
                              <li
                                key={question.slug}
                                className="flex items-center justify-between gap-3"
                              >
                                <a
                                  href={genrankQuestionUrl(question.slug)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="tap-target flex min-w-0 flex-1 items-center py-1 underline decoration-[#80603F] underline-offset-4"
                                >
                                  {question.text}
                                </a>
                                <span className="shrink-0 whitespace-nowrap">
                                  {question.answers}개 중 {question.mentioned}개
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                      <p className="text-[#6B4B2E]">
                        {weekStart} 주에 GenRank.com이 모은 답변에서 할인 이름이 나오는지
                        감자 깎기가 직접 센 값이에요.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <div
                className={`stamp-badge mt-4 rounded-xl px-3.5 py-2.5 text-center tabular-nums ${
                  stampPulsing ? 'stamp-press' : ''
                }`}
              >
                <div className="text-sm font-bold">
                  {headlineCut > 0
                    ? `월 ${animatedSavings.toLocaleString('ko-KR')}원 절약`
                    : isEmpty
                      ? '구독을 선택해 주세요'
                      : '현재 선택 기준 최저가입니다'}
                </div>
                {headlineCut > 0 && (
                  <div className="text-[13px] font-semibold">
                    연간 {animatedAnnual.toLocaleString('ko-KR')}원 절감 예상
                  </div>
                )}
              </div>

              {isEmpty && (onFillAiRank1 || onApplyPreset) && (
                <div className="mt-3.5 flex flex-col gap-2">
                  {onFillAiRank1 && (
                    <button
                      type="button"
                      onClick={onFillAiRank1}
                      className="tap-target w-full cursor-pointer rounded-xl bg-[#3A2415] px-3 py-2.5 text-[13px] font-bold text-[#FFFDF7] transition-colors hover:bg-[#573620]"
                    >
                      AI 1위 조합 채우기
                    </button>
                  )}
                  {onApplyPreset && (
                    <button
                      type="button"
                      onClick={onApplyPreset}
                      className="tap-target w-full cursor-pointer rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] px-3 py-2.5 text-[13px] font-bold text-[#3A2415] transition-colors hover:border-[#80603F]"
                    >
                      대표 프리셋 적용
                    </button>
                  )}
                </div>
              )}

              {result.expiringSoonOffers.length > 0 && (
                <div className="mt-3.5 rounded-lg border border-[#E5B887] bg-[var(--warn-amber-soft)] px-3 py-2 text-[13px] text-[var(--warn-amber)]">
                  <div className="font-bold">만료 임박 프로모션</div>
                  {result.expiringSoonOffers.map((e) => (
                    <div key={e.offerId} className="mt-0.5 tabular-nums">
                      • {e.name} — {e.expiresAt} (D-{e.daysLeft})
                    </div>
                  ))}
                </div>
              )}

              <hr className="receipt-divider my-4" />

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyShareText}
                  disabled={isEmpty}
                  className="peel-press min-h-12 cursor-pointer rounded-full bg-[#3A2415] px-3 text-[15px] font-bold whitespace-nowrap text-[#FCF5E3] hover:bg-[#573620] disabled:opacity-60"
                >
                  <span aria-live="polite">{shareState}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={exporting || isEmpty}
                  className="peel-press min-h-12 cursor-pointer rounded-full border border-[#3A2415] px-3 text-[15px] font-bold whitespace-nowrap hover:bg-[#F1E2C3] disabled:opacity-60"
                >
                  {exporting ? '만드는 중' : 'PNG 저장'}
                </button>
              </div>
              <div className="mt-1 flex flex-wrap justify-center gap-x-4 text-[13px] font-semibold underline underline-offset-4">
                <button type="button" onClick={onCopyLink} className="tap-target cursor-pointer">
                  링크 복사
                </button>
                <button type="button" onClick={onSaveCombo} className="tap-target cursor-pointer">
                  조합 저장
                </button>
                <button type="button" onClick={handleDownloadSvg} className="tap-target cursor-pointer">
                  SVG 저장
                </button>
                <button type="button" onClick={handleDownloadIcs} className="tap-target cursor-pointer">
                  .ics 알림 저장
                </button>
                <a
                  href={reportUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="tap-target inline-flex items-center"
                >
                  가격 제보
                </a>
              </div>

              {onOpenProof && (
                <button
                  type="button"
                  onClick={onOpenProof}
                  className="tap-target mt-2.5 w-full cursor-pointer rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] px-3 py-2 text-[13px] font-bold text-[#3A2415] transition-colors hover:border-[#A9311D] hover:text-[#80603F]"
                >
                  AI 검증 근거 보기 (GenRank 원문·인용)
                </button>
              )}

              {actionMessage && (
                <p
                  role="status"
                  className="mt-2.5 text-center text-[13px] font-bold text-[#3A2415]"
                >
                  {actionMessage}
                </p>
              )}

              <p className="mt-3.5 border-t border-[#D7CEC0] pt-2.5 text-[13px] leading-relaxed text-[#6B4B2E] break-keep">
                {GENRANK_DISCLAIMER}
              </p>
              </div>
            </div>
          </div>

          {/* Right/Bottom: Interactive Checklist & Secondary Savings Advisories */}
          <div
            className={
              layout === 'sidebar'
                ? 'gogung-panel space-y-5 rounded-2xl p-4 sm:p-5'
                : 'gogung-panel space-y-5 rounded-2xl p-5 sm:p-6 2xl:p-8'
            }
          >
            {result.steps.length > 0 ? (
              <FoldSection
                title="갈아타기 순서"
                summary={`${result.steps.length}단계, 끝낸 단계 ${
                  result.steps.filter((step) => checkedSteps[`${step.kind}-${step.label}`]).length
                }개`}
              >
                <ul className="space-y-2.5">
                  {result.steps.map((step) => {
                    const key = `${step.kind}-${step.label}`;
                    const done = Boolean(checkedSteps[key]);
                    return (
                      <li
                        key={key}
                        className="flex items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-[#FFFDF7] px-3.5 py-2.5 text-[13px] leading-snug 2xl:px-4 2xl:py-3 2xl:text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => onToggleStep(key)}
                          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#3A2415]"
                          aria-label={step.label}
                        />
                        <span
                          className={`min-w-0 flex-1 break-keep ${
                            done
                              ? 'text-[var(--ink-secondary)] line-through'
                              : 'text-[var(--ink-primary)]'
                          }`}
                        >
                          <strong className="mr-1.5 tabular-nums">
                            {step.order}.
                          </strong>
                          {step.label}
                          {step.url && (
                            <a
                              href={step.url}
                              target="_blank"
                              rel="noreferrer"
                              className="ml-1.5 inline-block whitespace-nowrap font-bold text-[var(--save-emerald)] underline underline-offset-2"
                            >
                              이동↗
                            </a>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </FoldSection>
            ) : (
              <div className="space-y-3 rounded-xl border border-[#E6D6B8] bg-[#F1E2C3] p-4 text-sm text-[#6B4B2E]">
                <p className="break-keep">
                  감자밭에서 구독을 뽑으면 해지와 가입 순서를 정리해 드려요.
                </p>
                {(onFillAiRank1 || onApplyPreset) && (
                  <div className="flex flex-wrap gap-2">
                    {onFillAiRank1 && (
                      <button
                        type="button"
                        onClick={onFillAiRank1}
                        className="tap-target cursor-pointer rounded-lg bg-[#3A2415] px-4 py-2 text-[13px] font-bold text-[#FCF5E3] transition-colors hover:bg-[#573620]"
                      >
                        AI 1위 조합 채우기
                      </button>
                    )}
                    {onApplyPreset && (
                      <button
                        type="button"
                        onClick={onApplyPreset}
                        className="tap-target cursor-pointer rounded-lg border border-[#E6D6B8] bg-[#FFFDF7] px-4 py-2 text-[13px] font-bold text-[#3A2415] transition-colors hover:border-[#80603F]"
                      >
                        대표 프리셋 적용
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {hasTips && (
              <div className="border-t border-[var(--border-subtle)] pt-5">
                <FoldSection
                  title="추가로 아끼는 방법"
                  summary={[
                    result.iosWarnings.length > 0 && `앱스토어 결제 주의 ${result.iosWarnings.length}건`,
                    result.mvnoTips.length > 0 && `알뜰폰 요금제 ${result.mvnoTips.length}건`,
                    result.advisoryCards.length > 0 && '할인 카드',
                  ]
                    .filter(Boolean)
                    .join(', ')}
                >
                <div className="space-y-2.5 text-[13px]">

                {result.iosWarnings.map((w) => {
                  const brandHref = buildBrandPath(w.brandId);
                  const isChecked = detectedIosBrandIds.includes(w.brandId);
                  return (
                    <div
                      key={w.brandId}
                      className="rounded-lg border border-[#E9BFAE] bg-[var(--stamp-red-soft)] px-3.5 py-2.5 text-[#A9311D] break-keep"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong>iOS 인앱 주의:</strong>{' '}
                          <a
                            href={brandHref}
                            onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                            className="font-bold underline underline-offset-2"
                          >
                            {w.brandName}
                          </a>
                          는 웹 대비 월{' '}
                          <span className="font-bold tabular-nums whitespace-nowrap">
                            +{w.extraFeeKrw.toLocaleString('ko-KR')}원
                          </span>{' '}
                          더 비쌉니다.
                        </span>
                        {onToggleIosBrand && (
                          <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap text-[13px] font-bold text-[#A9311D]">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => onToggleIosBrand(w.brandId)}
                              className="h-4 w-4 shrink-0 cursor-pointer accent-[#3A2415]"
                            />
                            앱 결제 중
                          </label>
                        )}
                      </div>
                    </div>
                  );
                })}

                {result.mvnoTips.map((t) => (
                  <div
                    key={t.brandId}
                    className="rounded-lg border border-[#CDB48F] bg-[var(--save-emerald-soft)] px-3.5 py-2.5 text-[#3A2415] break-keep"
                  >
                    <strong>{t.title}</strong>
                    <p className="mt-0.5 leading-relaxed">{t.summary}</p>
                  </div>
                ))}

                {result.advisoryCards.length > 0 && (
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[#FFFDF7] px-3.5 py-3">
                    <div className="font-bold text-[var(--ink-primary)]">
                      현역 AI·구독 특화 카드
                    </div>
                    <ul className="mt-1.5 space-y-1.5 text-[var(--ink-secondary)] break-keep">
                      {result.advisoryCards.slice(0, 3).map((card) => (
                        <li key={card.id}>
                          <strong className="text-[var(--ink-primary)]">
                            {card.name}
                          </strong>
                          : {card.benefitSummary}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                </div>
                </FoldSection>
              </div>
            )}
          </div>
        </div>
      </div>
    </ScrollRevealSection>
  );
}
