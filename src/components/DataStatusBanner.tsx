import type { MouseEvent } from 'react';
import type { WeeklyMover, WeeklyReceiptImpact } from '../engine/aiTax';
import { buildBrandPath } from '../router';

export type FetchStatus = 'idle' | 'loading' | 'slow' | 'ready' | 'error' | 'fallback';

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
  const showSlow = status === 'slow';
  const showLoading = status === 'loading';
  const topMovers = movers.slice(0, 4);
  const impacted = weeklyImpact?.affectedMovers.slice(0, 3) ?? [];
  const hasExpiry = (weeklyImpact?.expiringOffers.length ?? 0) > 0;

  return (
    <div className="space-y-2">
      {showAlert && (
        <div
          role="alert"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs sm:text-[13px] ${
            status === 'error'
              ? 'border-[#E5B0A8] bg-[#FAEAE7] text-[#8C2818]'
              : 'border-[#E5C18A] bg-[#FDF2E0] text-[#7A4100]'
          }`}
        >
          <div className="min-w-0 flex-1 break-keep">
            <strong className="font-extrabold">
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
              className="tap-target shrink-0 cursor-pointer rounded-lg border border-current bg-white px-3.5 py-2 text-xs font-bold transition-colors hover:bg-[#F7F3EC]"
            >
              다시 시도
            </button>
          )}
        </div>
      )}

      {showSlow && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5C18A] bg-[#FDF2E0] px-4 py-3 text-xs text-[#7A4100] sm:text-[13px]"
        >
          <p className="font-semibold break-keep">
            최신 측정 데이터를 확인하는 응답이 지연되고 있습니다. 현재 저장본을 먼저 보여드립니다.
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="tap-target shrink-0 cursor-pointer rounded-lg border border-[#9A5200] bg-white px-3.5 py-2 text-xs font-bold text-[#9A5200] hover:bg-[#F7F3EC]"
            >
              다시 시도
            </button>
          )}
        </div>
      )}

      {showLoading && (
        <div
          role="status"
          className="rounded-xl border border-[#DCD5C9] bg-[#F7F3EC] px-4 py-2 text-xs font-semibold text-[#59534B]"
        >
          최신 측정 데이터를 확인하는 중입니다.
        </div>
      )}

      <div className="flex flex-col gap-2 rounded-xl border border-[#DCD5C9] bg-[#F7F3EC] px-3.5 py-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#59534B] tabular-nums">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DCD5C9] bg-[#EFECE7] px-2.5 py-0.5 font-bold text-[#191715]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                editionSource === 'live' ? 'bg-[#146B4A]' : 'bg-[#59534B]'
              }`}
              aria-hidden="true"
            />
            {sourceLabel}
          </span>
          <span className="font-semibold text-[#191715]">
            측정 주: {weekStart}
            {methodologyVersion ? ` (GenRank v${methodologyVersion})` : ''}
          </span>
          <a
            href="https://www.genrank.com/ko-kr/c/software-ai-assistants"
            target="_blank"
            rel="noreferrer"
            className="font-bold text-[#146B4A] underline underline-offset-2 hover:text-[#0E4D35]"
          >
            GenRank.com ↗
          </a>
        </div>

        {(hasExpiry || impacted.length > 0 || topMovers.length > 0) && (
          <div
            aria-label="이번 주 순위 변동 및 만료 안내"
            className="flex flex-wrap items-center gap-1.5 text-[11.5px] sm:justify-end"
          >
            {hasExpiry && weeklyImpact?.expiringOffers[0] && (
              <span className="rounded-md border border-[#E5B0A8] bg-[#FAEAE7] px-2 py-0.5 font-extrabold text-[#A9311D] tabular-nums">
                D-{weeklyImpact.expiringOffers[0].daysLeft}{' '}
                {weeklyImpact.expiringOffers[0].name}
              </span>
            )}
            <span className="font-bold text-[#59534B]">
              {impacted.length > 0 ? '내 조합 변동' : '주간 변동'}
            </span>
            {(impacted.length > 0 ? impacted : topMovers).map((mover) => {
              const href = buildBrandPath(mover.brandId);
              const improved = mover.delta > 0;
              return (
                <a
                  key={mover.brandId}
                  href={href}
                  onClick={(e) => handleNavClick(e, href, onNavigate)}
                  className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-[#DCD5C9] bg-white px-2 py-0.5 font-semibold text-[#191715] tabular-nums transition-colors hover:border-[#191715]"
                >
                  <span>{mover.brandName}</span>
                  <span
                    className={`font-extrabold ${
                      improved ? 'text-[#146B4A]' : 'text-[#A9311D]'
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
