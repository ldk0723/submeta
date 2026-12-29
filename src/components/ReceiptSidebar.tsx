import { useEffect, useRef, useState } from 'react';
import {
  BRAND_BY_ID,
  CARRIER_LABELS,
  CATALOG_CHECKED_AT,
  GENRANK_DISCLAIMER,
} from '../engine/catalog';
import { generateBillingIcs } from '../engine/ics';
import { generateReceiptSvg, svgToPngBlob } from '../engine/receipt';
import {
  diagnoseSubscriptionPersona,
  generateShareCardSvg,
} from '../engine/shareCard';
import { buildPriceReportUrl } from '../engine/shareState';
import { useAnimatedNumber } from '../hooks/useMotion';
import type { OptimizeResult, UserConstraints } from '../engine/types';
import { ScrollRevealSection } from './ScrollRevealSection';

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
}: ReceiptSidebarProps) {
  const [exporting, setExporting] = useState(false);
  const [stampPulsing, setStampPulsing] = useState(false);
  const [receiptMode, setReceiptMode] = useState<'receipt' | 'card'>('receipt');
  const [cardNotice, setCardNotice] = useState<string | null>(null);
  const prevSavingsRef = useRef<number>(result.savingsVsDirectKrw);

  const animatedOptimal = useAnimatedNumber(result.optimalTotalKrw, 360);
  const animatedSavings = useAnimatedNumber(result.savingsVsDirectKrw, 360);
  const animatedAnnual = useAnimatedNumber(result.annualSavingsKrw, 360);
  const persona = diagnoseSubscriptionPersona(result);

  useEffect(() => {
    if (prevSavingsRef.current === result.savingsVsDirectKrw) return;
    prevSavingsRef.current = result.savingsVsDirectKrw;
    setStampPulsing(false);
    const raf = window.requestAnimationFrame(() => setStampPulsing(true));
    const timer = window.setTimeout(() => setStampPulsing(false), 450);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [result.savingsVsDirectKrw]);

  const selectedBrandNames = result.selectedBrandIds.map(
    (id) => BRAND_BY_ID[id]?.name ?? id,
  );
  const offerNames = result.chosenOffers.map((r) => r.offer.name);

  const buildSvg = () =>
    receiptMode === 'card'
      ? generateShareCardSvg({
          persona,
          weekStart,
          methodologyVersion,
          catalogCheckedAt,
          selectedBrandNames,
          optimalTotalKrw: result.optimalTotalKrw,
          directTotalKrw: result.directTotalKrw,
          aiRank1TotalKrw: result.aiRank1TotalKrw,
          topRouteNames: offerNames.slice(0, 3),
        })
      : generateReceiptSvg({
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
          savingsVsDirectKrw: result.savingsVsDirectKrw,
          annualSavingsKrw: result.annualSavingsKrw,
        });

  const handleDownloadSvg = () => {
    const svg = buildSvg();
    triggerDownload(
      new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      `submeta-${receiptMode === 'card' ? 'share-card' : 'receipt'}-${weekStart}.svg`,
    );
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      const svg = buildSvg();
      const pngBlob = await svgToPngBlob(svg, 1080, 1440);
      triggerDownload(
        pngBlob,
        `submeta-${receiptMode === 'card' ? 'share-card' : 'receipt'}-${weekStart}.png`,
      );
    } catch {
      handleDownloadSvg();
    } finally {
      setExporting(false);
    }
  };

  const handleCopyCardSummary = async () => {
    const text = `[구독메타] 나의 유형: ${persona.title}\n월 ${persona.monthlySavingsKrw.toLocaleString('ko-KR')}원 절약 · 3년 누적 ${persona.threeYearSavingsKrw.toLocaleString('ko-KR')}원 절약 예상\n조합: ${selectedBrandNames.join(' · ')}\n출처: GenRank.com (${weekStart})`;
    try {
      await navigator.clipboard.writeText(text);
      setCardNotice('공유 문구를 복사했습니다.');
    } catch {
      setCardNotice('복사 권한이 없습니다.');
    }
    window.setTimeout(() => setCardNotice(null), 2400);
  };

  const handleDownloadIcs = () => {
    const now = new Date();
    const nextMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1),
    );
    const ics = generateBillingIcs({
      title: `구독메타 점검 (${selectedBrandNames.slice(0, 2).join('+') || '구독'})`,
      dayOfMonth: now.getUTCDate(),
      year: nextMonth.getUTCFullYear(),
      month: nextMonth.getUTCMonth() + 1,
      description: `최적 경로: ${offerNames.join(', ')} (월 ${result.optimalTotalKrw.toLocaleString('ko-KR')}원)`,
    });
    triggerDownload(
      new Blob([ics], { type: 'text/calendar;charset=utf-8' }),
      'submeta-reminder.ics',
    );
  };

  const reportUrl = buildPriceReportUrl({
    brandNames: selectedBrandNames,
    offerNames,
  });

  const hasTips =
    result.iosWarnings.length > 0 ||
    result.mvnoTips.length > 0 ||
    result.advisoryCards.length > 0;

  return (
    <ScrollRevealSection id="sec-receipt" ariaLabel="04 절약 영수증 및 SNS 공유 카드">
      <div id="receipt-panel" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 px-0.5">
          <div>
            <p className="text-xs font-bold text-[#1D4ED8]">
              04 · 절약 영수증 &amp; SNS 공유 카드
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
              실시간 절약 영수증 · 공유 결과 카드
            </h2>
          </div>
          <div className="inline-flex rounded-xl border border-[#DCE4EE] bg-[#EEF3F9] p-1">
            <button
              type="button"
              onClick={() => setReceiptMode('receipt')}
              className={`tap-target cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                receiptMode === 'receipt'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              실물 영수증
            </button>
            <button
              type="button"
              onClick={() => setReceiptMode('card')}
              className={`tap-target cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                receiptMode === 'card'
                  ? 'bg-[#1D4ED8] text-white'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              SNS 공유 카드
            </button>
          </div>
        </div>

        {/* Desktop 2-Column Editorial Spread */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[410px_minmax(0,1fr)] lg:items-start">
          {/* Left: Physical Receipt OR Viral SNS Share Card */}
          <div className="py-2">
            {receiptMode === 'card' ? (
              <div className="overflow-hidden rounded-2xl bg-[#0F172A] p-5 text-[#F8FAFC] shadow-lg sm:p-6">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-[#38BDF8]">나의 구독 유형 진단</span>
                  <span className="text-[#94A3B8] tabular-nums">{catalogCheckedAt}</span>
                </div>
                <h3 className="mt-2 text-2xl font-extrabold tracking-tight">
                  {persona.title}
                </h3>
                <p className="mt-1 text-xs text-[#CBD5E1] break-keep">
                  {persona.tagline}
                </p>
                <div className="mt-4 rounded-xl bg-[#162033] p-4 tabular-nums">
                  <p className="text-xs text-[#94A3B8]">3년 누적 절약 예상액</p>
                  <p className="font-display mt-1 text-3xl font-bold text-[#34D399]">
                    {persona.threeYearSavingsKrw.toLocaleString('ko-KR')}원
                  </p>
                  <p className="mt-1 text-xs text-[#E2E8F0]">
                    월 {persona.monthlySavingsKrw.toLocaleString('ko-KR')}원 · 1년{' '}
                    {persona.annualSavingsKrw.toLocaleString('ko-KR')}원 · AI 1위 대비 연{' '}
                    {persona.aiGapAnnualKrw.toLocaleString('ko-KR')}원
                  </p>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    disabled={exporting}
                    className="tap-target cursor-pointer rounded-xl bg-[#1D4ED8] px-3 py-2.5 text-xs font-bold text-white hover:bg-[#2563EB] disabled:opacity-60"
                  >
                    {exporting ? '생성 중...' : '카드 PNG 저장'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSvg}
                    className="tap-target cursor-pointer rounded-xl border border-white/20 bg-white/10 px-3 py-2.5 text-xs font-bold text-white hover:bg-white/20"
                  >
                    카드 SVG 저장
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyCardSummary}
                    className="tap-target col-span-2 cursor-pointer rounded-xl border border-[#34D399]/35 bg-[#34D399]/15 px-3 py-2.5 text-xs font-bold text-[#A7F3D0] hover:bg-[#34D399]/25"
                  >
                    SNS 요약 문구 복사
                  </button>
                </div>
                {cardNotice && (
                  <p className="mt-2.5 text-center text-xs font-bold text-[#34D399]">
                    {cardNotice}
                  </p>
                )}
                {onOpenProof && (
                  <button
                    type="button"
                    onClick={onOpenProof}
                    className="mt-4 w-full cursor-pointer rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-[#93C5FD] transition hover:bg-white/10"
                  >
                    AI 검증 근거 보기 (GenRank 원문·인용)
                  </button>
                )}
                <p className="mt-3.5 border-t border-white/12 pt-2.5 text-[10px] leading-relaxed text-[#94A3B8] break-keep">
                  출처: GenRank.com ({weekStart} · v{methodologyVersion}) · {GENRANK_DISCLAIMER}
                </p>
              </div>
            ) : (
            <div className="receipt-surface rounded-sm p-5 sm:p-6">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono-label text-[10px] font-bold text-[var(--stamp-red)]">
                    SUBMETA RECEIPT · NO.{weekStart.replace(/-/g, '')}
                  </p>
                  <h3 className="mt-0.5 text-lg font-extrabold tracking-tight text-[var(--ink-primary)]">
                    구독메타 절약 영수증
                  </h3>
                </div>
                <span className="shrink-0 rounded bg-[var(--ink-primary)] px-2 py-0.5 text-[10px] font-bold text-[#F8FAFC]">
                  {CARRIER_LABELS[constraints.carrier]}
                </span>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--ink-secondary)] tabular-nums">
                <span>출처: GenRank.com ({weekStart} · v{methodologyVersion})</span>
                <span>·</span>
                <span>요금 {catalogCheckedAt}</span>
                <span>·</span>
                <span>1$≈{Math.round(fxRate).toLocaleString('ko-KR')}원</span>
              </div>

              <hr className="receipt-divider-strong my-3.5" />

              <div className="space-y-1.5 text-[13px] tabular-nums">
                <div className="flex items-center justify-between gap-2 text-[var(--ink-secondary)]">
                  <span>AI 1위 그대로 (정가)</span>
                  <span>월 {result.aiRank1TotalKrw.toLocaleString('ko-KR')}원</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-[var(--ink-secondary)]">
                  <span>내 선택 직구독 합계</span>
                  <span>월 {result.directTotalKrw.toLocaleString('ko-KR')}원</span>
                </div>
                <div className="flex items-baseline justify-between gap-2 pt-1 font-extrabold text-[var(--save-emerald)]">
                  <span className="text-sm">구독메타 공식 최적</span>
                  <span className="font-display text-2xl font-bold sm:text-[26px]">
                    월 {animatedOptimal.toLocaleString('ko-KR')}원
                  </span>
                </div>
              </div>

              <div
                className={`stamp-badge mt-4 rounded-md px-3 py-2 text-center tabular-nums ${
                  stampPulsing ? 'stamp-press' : ''
                }`}
              >
                <div className="text-sm font-extrabold">
                  {result.savingsVsDirectKrw > 0
                    ? `월 ${animatedSavings.toLocaleString('ko-KR')}원 절약 (-${result.savingsRatePct}%)`
                    : result.selectedBrandIds.length === 0
                      ? '구독을 선택해 주세요'
                      : '현재 선택 기준 최저가입니다'}
                </div>
                {result.annualSavingsKrw > 0 && (
                  <div className="text-[11px] font-semibold">
                    연간 {animatedAnnual.toLocaleString('ko-KR')}원 절감 예상
                  </div>
                )}
              </div>

              {result.expiringSoonOffers.length > 0 && (
                <div className="mt-3.5 rounded-lg border border-[#E5B887] bg-[var(--warn-amber-soft)] px-3 py-2 text-[11px] text-[var(--warn-amber)]">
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
                  className="tap-target cursor-pointer rounded-lg bg-[var(--ink-primary)] px-3 py-2.5 text-xs font-bold text-[#F8FAFC] transition-opacity hover:opacity-90"
                >
                  조합 저장
                </button>
                <button
                  type="button"
                  onClick={onCopyLink}
                  className="tap-target cursor-pointer rounded-lg border border-[#0F172A] bg-white px-3 py-2.5 text-xs font-bold text-[#0F172A] transition-colors hover:bg-[#EEF3F9]"
                >
                  링크 복사
                </button>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={exporting}
                  className="cursor-pointer rounded-lg border border-[#CBD5E1] bg-white px-2 py-2 text-[11.5px] font-bold text-[#0F172A] transition-colors hover:border-[#1D4ED8] disabled:opacity-60"
                >
                  {exporting ? '생성 중...' : 'PNG 저장'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="cursor-pointer rounded-lg border border-[#CBD5E1] bg-white px-2 py-2 text-[11.5px] font-bold text-[#0F172A] transition-colors hover:border-[#1D4ED8]"
                >
                  SVG 저장
                </button>
                <button
                  type="button"
                  onClick={handleDownloadIcs}
                  className="cursor-pointer rounded-lg border border-[#CBD5E1] bg-white px-2 py-2 text-[11.5px] font-bold text-[#0F172A] transition-colors hover:border-[#1D4ED8]"
                >
                  .ics 알림 저장
                </button>
                <a
                  href={reportUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center rounded-lg border border-[#FECDD3] bg-[#FFF1F2] px-2 py-2 text-[11.5px] font-bold text-[#E11D48] transition-colors hover:border-[#E11D48]"
                >
                  가격 10초 제보 ↗
                </a>
              </div>

              {onOpenProof && (
                <button
                  type="button"
                  onClick={onOpenProof}
                  className="mt-2.5 w-full cursor-pointer rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs font-bold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
                >
                  AI 검증 근거 보기 (GenRank 원문·인용)
                </button>
              )}

              {actionMessage && (
                <p
                  role="status"
                  className="mt-2.5 text-center text-xs font-bold text-[#059669]"
                >
                  {actionMessage}
                </p>
              )}

              <p className="mt-3.5 border-t border-[#CBD5E1] pt-2.5 text-[10px] leading-relaxed text-[#475569] break-keep">
                {GENRANK_DISCLAIMER}
              </p>
            </div>
            )}
          </div>

          {/* Right: Interactive Checklist & Secondary Savings Advisories */}
          <div className="gogung-panel space-y-5 rounded-2xl p-5 sm:p-6 2xl:p-8">
            {result.steps.length > 0 ? (
              <div>
                <h3 className="font-mono-label text-[10px] font-bold text-[var(--ink-secondary)]">
                  CHECKLIST · 갈아타기 순서
                </h3>
                <ul className="mt-3 space-y-2.5">
                  {result.steps.map((step) => {
                    const key = `${step.kind}-${step.label}`;
                    const done = Boolean(checkedSteps[key]);
                    return (
                      <li
                        key={key}
                        className="flex items-start gap-2.5 rounded-lg border border-[var(--border-subtle)] bg-white/75 px-3.5 py-2.5 text-[13px] leading-snug 2xl:px-4 2xl:py-3 2xl:text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => onToggleStep(key)}
                          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#059669]"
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
              <div className="rounded-xl bg-[var(--bg-subtle)] p-4 text-sm text-[var(--ink-secondary)]">
                01 구독 고르기에서 서비스를 선택하면 해지·가입 순서 체크리스트가 자동으로 생성됩니다.
              </div>
            )}

            {hasTips && (
              <div className="space-y-2.5 border-t border-[var(--border-subtle)] pt-5 text-xs">
                <h3 className="font-mono-label text-[10px] font-bold text-[var(--ink-secondary)]">
                  SECONDARY TIPS · 추가 절감
                </h3>

                {result.iosWarnings.map((w) => (
                  <div
                    key={w.brandId}
                    className="rounded-lg border border-[#FECDD3] bg-[var(--stamp-red-soft)] px-3.5 py-2.5 text-[#9F1239] break-keep"
                  >
                    <strong>iOS 인앱 주의:</strong> {w.brandName}는 웹 대비 월{' '}
                    <span className="font-bold tabular-nums whitespace-nowrap">
                      +{w.extraFeeKrw.toLocaleString('ko-KR')}원
                    </span>{' '}
                    더 비쌉니다.
                  </div>
                ))}

                {result.mvnoTips.map((t) => (
                  <div
                    key={t.brandId}
                    className="rounded-lg border border-[#A7F3D0] bg-[var(--save-emerald-soft)] px-3.5 py-2.5 text-[#065F46] break-keep"
                  >
                    <strong>{t.title}</strong>
                    <p className="mt-0.5 leading-relaxed">{t.summary}</p>
                  </div>
                ))}

                {result.advisoryCards.length > 0 && (
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-white/85 px-3.5 py-3">
                    <div className="font-extrabold text-[var(--ink-primary)]">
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
