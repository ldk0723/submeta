import { useState } from 'react';
import { genrankEntityUrl, type WeeklyMover, type WeeklyReceiptImpact } from '../engine/aiTax';
import { generateWeeklyCheckIcs } from '../engine/ics';
import { buildBrandPath } from '../router';
import { downloadFile } from './downloadFile';
import { describeRankMove, getSproutTrend, Sprout } from './Sprout';
import { handleNavClick } from './navClick';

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
  const shownMovers = movers.slice(0, 6);

  const handleDownload = () => {
    const first = shownMovers[0];
    downloadFile(
      generateWeeklyCheckIcs({
        weekStart,
        headlineMover: first
          ? `${first.brandName} ${describeRankMove(first.rank, first.previousRank)}`
          : '',
      }),
      'text/calendar;charset=utf-8',
      'gamja-peel-weekly-check.ics',
    );
    setIcsSaved(true);
    window.setTimeout(() => setIcsSaved(false), 2600);
  };

  return (
    <section id="sec-weekly-sprout" aria-label="이번 주 순위 변동" className="scroll-mt-20">
      {rankChangeNotice && (
        <p role="status" className="mb-3 text-base font-semibold break-keep">
          {rankChangeNotice}
        </p>
      )}
      {weeklyImpact.expiringOffers.length > 0 && (
        <p className="mb-3 text-base font-semibold text-[#A9311D] break-keep">
          곧 끝나는 혜택:{' '}
          {weeklyImpact.expiringOffers
            .map((offer) => `${offer.name} ${offer.daysLeft}일 남음`)
            .join(', ')}
        </p>
      )}

      {shownMovers.length === 0 ? (
        <p className="text-base">이번 주에는 순위가 바뀐 구독이 없어요.</p>
      ) : (
        <ul className="potato-field grid grid-cols-2 gap-x-2 gap-y-5 rounded-[24px] bg-[#6B4322] px-3 py-5 text-[#FFF6DF] sm:grid-cols-3 lg:grid-cols-6">
          {shownMovers.map((mover) => {
            const picked = selectedBrandIds.includes(mover.brandId);
            const href = buildBrandPath(mover.brandId);
            return (
              <li key={mover.brandId} className="text-center text-[15px]">
                <Sprout
                  trend={getSproutTrend(mover.rank, mover.previousRank)}
                  picked={picked}
                  className="mx-auto w-20"
                />
                <a
                  href={href}
                  onClick={(e) => handleNavClick(e, href, onNavigate)}
                  className="font-semibold hover:underline"
                >
                  {mover.brandName}
                </a>
                <p className="tabular-nums">{describeRankMove(mover.rank, mover.previousRank)}</p>
                <div className="flex justify-center gap-3 text-sm">
                  <a
                    href={genrankEntityUrl(mover.genrankSlug)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${mover.brandName} GenRank 원문`}
                    className="tap-target inline-flex items-center underline underline-offset-2"
                  >
                    GenRank
                  </a>
                  <button
                    type="button"
                    aria-pressed={picked}
                    aria-label={`${mover.brandName} ${picked ? '다시 심기' : '뽑기'}`}
                    onClick={() => onAddOrFocusBrand(mover.brandId)}
                    className="tap-target cursor-pointer underline underline-offset-2"
                  >
                    {picked ? '다시 심기' : '뽑기'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="button" onClick={handleDownload} className="chip">
          {icsSaved ? '캘린더 파일을 저장했어요' : '월요일마다 캘린더로 알림 받기'}
        </button>
        <p className="text-sm text-[#80603F] tabular-nums">
          {`측정 주: ${weekStart} (GenRank v${methodologyVersion})`}. 순위는 월요일마다 바뀌어요.
        </p>
      </div>
    </section>
  );
}
