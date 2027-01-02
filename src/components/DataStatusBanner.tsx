import type { MouseEvent } from 'react';
import type { WeeklyMover, WeeklyReceiptImpact } from '../engine/aiTax';
import { buildBrandPath } from '../router';

export type FetchStatus = 'idle' | 'loading' | 'slow' | 'ready' | 'error' | 'fallback' | 'empty';

export interface DataStatusBannerProps {
  status: FetchStatus;
  errorMessage?: string | null;
  weekStart: string;
  methodologyVersion?: string;
  editionSource: 'snapshot' | 'local' | 'live' | string;
  onRetry?: () => void;
  movers: WeeklyMover[];
  weeklyImpact?: WeeklyReceiptImpact;
  onNavigate?: (href: string) => void;
}

const SOURCE_LABELS: Record<string, string> = {
  live: '최신 동기화본',
  snapshot: '정기 스냅샷',
  local: '기기 저장본',
};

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

export function DataStatusBanner({
  status,
  errorMessage,
  weekStart,
  methodologyVersion,
  editionSource,
  onRetry,
  movers,
  weeklyImpact,
  onNavigate,
}: DataStatusBannerProps) {
  const sourceLabel = SOURCE_LABELS[editionSource] ?? '저장본';
  const showAlert = status === 'error' || status === 'fallback';
  const showEmpty = status === 'empty';
  const showSlow = status === 'slow';
  const showLoading = status === 'loading';
  const topMovers = movers.slice(0, 4);
  const impacted = (weeklyImpact?.affectedMovers ?? [])
    .filter((mover) => mover.relation === 'selected')
    .slice(0, 3);
  const hasExpiry = (weeklyImpact?.expiringOffers.length ?? 0) > 0;

  return (
    <div className="space-y-2">
      {showAlert && (
        <div
          role="alert"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[13px] sm:text-[13px] ${
            status === 'error'
              ? 'border-[#E9BFAE] bg-[#FBE6DC] text-[#A9311D]'
              : 'border-[#CDB48F] bg-[#F1E2C3] text-[#6B4B2E]'
          }`}
        >
          <div className="min-w-0 flex-1 break-keep">
            <strong className="font-bold">
              {status === 'fallback'
                ? '저장된 측정본으로 표시 중입니다.'
                : '최신 측정 데이터를 불러오지 못했습니다.'}
            </strong>
            {errorMessage && (
              <span className="ml-1.5 font-medium">{errorMessage}</span>
            )}
          </div>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="tap-target peel-press shrink-0 cursor-pointer rounded-lg border border-current bg-[#FFFDF7] px-3.5 py-2 text-[13px] font-bold hover:bg-[#FCF5E3]"
            >
              다시 시도
            </button>
          )}
        </div>
      )}

      {showEmpty && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] px-4 py-3 text-[13px] text-[#3A2415] sm:text-[13px]"
        >
          <p className="font-semibold break-keep">
            불러온 측정 회차에 표시할 브랜드·질문 데이터가 없습니다. 잠시 후 다시 시도해 주세요.
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="tap-target peel-press shrink-0 cursor-pointer rounded-lg border border-[#80603F] bg-[#F1E2C3] px-3.5 py-2 text-[13px] font-bold text-[#3A2415] hover:bg-[#E8D5BF]"
            >
              다시 시도
            </button>
          )}
        </div>
      )}

      {showSlow && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CDB48F] bg-[#F1E2C3] px-4 py-3 text-[13px] text-[#6B4B2E] sm:text-[13px]"
        >
          <p className="font-semibold break-keep">
            최신 측정 데이터를 확인하는 응답이 지연되고 있습니다. 현재 저장본을 먼저 보여드립니다.
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="tap-target peel-press shrink-0 cursor-pointer rounded-lg border border-[#6B4B2E] bg-[#FFFDF7] px-3.5 py-2 text-[13px] font-bold text-[#6B4B2E] hover:bg-[#FCF5E3]"
            >
              다시 시도
            </button>
          )}
        </div>
      )}

      {showLoading && (
        <div
          role="status"
          className="rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] px-4 py-2 text-[13px] font-semibold text-[#6B4B2E]"
        >
          최신 측정 데이터를 확인하는 중입니다.
        </div>
      )}

      <div className="flex flex-col gap-1.5 rounded-xl bg-[#FFFDF7] px-4 py-2 sm:px-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 max-w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 text-[13px] tracking-tight text-[#6B4B2E] tabular-nums sm:justify-start sm:gap-2 sm:text-[13px] sm:tracking-normal">
          <div className="flex min-w-0 shrink-0 flex-nowrap items-center gap-1 sm:gap-2">
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-[#E6D6B8] bg-[#FCF5E3] px-1.5 py-0.5 font-bold text-[#3A2415] sm:px-2">
              <span
                className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                  editionSource === 'live' ? 'bg-[#3A2415]' : 'bg-[#80603F]'
                }`}
                aria-hidden="true"
              />
              {sourceLabel}
            </span>
            <span className="shrink-0 whitespace-nowrap font-semibold text-[#3A2415]">
              측정 주: {weekStart}
              {methodologyVersion ? ` (GenRank v${methodologyVersion})` : ''}
            </span>
          </div>
          <a
            href="https://www.genrank.com/ko-kr/c/software-ai-assistants"
            target="_blank"
            rel="noreferrer"
            className="shrink-0 whitespace-nowrap font-bold text-[#3A2415] underline underline-offset-2 hover:text-[#80603F]"
          >
            GenRank.com ↗
          </a>
        </div>

        {(hasExpiry || impacted.length > 0 || topMovers.length > 0) && (
          <div
            aria-label="이번 주 순위 변동 및 만료 안내"
            className="hidden min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar text-[13px] lg:flex lg:justify-end"
          >
            {hasExpiry && weeklyImpact?.expiringOffers[0] && (
              <span className="shrink-0 whitespace-nowrap rounded-md border border-[#E9BFAE] bg-[#FBE6DC] px-2 py-0.5 font-bold text-[#A9311D] tabular-nums">
                D-{weeklyImpact.expiringOffers[0].daysLeft}{' '}
                {weeklyImpact.expiringOffers[0].name}
              </span>
            )}
            <span className="shrink-0 whitespace-nowrap font-bold text-[#6B4B2E]">
              {impacted.length > 0 ? '내 감자 변동' : '주간 변동'}
            </span>
            {(impacted.length > 0 ? impacted : topMovers).map((mover) => {
              const href = buildBrandPath(mover.brandId);
              const improved = mover.delta > 0;
              return (
                <a
                  key={mover.brandId}
                  href={href}
                  onClick={(e) => handleNavClick(e, href, onNavigate)}
                  className="inline-flex min-h-[26px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-[#E6D6B8] bg-[#FCF5E3] px-2 py-0.5 font-semibold text-[#3A2415] tabular-nums transition-colors hover:border-[#80603F]"
                >
                  <span className="whitespace-nowrap">{mover.brandName}</span>
                  <span
                    className={`whitespace-nowrap font-bold ${
                      improved ? 'text-[#3A2415]' : 'text-[#A9311D]'
                    }`}
                  >
                    {improved ? `↑${mover.delta}` : `↓${Math.abs(mover.delta)}`}
                  </span>
                </a>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
