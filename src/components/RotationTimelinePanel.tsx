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
      'gamja-peel-rotation-3m.ics',
    );
    setIcsSaved(true);
    window.setTimeout(() => setIcsSaved(false), 2600);
  };

  return (
    <ScrollRevealSection id="sec-rotation" ariaLabel="04 3개월 구독 로테이션">
      <div className="space-y-4 text-[#3A2415]">
        <div className="space-y-1 border-b border-[#E6D6B8] pb-3.5">
          <div className="flex flex-nowrap items-center justify-between gap-2">
            <h2 className="font-serif-kr text-xl font-bold tracking-tight text-[#3A2415]">
              3개월 구독 로테이션 시간표
            </h2>
            <span className="shrink-0 whitespace-nowrap rounded-full border border-[#E6D6B8] bg-[#FCF5E3] px-3 py-0.5 text-[13px] font-bold text-[#3A2415]">
              {MODE_LABELS[plan.mode]}
            </span>
          </div>
          <p className="text-[13px] leading-relaxed text-[#6B4B2E] break-keep sm:text-base">
            {plan.summaryText}
          </p>
        </div>

        {/* 3-Month Comparison Strip */}
        <div className="flex flex-col gap-1.5 rounded-xl border border-[#E6D6B8] bg-[#FCF5E3] px-4 py-3 text-[13px] tabular-nums sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-nowrap items-baseline justify-between gap-2 whitespace-nowrap sm:justify-start sm:gap-2.5">
            <span className="shrink-0 text-[#6B4B2E]">
              동시 유지 3개월{' '}
              <strong className="text-[#3A2415]">
                {plan.simultaneous3MonthKrw.toLocaleString('ko-KR')}원
              </strong>
            </span>
            <span aria-hidden="true" className="hidden text-[#6B4B2E] sm:inline">
              →
            </span>
          </div>
          <div className="flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap sm:gap-3">
            <span className="shrink-0 whitespace-nowrap font-bold text-[#3A2415]">
              <span aria-hidden="true" className="mr-1 sm:hidden">
                →
              </span>
              로테이션 3개월{' '}
              <strong className="font-display text-base">
                {plan.rotation3MonthKrw.toLocaleString('ko-KR')}원
              </strong>
            </span>
            {plan.extra3MonthSavingsKrw > 0 && (
              <span className="shrink-0 whitespace-nowrap rounded-full bg-[#C9F24B] px-2.5 py-0.5 text-[#3A2415] text-[13px] font-bold">
                추가 -{plan.extra3MonthSavingsKrw.toLocaleString('ko-KR')}원
              </span>
            )}
          </div>
        </div>

        {/* Empty State */}
        {plan.mode === 'single-fixed' && plan.simultaneous3MonthKrw === 0 ? (
          <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4 sm:flex-row sm:items-center">
            <p className="text-[13px] text-[#6B4B2E] break-keep">
              구독을 선택하면 매월 말일 기준 갈아타기 일정표를 생성합니다.
            </p>
            {onFillAiRank1 && (
              <button
                type="button"
                onClick={onFillAiRank1}
                className="tap-target shrink-0 cursor-pointer rounded-lg bg-[#3A2415] px-4 py-2 text-[13px] font-bold text-[#FCF5E3] hover:bg-[#573620]"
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
                className="rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4"
              >
                <div className="flex flex-nowrap items-center justify-between gap-2">
                  <span className="shrink-0 whitespace-nowrap text-sm font-bold text-[#3A2415] tabular-nums">
                    {month.label}
                  </span>
                  <span className="font-display shrink-0 whitespace-nowrap text-base font-bold text-[#3A2415] tabular-nums">
                    월 {month.monthlyTotalKrw.toLocaleString('ko-KR')}원
                  </span>
                </div>

                <ul className="mt-2.5 space-y-1.5 text-[13px]">
                  {month.switchActions.map((action, idx) => (
                    <li
                      key={`${month.monthOffset}-${action.brandId}-${action.kind}-${idx}`}
                      className="flex flex-nowrap items-start justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1 break-keep">
                        <span
                          className={`mr-1.5 inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-[13px] font-bold ${
                            action.kind === 'pause'
                              ? 'bg-[#F1E2C3] text-[#6B4B2E]'
                              : action.kind === 'expiry-alert'
                                ? 'bg-[#F1E2C3] text-[#6B4B2E]'
                                : 'bg-[#F1E2C3] text-[#3A2415]'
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
                        <strong className="text-[#3A2415]">
                          {action.brandName}
                        </strong>{' '}
                        <span className="text-[#6B4B2E]">{action.reason}</span>
                      </div>
                      {action.genrankUrl && (
                        <a
                          href={action.genrankUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 whitespace-nowrap font-bold text-[#3A2415] underline underline-offset-2 hover:underline"
                        >
                          GenRank 근거 ↗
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
          <div className="mt-3 rounded-lg border border-[#CDB48F] bg-[#F1E2C3] px-3.5 py-2.5 text-[13px] text-[#6B4B2E] break-keep">
            <strong>4개월 차 대기 슬롯:</strong>{' '}
            {plan.deferredBrandIds.join(', ')} (3개월 이후 순번에 맞춰 활성화)
          </div>
        )}

        {/* Controls: Billing Day + Multi-Event .ics Export */}
        <div className="mt-4 flex flex-col gap-3 border-t border-[#E6D6B8] pt-4 text-[13px] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex w-full flex-nowrap items-center gap-2 sm:w-auto">
              <label
                htmlFor="rotation-billing-day"
                className="shrink-0 whitespace-nowrap font-bold text-[#6B4B2E]"
              >
                결제일 기준
              </label>
              <select
                id="rotation-billing-day"
                value={billingDay}
                onChange={(e) => onBillingDayChange(Number(e.target.value))}
                className="tap-target min-w-0 flex-1 rounded-lg border border-[#E6D6B8] bg-[#FFFDF7] px-3 py-1.5 text-[13px] font-bold text-[#3A2415] sm:flex-none"
              >
                {BILLING_DAYS.map((day) => (
                  <option key={day} value={day}>
                    매월 {day}일 (D-2 알림)
                  </option>
                ))}
              </select>
            </div>
            <span className="whitespace-nowrap text-[13px] text-[#6B4B2E] tabular-nums">
              측정 주: {weekStart} (GenRank v{methodologyVersion})
            </span>
          </div>

          <button
            type="button"
            onClick={handleDownloadRotationIcs}
            className="tap-target w-full shrink-0 cursor-pointer whitespace-nowrap rounded-xl bg-[#3A2415] px-4 py-2 text-[13px] font-bold text-[#FCF5E3] transition-opacity hover:opacity-90 sm:w-auto"
          >
            {icsSaved ? '저장됨 (.ics)' : '3개월 교체 캘린더(.ics) 저장'}
          </button>
        </div>
      </div>
    </ScrollRevealSection>
  );
}
