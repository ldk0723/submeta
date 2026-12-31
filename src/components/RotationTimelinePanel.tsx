import { useState } from 'react';
import { generateRotationIcs } from '../engine/ics';
import type { RotationPlan } from '../engine/rotation';
import { ScrollRevealSection } from './ScrollRevealSection';

export interface RotationTimelinePanelProps {
  plan: RotationPlan;
  billingDay: number;
  onBillingDayChange: (day: number) => void;
  weekStart: string;
  methodologyVersion: string;
  onFillAiRank1?: () => void;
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

const MODE_LABELS: Record<RotationPlan['mode'], string> = {
  'multi-pool': '다중 구독 순환',
  'slot-conflict': '네이버 슬롯 격월 교대',
  'graph-rotation': '동반언급 대안 체험',
  'single-fixed': '현재 조합 유지',
};

const BILLING_DAYS = [1, 5, 10, 15, 20, 25, 28, 31];

export function RotationTimelinePanel({
  plan,
  billingDay,
  onBillingDayChange,
  weekStart,
  methodologyVersion,
  onFillAiRank1,
}: RotationTimelinePanelProps) {
  const [icsSaved, setIcsSaved] = useState(false);

  const handleDownloadRotationIcs = () => {
    const ics = generateRotationIcs(plan, billingDay);
    triggerDownload(
      new Blob([ics], { type: 'text/calendar;charset=utf-8' }),
      'submeta-rotation-3m.ics',
    );
    setIcsSaved(true);
    window.setTimeout(() => setIcsSaved(false), 2600);
  };

  return (
    <ScrollRevealSection id="sec-rotation" ariaLabel="04 3개월 구독 로테이션">
      <div className="gogung-panel rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DCD5C9] pb-4">
          <div>
            <p className="font-mono-label text-[10px] font-bold text-[#A9311D]">
              04 / 3-MONTH ROTATION
            </p>
            <h2 className="font-serif-kr mt-0.5 text-xl font-bold tracking-tight text-[#191715]">
              3개월 구독 로테이션 시간표
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#59534B] break-keep">
              {plan.summaryText}
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-[#DCD5C9] bg-white px-3 py-1 text-[11px] font-bold text-[#191715]">
            {MODE_LABELS[plan.mode]}
          </span>
        </div>

        {/* 3-Month Comparison Strip */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCD5C9] bg-[#EFECE7] px-4 py-3 text-xs tabular-nums">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[#59534B]">
              동시 유지 3개월{' '}
              <strong className="text-[#191715]">
                {plan.simultaneous3MonthKrw.toLocaleString('ko-KR')}원
              </strong>
            </span>
            <span aria-hidden="true" className="text-[#59534B]">
              →
            </span>
            <span className="font-bold text-[#146B4A]">
              로테이션 3개월{' '}
              <strong className="font-display text-base">
                {plan.rotation3MonthKrw.toLocaleString('ko-KR')}원
              </strong>
            </span>
          </div>
          {plan.extra3MonthSavingsKrw > 0 && (
            <span className="rounded border border-[#E5B0A8] bg-[#FAEAE7] px-2.5 py-1 font-extrabold text-[#A9311D]">
              추가 -{plan.extra3MonthSavingsKrw.toLocaleString('ko-KR')}원
            </span>
          )}
        </div>

        {/* Empty State */}
        {plan.mode === 'single-fixed' && plan.simultaneous3MonthKrw === 0 ? (
          <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-[#DCD5C9] bg-white p-4 sm:flex-row sm:items-center">
            <p className="text-xs text-[#59534B] break-keep">
              구독을 선택하면 매월 말일 기준 갈아타기 일정표를 생성합니다.
            </p>
            {onFillAiRank1 && (
              <button
                type="button"
                onClick={onFillAiRank1}
                className="tap-target shrink-0 cursor-pointer rounded-lg bg-[#C43A24] px-4 py-2 text-xs font-bold text-white hover:bg-[#A9311D]"
              >
                AI 1위 조합 채우기
              </button>
            )}
          </div>
        ) : (
          <ol className="mt-4 space-y-3">
            {plan.months.map((month) => (
              <li
                key={month.label}
                className="rounded-xl border border-[#DCD5C9] bg-white p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#191715] tabular-nums">
                    {month.label}
                  </span>
                  <span className="font-display text-base font-bold text-[#146B4A] tabular-nums">
                    월 {month.monthlyTotalKrw.toLocaleString('ko-KR')}원
                  </span>
                </div>

                <ul className="mt-2.5 space-y-1.5 text-xs">
                  {month.switchActions.map((action, idx) => (
                    <li
                      key={`${month.monthOffset}-${action.brandId}-${action.kind}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1 break-keep">
                        <span
                          className={`mr-1.5 inline-block rounded px-1.5 py-0.5 text-[10.5px] font-bold ${
                            action.kind === 'pause'
                              ? 'bg-[#EFECE7] text-[#59534B]'
                              : action.kind === 'expiry-alert'
                                ? 'bg-[#FAEAE7] text-[#A9311D]'
                                : 'bg-[#E6F3ED] text-[#0E4D35]'
                          }`}
                        >
                          {action.kind === 'pause'
                            ? '일시 중지'
                            : action.kind === 'expiry-alert'
                              ? '만료 우선'
                              : action.kind === 'slot-switch'
                                ? '교체 활성'
                                : '유지'}
                        </span>
                        <strong className="text-[#191715]">
                          {action.brandName}
                        </strong>{' '}
                        <span className="text-[#59534B]">{action.reason}</span>
                      </div>
                      {action.genrankUrl && (
                        <a
                          href={action.genrankUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 font-bold text-[#146B4A] hover:underline"
                        >
                          근거 ↗
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}

        {plan.deferredBrandIds.length > 0 && (
          <div className="mt-3 rounded-lg border border-[#E5C18A] bg-[#FDF2E0] px-3.5 py-2.5 text-xs text-[#7A4100] break-keep">
            <strong>4개월 차 대기 슬롯:</strong>{' '}
            {plan.deferredBrandIds.join(', ')} (3개월 이후 순번에 맞춰 활성화)
          </div>
        )}

        {/* Controls: Billing Day + Multi-Event .ics Export */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCD5C9] pt-4 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="rotation-billing-day"
              className="font-bold text-[#59534B]"
            >
              결제일 기준
            </label>
            <select
              id="rotation-billing-day"
              value={billingDay}
              onChange={(e) => onBillingDayChange(Number(e.target.value))}
              className="tap-target rounded-lg border border-[#C9BEAC] bg-white px-3 py-1.5 text-xs font-bold text-[#191715]"
            >
              {BILLING_DAYS.map((day) => (
                <option key={day} value={day}>
                  매월 {day}일 (D-2 알림)
                </option>
              ))}
            </select>
            <span className="text-[11px] text-[#59534B] tabular-nums">
              측정 주: {weekStart} (GenRank v{methodologyVersion})
            </span>
          </div>

          <button
            type="button"
            onClick={handleDownloadRotationIcs}
            className="tap-target cursor-pointer rounded-xl bg-[#191715] px-4 py-2 text-xs font-bold text-[#F7F3EC] transition-opacity hover:opacity-90"
          >
            {icsSaved ? '저장됨 (.ics)' : '3개월 교체 캘린더(.ics) 저장'}
          </button>
        </div>
      </div>
    </ScrollRevealSection>
  );
}
