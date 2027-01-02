import { useState } from 'react';
import { generateRotationIcs } from '../engine/ics';
import type { RotationPlan } from '../engine/rotation';
import { downloadFile } from './downloadFile';
import { ScrollRevealSection } from './ScrollRevealSection';

export interface RotationTimelinePanelProps {
  plan: RotationPlan;
  billingDay: number;
  onBillingDayChange: (day: number) => void;
  onFillAiRank1?: () => void;
}

const ACTION_LABELS: Record<string, string> = {
  pause: '쉬기',
  'expiry-alert': '먼저 쓰기',
  'slot-switch': '켜기',
  start: '켜기',
};

const BILLING_DAYS = [1, 5, 10, 15, 20, 25, 28, 31];

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

export function RotationTimelinePanel({
  plan,
  billingDay,
  onBillingDayChange,
  onFillAiRank1,
}: RotationTimelinePanelProps) {
  const [icsSaved, setIcsSaved] = useState(false);
  const isEmpty = plan.mode === 'single-fixed' && plan.simultaneous3MonthKrw === 0;

  const handleDownload = () => {
    downloadFile(
      generateRotationIcs(plan, billingDay),
      'text/calendar;charset=utf-8',
      'gamja-peel-rotation-3m.ics',
    );
    setIcsSaved(true);
    window.setTimeout(() => setIcsSaved(false), 2600);
  };

  return (
    <ScrollRevealSection id="sec-rotation" ariaLabel="3개월 번갈아 쓰기">
      <p className="max-w-[46em] text-base leading-relaxed break-keep">{plan.summaryText}</p>

      {isEmpty ? (
        onFillAiRank1 && (
          <button type="button" onClick={onFillAiRank1} className="btn mt-4">
            AI가 가장 많이 추천한 구독으로 채우기
          </button>
        )
      ) : (
        <>
          <p className="mt-3 text-base tabular-nums">
            다 같이 쓰면 3개월에{' '}
            <s className="text-[#80603F]">{won(plan.simultaneous3MonthKrw)}</s>, 번갈아 쓰면{' '}
            <b className="font-jua text-xl font-normal">{won(plan.rotation3MonthKrw)}</b>{' '}
            {plan.extra3MonthSavingsKrw > 0 && (
              <span className="inline-block rounded-full bg-[#C9F24B] px-2.5 text-sm font-semibold">
                {won(plan.extra3MonthSavingsKrw)} 더 깎음
              </span>
            )}
          </p>

          <ol className="mt-5 grid gap-x-8 gap-y-6 md:grid-cols-3">
            {plan.months.map((month) => (
              <li key={month.label} className="border-t-2 border-[#3A2415] pt-3">
                <p className="flex items-baseline justify-between gap-2 tabular-nums">
                  <span className="text-[15px] font-semibold">{month.label}</span>
                  <span className="font-jua text-xl">월 {won(month.monthlyTotalKrw)}</span>
                </p>
                <ul className="mt-2 space-y-2 text-[15px] break-keep">
                  {month.switchActions.map((action, index) => (
                    <li key={`${action.brandId}-${action.kind}-${index}`}>
                      <b className={action.kind === 'pause' ? 'text-[#80603F]' : ''}>
                        {action.brandName} {ACTION_LABELS[action.kind] ?? '그대로'}
                      </b>{' '}
                      <span className="text-[#6B4B2E]">{action.reason}</span>{' '}
                      {action.genrankUrl && (
                        <a
                          href={action.genrankUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${action.brandName} GenRank 원문`}
                          className="text-link text-sm"
                        >
                          GenRank
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>

          {plan.deferredBrandIds.length > 0 && (
            <p className="mt-4 text-[15px] break-keep">
              3개월 안에 차례가 오지 않는 구독이 {plan.deferredBrandIds.length}개 있어요. 4개월째부터
              쓰면 돼요.
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <label className="flex items-center gap-2.5 text-[15px]">
              <span className="font-semibold">결제일</span>
              <select
                id="rotation-billing-day"
                value={billingDay}
                onChange={(e) => onBillingDayChange(Number(e.target.value))}
                className="tap-target cursor-pointer rounded-full bg-[#F1E2C3] px-4 text-base"
              >
                {BILLING_DAYS.map((day) => (
                  <option key={day} value={day}>
                    매월 {day}일
                  </option>
                ))}
              </select>
              이틀 전에 알려요
            </label>
            <button type="button" onClick={handleDownload} className="chip">
              {icsSaved ? '캘린더 파일을 저장했어요' : '바꾸는 날 캘린더에 저장'}
            </button>
          </div>
        </>
      )}
    </ScrollRevealSection>
  );
}
