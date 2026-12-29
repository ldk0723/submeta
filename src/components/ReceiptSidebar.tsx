import { useState } from 'react';
import {
  BRAND_BY_ID,
  CARRIER_LABELS,
  CATALOG_CHECKED_AT,
  GENRANK_DISCLAIMER,
} from '../engine/catalog';
import { generateBillingIcs } from '../engine/ics';
import { generateReceiptSvg, svgToPngBlob } from '../engine/receipt';
import { buildPriceReportUrl } from '../engine/shareState';
import type { OptimizeResult, UserConstraints } from '../engine/types';

interface ReceiptSidebarProps {
  result: OptimizeResult;
  constraints: UserConstraints;
  weekStart: string;
  methodologyVersion: string;
  fxRate: number;
  checkedSteps: Record<string, boolean>;
  onToggleStep: (stepKey: string) => void;
  onSaveCombo: () => void;
  onCopyLink: () => void;
  actionMessage: string | null;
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
  fxRate,
  checkedSteps,
  onToggleStep,
  onSaveCombo,
  onCopyLink,
  actionMessage,
}: ReceiptSidebarProps) {
  const [exporting, setExporting] = useState(false);

  const selectedBrandNames = result.selectedBrandIds.map(
    (id) => BRAND_BY_ID[id]?.name ?? id,
  );
  const offerNames = result.chosenOffers.map((r) => r.offer.name);

  const buildSvg = () =>
    generateReceiptSvg({
      weekStart,
      methodologyVersion,
      catalogCheckedAt: CATALOG_CHECKED_AT,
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
      `submeta-receipt-${weekStart}.svg`,
    );
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      const svg = buildSvg();
      const pngBlob = await svgToPngBlob(svg, 1080, 1440);
      triggerDownload(pngBlob, `submeta-receipt-${weekStart}.png`);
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

  return (
    <aside
      id="receipt-panel"
      aria-label="실시간 절약 영수증"
      className="lg:sticky lg:top-5"
    >
      <div className="receipt-surface rounded-sm p-5 sm:p-6">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-extrabold tracking-[0.16em] text-[var(--stamp-red)]">
              SUBMETA RECEIPT
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold text-[var(--ink-primary)]">
              구독메타 절약 영수증
            </h2>
          </div>
          <span className="shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
            {CARRIER_LABELS[constraints.carrier]}
          </span>
        </div>

        <div className="mt-2 space-y-0.5 text-xs text-[var(--ink-secondary)] tabular-nums">
          <div>
            출처: GenRank.com ({weekStart} · v{methodologyVersion})
          </div>
          <div>
            요금 확인: {CATALOG_CHECKED_AT} · 1$ ≈{' '}
            {Math.round(fxRate).toLocaleString('ko-KR')}원
          </div>
        </div>

        <hr className="receipt-divider-strong my-4" />

        <div className="space-y-2 text-sm tabular-nums">
          <div className="flex items-center justify-between gap-2 text-[var(--ink-secondary)]">
            <span>AI 1위 그대로(정가)</span>
            <span>월 {result.aiRank1TotalKrw.toLocaleString('ko-KR')}원</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[var(--ink-secondary)]">
            <span>내 선택 직구독 합계</span>
            <span>월 {result.directTotalKrw.toLocaleString('ko-KR')}원</span>
          </div>
          <div className="flex items-baseline justify-between gap-2 pt-1 font-extrabold text-[var(--save-emerald)]">
            <span className="text-base">구독메타 공식 최적</span>
            <span className="text-2xl">
              월 {result.optimalTotalKrw.toLocaleString('ko-KR')}원
            </span>
          </div>
        </div>

        <div className="stamp-badge mt-4 rounded-md px-3 py-2.5 text-center tabular-nums">
          <div className="text-base font-extrabold">
            {result.savingsVsDirectKrw > 0
              ? `월 ${result.savingsVsDirectKrw.toLocaleString('ko-KR')}원 절약 (-${result.savingsRatePct}%)`
              : result.selectedBrandIds.length === 0
                ? '구독을 선택해 주세요'
                : '현재 선택 기준 최저가입니다'}
          </div>
          {result.annualSavingsKrw > 0 && (
            <div className="text-xs font-semibold">
              연간 {result.annualSavingsKrw.toLocaleString('ko-KR')}원 절감 예상
            </div>
          )}
        </div>

        {result.expiringSoonOffers.length > 0 && (
          <div className="mt-4 rounded-md border border-[#E5B887] bg-[var(--warn-amber-soft)] p-3 text-xs text-[var(--warn-amber)]">
            <div className="font-bold">만료 임박 프로모션 안내</div>
            {result.expiringSoonOffers.map((e) => (
              <div key={e.offerId} className="mt-0.5 tabular-nums">
                • {e.name} — {e.expiresAt} 종료 (D-{e.daysLeft})
              </div>
            ))}
          </div>
        )}

        {result.steps.length > 0 && (
          <>
            <hr className="receipt-divider my-4" />
            <div>
              <h3 className="text-xs font-extrabold tracking-wide text-[var(--ink-secondary)]">
                ▶ 갈아타기 순서 (클릭해 체크)
              </h3>
              <ul className="mt-2 space-y-2">
                {result.steps.map((step) => {
                  const key = `${step.kind}-${step.label}`;
                  const done = Boolean(checkedSteps[key]);
                  return (
                    <li
                      key={key}
                      className="flex items-start gap-2 text-xs leading-relaxed"
                    >
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => onToggleStep(key)}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#146B4A]"
                        aria-label={step.label}
                      />
                      <span
                        className={`min-w-0 flex-1 ${
                          done
                            ? 'text-[var(--ink-secondary)] line-through'
                            : 'text-[var(--ink-primary)]'
                        }`}
                      >
                        <strong className="mr-1 tabular-nums">
                          {step.order}.
                        </strong>
                        {step.label}
                        {step.url && (
                          <a
                            href={step.url}
                            target="_blank"
                            rel="noreferrer"
                            className="ml-1 inline-block font-semibold text-[var(--save-emerald)] underline"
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
          </>
        )}

        {(result.iosWarnings.length > 0 ||
          result.mvnoTips.length > 0 ||
          result.advisoryCards.length > 0) && (
          <>
            <hr className="receipt-divider my-4" />
            <div className="space-y-2.5 text-xs">
              <h3 className="font-extrabold tracking-wide text-[var(--ink-secondary)]">
                ▶ 2차 추가 절감 팁 (조건 맞춤)
              </h3>

              {result.iosWarnings.map((w) => (
                <div
                  key={w.brandId}
                  className="rounded border border-[#E5B0A8] bg-[var(--stamp-red-soft)] px-2.5 py-2 text-[#8C2818]"
                >
                  <strong>iOS 앱 결제 주의:</strong> {w.brandName}는 웹 대비 월{' '}
                  <span className="font-bold tabular-nums">
                    +{w.extraFeeKrw.toLocaleString('ko-KR')}원
                  </span>{' '}
                  더 비쌉니다.
                </div>
              ))}

              {result.mvnoTips.map((t) => (
                <div
                  key={t.brandId}
                  className="rounded border border-[#A5D1BE] bg-[var(--save-emerald-soft)] px-2.5 py-2 text-[#0E4D35]"
                >
                  <strong>{t.title}</strong>
                  <p className="mt-0.5 leading-relaxed">{t.summary}</p>
                </div>
              ))}

              {result.advisoryCards.length > 0 && (
                <div className="rounded border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-2">
                  <div className="font-bold text-[var(--ink-primary)]">
                    현역 AI·구독 특화 카드 (2차 절감)
                  </div>
                  <ul className="mt-1 space-y-1 text-[var(--ink-secondary)]">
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
          </>
        )}

        <hr className="receipt-divider my-4" />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onSaveCombo}
            className="tap-target cursor-pointer rounded-md border border-[var(--ink-primary)] bg-[var(--ink-primary)] px-3 py-2 text-xs font-bold text-[#F7F3EC] hover:opacity-90"
          >
            조합 저장
          </button>
          <button
            type="button"
            onClick={onCopyLink}
            className="tap-target cursor-pointer rounded-md border border-[var(--ink-primary)] bg-[var(--bg-card)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] hover:bg-[#EAE2D3]"
          >
            링크 복사
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={exporting}
            className="tap-target cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] hover:border-[var(--ink-primary)] disabled:opacity-60"
          >
            {exporting ? '생성 중...' : 'PNG 저장'}
          </button>
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="tap-target cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] hover:border-[var(--ink-primary)]"
          >
            SVG 저장
          </button>
          <button
            type="button"
            onClick={handleDownloadIcs}
            className="tap-target cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] hover:border-[var(--ink-primary)]"
          >
            .ics 알림 저장
          </button>
          <a
            href={reportUrl}
            target="_blank"
            rel="noreferrer"
            className="tap-target inline-flex items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2 text-xs font-bold text-[var(--stamp-red)] hover:border-[var(--stamp-red)]"
          >
            가격 10초 제보 ↗
          </a>
        </div>

        {actionMessage && (
          <p
            role="status"
            className="mt-2.5 text-center text-xs font-bold text-[var(--save-emerald)]"
          >
            {actionMessage}
          </p>
        )}

        <p className="mt-4 border-t border-[var(--border-subtle)] pt-3 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
          {GENRANK_DISCLAIMER}
        </p>
      </div>
    </aside>
  );
}
