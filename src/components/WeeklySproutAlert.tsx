import { useState, type MouseEvent } from 'react';
import {
  genrankEntityUrl,
  type WeeklyMover,
  type WeeklyReceiptImpact,
} from '../engine/aiTax';
import { generateWeeklyCheckIcs } from '../engine/ics';
import { buildBrandPath } from '../router';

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
      className="scroll-mt-20 space-y-3 rounded-2xl border border-[#D8CCB6] bg-[#FFFDF7] p-4 text-[#1F1A16] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#D8CCB6] pb-3">
        <div>
          <p className="font-mono-label text-[10px] font-bold text-[#235D3A]">
            WEEKLY SPROUT · RETURN TRIGGER
          </p>
          <h2
            id="weekly-sprout-heading"
            className="font-serif-kr mt-0.5 text-lg font-bold tracking-tight text-[#1F1A16] sm:text-xl"
          >
            이번 주 싹 난 감자 경보 (주간 순위 변동)
          </h2>
          <p className="text-xs text-[#5E5348] tabular-nums">
            측정 주: {weekStart} (GenRank v{methodologyVersion}) · 매주 월요일 새 회차로 싹이 바뀝니다
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadWeeklyIcs}
          className="tap-target peel-press shrink-0 cursor-pointer whitespace-nowrap rounded-xl border border-[#235D3A] bg-[#E3F1E8] px-3.5 py-2 text-xs font-extrabold text-[#235D3A] hover:bg-[#D2E8DA]"
        >
          {icsSaved ? '저장됨 (.ics)' : '매주 월요일 감자 시세 알림(.ics)'}
        </button>
      </div>

      {rankChangeNotice && (
        <p
          role="status"
          className="rounded-lg border border-[#A5D1BE] bg-[#E3F1E8] px-3 py-2 text-xs font-bold text-[#235D3A]"
        >
          {rankChangeNotice}
        </p>
      )}

      {weeklyImpact.expiringOffers.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#E5C18A] bg-[#FDF2DC] px-3 py-2 text-xs text-[#7A4100]">
          <strong className="font-extrabold">만료 임박 혜택:</strong>
          {weeklyImpact.expiringOffers.map((offer) => (
            <span key={offer.offerId} className="font-semibold tabular-nums">
              D-{offer.daysLeft} {offer.name}
            </span>
          ))}
        </div>
      )}

      {shownMovers.length === 0 ? (
        <div className="rounded-xl border border-[#D8CCB6] bg-[#F6F1E3] p-4 text-xs font-semibold text-[#5E5348]">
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
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                  inBasket
                    ? 'border-[#7A4B2A] bg-[#F3E5D5]/60'
                    : 'border-[#D8CCB6] bg-[#F6F1E3]/45'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <a
                      href={brandHref}
                      onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                      className="font-extrabold text-[#1F1A16] hover:text-[#7A4B2A] hover:underline"
                    >
                      {mover.brandName}
                    </a>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10.5px] font-extrabold tabular-nums ${
                        improved
                          ? 'bg-[#E3F1E8] text-[#235D3A]'
                          : 'bg-[#FCECE8] text-[#B83B22]'
                      }`}
                    >
                      #{mover.previousRank}→#{mover.rank} {improved ? `↑${mover.delta}` : `↓${Math.abs(mover.delta)}`}
                    </span>
                    {inBasket && (
                      <span className="rounded bg-[#7A4B2A] px-1.5 py-0.5 text-[10px] font-bold text-[#FFFDF7]">
                        내 감자
                      </span>
                    )}
                  </div>
                  <a
                    href={genrankEntityUrl(mover.genrankSlug)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block text-[11px] font-bold text-[#235D3A] underline underline-offset-2 hover:text-[#184129]"
                  >
                    GenRank #{mover.rank} ↗
                  </a>
                </div>

                <button
                  type="button"
                  onClick={() => onAddOrFocusBrand(mover.brandId)}
                  className="peel-press min-h-[34px] shrink-0 cursor-pointer whitespace-nowrap rounded-lg border border-[#D8CCB6] bg-[#FFFDF7] px-2.5 text-[11px] font-bold text-[#1F1A16] hover:border-[#7A4B2A]"
                >
                  {inBasket ? '포함됨' : '도마 추가'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
