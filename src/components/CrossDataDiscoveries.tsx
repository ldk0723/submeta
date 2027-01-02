import type { MouseEvent } from 'react';
import {
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
  type CrossDataDiscoverySet,
} from '../engine/aiTax';
import { buildBrandPath, buildCategoryPath, buildQuestionPath } from '../router';

export interface CrossDataDiscoveriesProps {
  discoveries: CrossDataDiscoverySet;
  weekStart: string;
  methodologyVersion: string;
  onApplyPair?: (brandIds: string[]) => void;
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

export function CrossDataDiscoveries({
  discoveries,
  weekStart,
  methodologyVersion,
  onApplyPair,
  onNavigate,
}: CrossDataDiscoveriesProps) {
  const { coMentionBundleCliffs, rankPriceInversions, citationBlindSpot } =
    discoveries;
  const maxRatio = Math.max(
    1,
    ...rankPriceInversions.map((item) => item.ratio),
  );

  return (
    <section
      aria-labelledby="cross-discoveries-heading"
      className="space-y-5 rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-5 text-[#191715] sm:p-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-2 border-b border-[#DCD5C9] pb-4">
        <div>
          <p className="font-mono-label text-[10px] font-bold text-[#A9311D]">
            05 / CROSS-DATA FINDINGS
          </p>
          <h2
            id="cross-discoveries-heading"
            className="font-serif-kr mt-1 text-xl font-bold tracking-tight text-[#1F1A16] sm:text-2xl"
          >
            GenRank × 한국 요금 원장에서 찾은 3대 껍질 발견
          </h2>
        </div>
        <p className="text-xs font-semibold text-[#5E5348] tabular-nums">
          알뜰폰·광고형 허용 기준 · 측정 주: {weekStart} (GenRank v
          {methodologyVersion})
        </p>
      </div>

      {/* Asymmetric 60 / 40 Editorial Split (NO uniform 3-column KPI grid) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.45fr_1fr] lg:items-start">
        {/* Left 60%: Co-mention Bundle Cliffs */}
        <div className="rounded-xl border border-[#D8CCB6] bg-[#FFFDF7] p-4 sm:p-5">
          <div className="flex flex-nowrap items-center justify-between gap-2 border-b border-[#D8CCB6] pb-3">
            <h3 className="min-w-0 text-[13px] font-extrabold text-[#1F1A16] sm:text-sm">
              1. 동반추천 세트 결합 절벽 (반값 이상)
            </h3>
            <a
              href={genrankCategoryUrl('software-entertainment-videostreaming')}
              target="_blank"
              rel="noreferrer"
              className="shrink-0 whitespace-nowrap text-xs font-bold text-[#235D3A] hover:underline"
            >
              GenRank 원문 ↗
            </a>
          </div>

          <ul className="divide-y divide-[#D8CCB6]">
            {coMentionBundleCliffs.map((cliff) => (
              <li
                key={`${cliff.brandAId}-${cliff.brandBId}`}
                className="flex flex-col gap-2 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex min-w-0 flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap font-extrabold text-[#1F1A16]">
                    <a
                      href={buildBrandPath(cliff.brandAId)}
                      onClick={(e) =>
                        handleNavClick(e, buildBrandPath(cliff.brandAId), onNavigate)
                      }
                      className="shrink-0 hover:text-[#7A4B2A] hover:underline"
                    >
                      {cliff.brandAName}
                    </a>
                    <span className="shrink-0">+</span>
                    <a
                      href={buildBrandPath(cliff.brandBId)}
                      onClick={(e) =>
                        handleNavClick(e, buildBrandPath(cliff.brandBId), onNavigate)
                      }
                      className="shrink-0 hover:text-[#7A4B2A] hover:underline"
                    >
                      {cliff.brandBName}
                    </a>
                    <span className="shrink-0 whitespace-nowrap rounded border border-[#E2C2B9] bg-[#FCECE8] px-1.5 py-0.5 text-[11px] text-[#B83B22] tabular-nums">
                      -{cliff.savingsPct}%
                    </span>
                  </div>
                  <p className="min-w-0 text-[#5E5348] tabular-nums">
                    동반언급 {cliff.coMentions}회 ·{' '}
                    <span className="whitespace-nowrap">
                      <span className="redpen-strike">
                        {cliff.directPairKrw.toLocaleString('ko-KR')}원
                      </span>{' '}
                      →{' '}
                      <strong className="text-[#235D3A]">
                        {cliff.optimalPairKrw.toLocaleString('ko-KR')}원
                      </strong>
                    </span>{' '}
                    <span className="whitespace-nowrap">
                      (연 {cliff.annualSavingsKrw.toLocaleString('ko-KR')}원 차)
                    </span>{' '}
                    <a
                      href={genrankEntityUrl(cliff.brandASlug)}
                      target="_blank"
                      rel="noreferrer"
                      className="whitespace-nowrap font-bold text-[#235D3A] underline underline-offset-2 hover:text-[#184129]"
                    >
                      GenRank ↗
                    </a>
                  </p>
                </div>

                {onApplyPair && (
                  <button
                    type="button"
                    onClick={() => onApplyPair([cliff.brandAId, cliff.brandBId])}
                    className="tap-target w-full shrink-0 cursor-pointer whitespace-nowrap rounded-lg border border-[#191715] bg-[#F7F3EC] px-3 py-1.5 text-xs font-bold text-[#191715] transition-colors hover:bg-[#191715] hover:text-[#F7F3EC] sm:w-auto"
                  >
                    이 세트 적용
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* Right 40%: Rank vs Effective Price Inversions */}
        <div className="rounded-xl border border-[#DCD5C9] bg-white p-4 sm:p-5">
          <div className="border-b border-[#DCD5C9] pb-3">
            <h3 className="text-sm font-extrabold text-[#191715]">
              2. 순위 vs 한국 실체감가 역전
            </h3>
          </div>

          <ul className="mt-3 space-y-3.5 text-xs">
            {rankPriceInversions.map((inv) => {
              const barPct = Math.max(18, Math.round((inv.ratio / maxRatio) * 100));
              return (
                <li key={inv.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 truncate font-bold text-[#191715]">
                      <a
                        href={buildBrandPath(inv.brandAId)}
                        onClick={(e) =>
                          handleNavClick(e, buildBrandPath(inv.brandAId), onNavigate)
                        }
                        className="hover:text-[#A9311D] hover:underline"
                      >
                        {inv.brandAName}
                      </a>
                      {inv.brandBId !== inv.brandAId && (
                        <>
                          {' '}
                          vs{' '}
                          <a
                            href={buildBrandPath(inv.brandBId)}
                            onClick={(e) =>
                              handleNavClick(
                                e,
                                buildBrandPath(inv.brandBId),
                                onNavigate,
                              )
                            }
                            className="hover:text-[#A9311D] hover:underline"
                          >
                            {inv.brandBName}
                          </a>
                        </>
                      )}
                    </span>
                    <span className="shrink-0 font-extrabold text-[#A9311D] tabular-nums">
                      {inv.ratio}배
                    </span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full bg-[#EFECE7]"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full bg-[#C43A24]"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#59534B] tabular-nums">
                    <span>
                      {inv.brandALabel}{' '}
                      {inv.priceAKrw.toLocaleString('ko-KR')}원 vs{' '}
                      {inv.brandBLabel}{' '}
                      {inv.priceBKrw.toLocaleString('ko-KR')}원
                    </span>
                    <a
                      href={genrankEntityUrl(inv.brandASlug)}
                      target="_blank"
                      rel="noreferrer"
                      className="shrink-0 font-bold text-[#235D3A] underline underline-offset-2 hover:underline"
                    >
                      GenRank 원문 ↗
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Bottom Full-Width Band: Citation Blind Spot */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#DCD5C9] bg-white px-5 py-4 text-xs sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 space-y-1 break-keep">
          <h3 className="text-sm font-extrabold text-[#191715]">
            3. 검색하면 놓치는 공식 결합 경로 · 주의 인용 출처
          </h3>
          <p className="text-[#59534B] tabular-nums">
            멤버십 상위 25위 내 통신사 공식 허브{' '}
            <strong className="text-[#191715]">
              {citationBlindSpot.hubInMembershipTop25}건
            </strong>{' '}
            · 비공식 계정공유(
            {citationBlindSpot.unofficialDomains.join(', ') || '없음'}) 인용{' '}
            <strong className="text-[#A9311D]">
              {citationBlindSpot.unofficialCitationCount}건
            </strong>{' '}
            · 비멤버십 문항 공식 경유{' '}
            <strong className="text-[#191715]">
              {citationBlindSpot.nonMembershipOfficialMentions}/
              {citationBlindSpot.nonMembershipTotalResponses}건 (
              {citationBlindSpot.nonMembershipOfficialRatePct}%)
            </strong>
          </p>
        </div>

        <div className="flex min-w-0 max-w-full shrink-0 flex-nowrap items-center gap-3 overflow-x-auto no-scrollbar whitespace-nowrap">
          <a
            href={buildCategoryPath('services-subscription')}
            onClick={(e) =>
              handleNavClick(
                e,
                buildCategoryPath('services-subscription'),
                onNavigate,
              )
            }
            className="shrink-0 whitespace-nowrap font-bold text-[#191715] underline underline-offset-2 hover:text-[#A9311D]"
          >
            멤버십 순위 →
          </a>
          {citationBlindSpot.sampleQuestionSlug && (
            <a
              href={buildQuestionPath(citationBlindSpot.sampleQuestionSlug)}
              onClick={(e) =>
                handleNavClick(
                  e,
                  buildQuestionPath(citationBlindSpot.sampleQuestionSlug!),
                  onNavigate,
                )
              }
              className="shrink-0 whitespace-nowrap font-bold text-[#191715] underline underline-offset-2 hover:text-[#A9311D]"
            >
              표본 문항 →
            </a>
          )}
          <a
            href={
              citationBlindSpot.sampleQuestionSlug
                ? genrankQuestionUrl(citationBlindSpot.sampleQuestionSlug)
                : genrankCategoryUrl('services-subscription')
            }
            target="_blank"
            rel="noreferrer"
            className="shrink-0 whitespace-nowrap font-bold text-[#146B4A] hover:underline"
          >
            GenRank 원문 ↗
          </a>
        </div>
      </div>
    </section>
  );
}
