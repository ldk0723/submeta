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
import type { OptimizeResult, UserConstraints } from '../engine/types';
import { ScrollRevealSection } from './ScrollRevealSection';

import { genrankEntityUrl } from '../engine/aiTax';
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
}: ReceiptSidebarProps) {
  const [exporting, setExporting] = useState(false);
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
        hubName: o.offer.hubName,
        priceKrw: o.effectivePriceKrw,
      })),
      aiRank1TotalKrw: result.aiRank1TotalKrw,
      directTotalKrw: result.directTotalKrw,
      optimalTotalKrw: result.optimalTotalKrw,
      savingsVsDirectKrw: headlineCut,
      annualSavingsKrw: headlineCut * 12,
      personaTitle: diagnosis?.persona.title,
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
  const hasTips =
    result.iosWarnings.length > 0 ||
    result.mvnoTips.length > 0 ||
    result.advisoryCards.length > 0;

  return (
    <ScrollRevealSection id="sec-receipt" ariaLabel="04 알감자 영수증">
      <div id="receipt-panel" className="scroll-mt-32 space-y-4 lg:scroll-mt-20">
        <div className="space-y-0.5 px-0.5">
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <p className="shrink-0 whitespace-nowrap text-[13px] font-bold text-[#80603F]">
              영수증
            </p>
            <span className="font-mono-label shrink-0 whitespace-nowrap rounded-full border border-[#E6D6B8] bg-[#FFFDF7] px-2.5 py-0.5 text-[13px] font-bold text-[#6B4B2E] tabular-nums sm:px-3 sm:py-1">
              NO.{weekStart.replace(/-/g, '')}
            </span>
          </div>
          <h2 className="font-serif-kr text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl">
            알감자 영수증 · 실행 체크리스트
          </h2>
        </div>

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
                    <h3 className="font-serif-kr text-lg text-[#FFFDF7]">
                      감자 깎기 알감자 영수증
                    </h3>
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
                    ) : (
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

              {diagnosis && !isEmpty && (
                <div className="mt-3 space-y-1.5 rounded-xl bg-[#FCF5E3] px-3.5 py-2.5 text-[13px] tabular-nums">
                  <div className="flex flex-nowrap items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-[#6B4B2E]">· 결합 누락 껍질</span>
                    <span className="shrink-0 whitespace-nowrap font-bold text-[#3A2415]">
                      {diagnosis.bundleMissTaxKrw > 0
                        ? `-${diagnosis.bundleMissTaxKrw.toLocaleString('ko-KR')}원`
                        : '0원'}
                    </span>
                  </div>
                  <div className="flex flex-nowrap items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-[#6B4B2E]">· AI 1위 인기 껍질 (교체 시)</span>
                    <span className="shrink-0 whitespace-nowrap font-bold text-[#3A2415]">
                      {diagnosis.aiPopularityTaxKrw > 0
                        ? `-${diagnosis.aiPopularityTaxKrw.toLocaleString('ko-KR')}원`
                        : '0원'}
                    </span>
                  </div>
                  <div className="flex flex-nowrap items-center justify-between gap-2">
                    <span className="min-w-0 truncate text-[#6B4B2E]">· 앱스토어 통행 껍질</span>
                    <span className="shrink-0 whitespace-nowrap font-bold text-[#3A2415]">
                      {diagnosis.confirmedAppStoreTaxKrw > 0
                        ? `-${diagnosis.confirmedAppStoreTaxKrw.toLocaleString('ko-KR')}원`
                        : '0원'}
                    </span>
                  </div>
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
                  {diagnosis.lineItems.map((line) => (
                    <li
                      key={line.brandId}
                      className="flex items-center justify-between gap-2 py-2"
                    >
                      <div className="min-w-0 flex-1 truncate">
                        <a
                          href={buildBrandPath(line.brandId)}
                          onClick={(e) =>
                            handleNavClick(e, buildBrandPath(line.brandId), onNavigate)
                          }
                          className="font-bold text-[#3A2415] hover:text-[#80603F] hover:underline"
                        >
                          {line.brandName}
                        </a>
                        <a
                          href={genrankEntityUrl(line.genrankSlug)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${line.brandName} GenRank 원문`}
                          className="ml-1.5 text-[13px] font-bold text-[#3A2415] hover:underline"
                        >
                          {line.genrankRank ? `GenRank #${line.genrankRank} ↗` : 'GenRank ↗'}
                        </a>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {line.deltaKrw > 0 && (
                          <span className="redpen-strike text-[13px]">
                            {line.paidKrw.toLocaleString('ko-KR')}
                          </span>
                        )}
                        <span className="font-bold text-[#3A2415]">
                          {line.optimalAllocatedKrw.toLocaleString('ko-KR')}원
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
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
                  onClick={onSaveCombo}
                  className="tap-target cursor-pointer whitespace-nowrap rounded-xl bg-[#3A2415] px-3 py-2.5 text-[13px] font-bold text-[#FCF5E3] transition-opacity hover:opacity-90"
                >
                  조합 저장
                </button>
                <button
                  type="button"
                  onClick={onCopyLink}
                  className="tap-target cursor-pointer whitespace-nowrap rounded-xl border border-[#3A2415] bg-[#FFFDF7] px-3 py-2.5 text-[13px] font-bold text-[#3A2415] transition-colors hover:bg-[#F1E2C3]"
                >
                  링크 복사
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={exporting}
                  className="tap-target cursor-pointer whitespace-nowrap rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] px-2 py-2 text-[13px] font-bold text-[#3A2415] transition-colors hover:border-[#3A2415] disabled:opacity-60"
                >
                  {exporting ? '생성 중...' : 'PNG 저장'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="tap-target cursor-pointer whitespace-nowrap rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] px-2 py-2 text-[13px] font-bold text-[#3A2415] transition-colors hover:border-[#3A2415]"
                >
                  SVG 저장
                </button>
                <button
                  type="button"
                  onClick={handleDownloadIcs}
                  className="tap-target cursor-pointer whitespace-nowrap rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] px-2 py-2 text-[13px] font-bold text-[#3A2415] transition-colors hover:border-[#3A2415]"
                >
                  .ics 알림 저장
                </button>
                <a
                  href={reportUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="tap-target inline-flex items-center justify-center whitespace-nowrap rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] px-2 py-2 text-[13px] font-bold text-[#3A2415] transition-colors hover:border-[#80603F]"
                >
                  가격 10초 제보 ↗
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
              <div>
                <h3 className="text-sm font-bold text-[#3A2415]">
                  갈아타기 순서
                </h3>
                <ul className="mt-3 space-y-2.5">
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
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-[#E6D6B8] bg-[#F1E2C3] p-4 text-sm text-[#6B4B2E]">
                <p className="break-keep">
                  01 구독 고르기에서 서비스를 선택하면 해지·가입 순서 체크리스트가 자동으로 생성됩니다.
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
              <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-5 text-[13px]">
                <h3 className="font-mono-label text-[13px] font-bold text-[var(--ink-secondary)]">
                  추가로 아끼는 방법
                </h3>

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
            )}
          </div>
        </div>
      </div>
    </ScrollRevealSection>
  );
}
