import { useState, type MouseEvent } from 'react';
import {
  genrankEntityUrl,
  type WeeklyMover,
  type WeeklyReceiptImpact,
} from '../engine/aiTax';
import { generateWeeklyCheckIcs } from '../engine/ics';
import { buildBrandPath } from '../router';
import { getSproutTrend, Sprout } from './Sprout';

export interface WeeklySproutAlertProps {
  movers: WeeklyMover[];
  weeklyImpact: WeeklyReceiptImpact;
  rankChangeNotice: string | null;
  weekStart: string;
  methodologyVersion: string;
  selectedBrandIds: string[];
  onAddOrFocusBrand: (brandId: string) => void;
  onNavigate?: (href: string) => void;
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

export function WeeklySproutAlert({
  movers,
  weeklyImpact,
  rankChangeNotice,
  weekStart,
  methodologyVersion,
  selectedBrandIds,
  onAddOrFocusBrand,
  onNavigate,
}: WeeklySproutAlertProps) {
  const [icsSaved, setIcsSaved] = useState(false);
  const selectedSet = new Set(selectedBrandIds);
  const shownMovers = movers.slice(0, 6);

  const handleDownloadWeeklyIcs = () => {
    const headlineMover = shownMovers[0]
      ? `${shownMovers[0].brandName} #${shownMovers[0].previousRank}→#${shownMovers[0].rank}`
      : '순위 변동 확인';
    const ics = generateWeeklyCheckIcs({
      weekStart,
      headlineMover,
    });
    triggerDownload(
      new Blob([ics], { type: 'text/calendar;charset=utf-8' }),
      'gamja-peel-weekly-check.ics',
    );
    setIcsSaved(true);
    window.setTimeout(() => setIcsSaved(false), 2600);
  };

  return (
    <section
      id="sec-weekly-sprout"
      aria-labelledby="weekly-sprout-heading"
      className="scroll-mt-20 space-y-3 text-[#3A2415]"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E6D6B8] pb-3">
        <div>
          <h2
            id="weekly-sprout-heading"
            className="font-serif-kr text-lg font-bold tracking-tight text-[#3A2415] sm:text-xl"
          >
            이번 주 싹 난 감자 경보 (주간 순위 변동)
          </h2>
          <p className="text-[13px] text-[#6B4B2E] tabular-nums">
            측정 주: {weekStart} (GenRank v{methodologyVersion}) · 매주 월요일 새 회차로 싹이 바뀝니다
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadWeeklyIcs}
          className="tap-target peel-press shrink-0 cursor-pointer whitespace-nowrap rounded-xl border border-[#3A2415] bg-[#F1E2C3] px-3.5 py-2 text-[13px] font-bold text-[#3A2415] hover:bg-[#D2E8DA]"
        >
          {icsSaved ? '저장됨 (.ics)' : '매주 월요일 감자 시세 알림(.ics)'}
        </button>
      </div>

      {rankChangeNotice && (
        <p
          role="status"
          className="rounded-lg border border-[#CDB48F] bg-[#F1E2C3] px-3 py-2 text-[13px] font-bold text-[#3A2415]"
        >
          {rankChangeNotice}
        </p>
      )}

      {weeklyImpact.expiringOffers.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E9BFAE] bg-[#FBE6DC] px-3 py-2 text-[13px] text-[#A9311D]">
          <strong className="font-bold">만료 임박 혜택:</strong>
          {weeklyImpact.expiringOffers.map((offer) => (
            <span key={offer.offerId} className="font-semibold tabular-nums">
              D-{offer.daysLeft} {offer.name}
            </span>
          ))}
        </div>
      )}

      {shownMovers.length === 0 ? (
        <div className="rounded-xl border border-[#E6D6B8] bg-[#FCF5E3] p-4 text-[13px] font-semibold text-[#6B4B2E]">
          이번 측정 주({weekStart})에는 주요 순위 변동이 없습니다.
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {shownMovers.map((mover) => {
            const improved = mover.delta > 0;
            const inBasket = selectedSet.has(mover.brandId);
            const brandHref = buildBrandPath(mover.brandId);
            return (
              <li
                key={mover.brandId}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-[13px] ${
                  inBasket
                    ? 'border-[#3A2415] bg-[#F1E2C3]/45'
                    : 'border-[#E6D6B8] bg-[#FCF5E3]/45'
                }`}
              >
                <span className="shrink-0 rounded-lg bg-[#6B4322] px-1" aria-hidden="true">
                  <Sprout
                    trend={getSproutTrend(mover.rank, mover.previousRank)}
                    className="h-11 w-10"
                  />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={brandHref}
                      onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                      className="font-bold text-[#3A2415] hover:text-[#80603F] hover:underline"
                    >
                      {mover.brandName}
                    </a>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[13px] font-bold tabular-nums ${
                        improved
                          ? 'bg-[#F1E2C3] text-[#3A2415]'
                          : 'bg-[#FBE6DC] text-[#A9311D]'
                      }`}
                    >
                      #{mover.previousRank}→#{mover.rank} {improved ? `↑${mover.delta}` : `↓${Math.abs(mover.delta)}`}
                    </span>
                    {inBasket && (
                      <span className="rounded bg-[#3A2415] px-1.5 py-0.5 text-[13px] font-bold text-[#FFFDF7]">
                        내 감자
                      </span>
                    )}
                  </div>
                  <a
                    href={genrankEntityUrl(mover.genrankSlug)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-[13px] font-bold text-[#3A2415] underline underline-offset-2 hover:text-[#80603F]"
                  >
                    GenRank #{mover.rank} ↗
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => onAddOrFocusBrand(mover.brandId)}
                  className="tap-target peel-press shrink-0 cursor-pointer whitespace-nowrap rounded-lg border border-[#E6D6B8] bg-[#FFFDF7] px-3 text-[13px] font-bold text-[#3A2415] hover:border-[#80603F]"
                >
                  {inBasket ? '다시 심기' : '뽑기'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
