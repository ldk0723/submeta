import type { WeeklyMover, WeeklyReceiptImpact } from '../engine/aiTax';
import { buildBrandPath } from '../router';
import { handleNavClick } from './navClick';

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
  live: '방금 받은 순위예요.',
  local: '이 기기에 저장해 둔 순위예요.',
};

const STATUS_TEXT: Partial<Record<FetchStatus, string>> = {
  error: '최신 순위를 불러오지 못했어요.',
  fallback: '최신 순위를 불러오지 못해 저장해 둔 순위를 보여드려요.',
  empty: '이번에 받은 순위에 구독이나 질문이 없어요. 잠시 뒤에 다시 시도해 주세요.',
  slow: '최신 순위를 받는 데 시간이 걸리고 있어요. 먼저 저장해 둔 순위를 보여드려요.',
  loading: '최신 순위가 있는지 확인하고 있어요.',
};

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
  const statusText = STATUS_TEXT[status];
  const isAlert = status === 'error' || status === 'fallback';
  const mine = (weeklyImpact?.affectedMovers ?? []).filter(
    (mover) => mover.relation === 'selected',
  );
  const shownMovers = mine.length > 0 ? mine.slice(0, 3) : movers.slice(0, 4);
  const expiring = weeklyImpact?.expiringOffers[0];

  return (
    <div className="space-y-3 text-[#3A2415]">
      {statusText && (
        <div
          role={isAlert ? 'alert' : 'status'}
          className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl px-5 py-3 text-base ${
            status === 'error' ? 'bg-[#FBE6DC] text-[#A9311D]' : 'bg-[#F1E2C3]'
          }`}
        >
          <p className="min-w-0 flex-1 break-keep">
            <b className="font-semibold">{statusText}</b>
            {isAlert && errorMessage && <span className="ml-1.5">{errorMessage}</span>}
          </p>
          {status !== 'loading' && onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="tap-target shrink-0 cursor-pointer font-semibold underline underline-offset-4"
            >
              다시 시도
            </button>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 text-sm text-[#6B4B2E] tabular-nums">
        <p>
          {`측정 주: ${weekStart}${methodologyVersion ? ` (GenRank v${methodologyVersion})` : ''}`}{' '}
          {SOURCE_LABELS[editionSource] ?? '저장해 둔 순위예요.'}{' '}
          <a
            href="https://www.genrank.com/ko-kr/c/software-ai-assistants"
            target="_blank"
            rel="noreferrer"
            className="text-link"
          >
            출처 GenRank.com
          </a>
        </p>
        {(expiring || shownMovers.length > 0) && (
          <div
            aria-label="이번 주 순위 변동과 끝나는 혜택"
            role="group"
            className="hidden items-center gap-x-4 lg:flex"
          >
            {expiring && (
              <span className="font-semibold text-[#A9311D]">
                {expiring.name} {expiring.daysLeft}일 남음
              </span>
            )}
            {shownMovers.length > 0 && (
              <span>{mine.length > 0 ? '내 구독 순위 변동' : '이번 주 순위 변동'}</span>
            )}
            {shownMovers.map((mover) => {
              const href = buildBrandPath(mover.brandId);
              return (
                <a
                  key={mover.brandId}
                  href={href}
                  onClick={(e) => handleNavClick(e, href, onNavigate)}
                  className="font-semibold text-[#3A2415] hover:underline"
                >
                  {mover.brandName}{' '}
                  <span className={mover.delta > 0 ? 'text-[#4B6F1B]' : 'text-[#A9311D]'}>
                    {mover.delta > 0 ? `↑${mover.delta}` : `↓${Math.abs(mover.delta)}`}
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
