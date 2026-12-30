import type { MouseEvent } from 'react';
import {
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
  type GenRankDiscoverySet,
} from '../engine/aiTax';
import { buildBrandPath, buildCategoryPath, buildQuestionPath } from '../router';

export interface GenRankDiscoveriesProps {
  discoveries: GenRankDiscoverySet;
  weekStart: string;
  methodologyVersion: string;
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

export function GenRankDiscoveries({
  discoveries,
  weekStart,
  methodologyVersion,
  onNavigate,
}: GenRankDiscoveriesProps) {
  const { nonMembershipAudit, globalAudit, modelDisagreements } = discoveries;
  const topGaps = modelDisagreements.slice(0, 3);
  const sampleQuestionSlug = nonMembershipAudit.sampleQuestionSlugs[0] ?? null;

  return (
    <section
      aria-labelledby="discoveries-heading"
      className="space-y-4 rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-5 text-[#191715] sm:p-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DCD5C9] pb-4">
        <div>
          <p className="font-mono-label text-[10px] font-bold text-[#C43A24]">
            GENRANK AUDIT LOG
          </p>
          <h2
            id="discoveries-heading"
            className="font-serif-kr mt-1 text-xl font-bold tracking-tight text-[#191715] sm:text-2xl"
          >
            AI 추천 답변에서 빠진 공식 결제 경로
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums">
          <span className="font-semibold text-[#59534B]">
            측정 주: {weekStart} (GenRank v{methodologyVersion})
          </span>
          <a
            href="/questions"
            onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
            className="font-bold text-[#191715] underline underline-offset-4 hover:text-[#C43A24]"
          >
            질문별 감사 보기 →
          </a>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Card 1: Non-membership official route gap */}
        <article className="flex flex-col justify-between rounded-xl border border-[#DCD5C9] bg-white p-5">
          <div>
            <p className="text-[11px] font-bold text-[#C43A24]">
              공식 결합 경로 언급률 (비멤버십 문항)
            </p>
            <div className="mt-2 flex items-baseline gap-2 tabular-nums">
              <span className="font-display text-3xl font-bold text-[#191715]">
                {nonMembershipAudit.officialRatePct}%
              </span>
              <span className="text-xs font-semibold text-[#59534B]">
                ({nonMembershipAudit.officialMentions}/
                {nonMembershipAudit.totalResponses}건)
              </span>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-[#59534B] break-keep">
              멤버십을 직접 묻지 않은 일반 추천 응답{' '}
              <strong className="font-bold text-[#191715] tabular-nums">
                {nonMembershipAudit.totalResponses}
              </strong>
              건 가운데 공식 결합·우회 경로를 안내한 답변은{' '}
              <strong className="font-bold text-[#191715] tabular-nums">
                {nonMembershipAudit.officialMentions}건
              </strong>
              에 그쳤습니다.
            </p>
            <p className="mt-2 text-[11.5px] font-semibold text-[#9A5200] tabular-nums">
              앱스토어 결제 주의 언급: {nonMembershipAudit.inAppWarningMentions}건
            </p>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#DCD5C9] pt-3 text-xs">
            {sampleQuestionSlug ? (
              <>
                <a
                  href={buildQuestionPath(sampleQuestionSlug)}
                  onClick={(e) =>
                    handleNavClick(
                      e,
                      buildQuestionPath(sampleQuestionSlug),
                      onNavigate,
                    )
                  }
                  className="font-bold text-[#191715] hover:text-[#C43A24] hover:underline hover:underline-offset-2"
                >
                  표본 문항 분석 →
                </a>
                <a
                  href={genrankQuestionUrl(sampleQuestionSlug)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-[#146B4A] hover:underline hover:underline-offset-2"
                >
                  GenRank 원문 ↗
                </a>
              </>
            ) : (
              <a
                href={genrankCategoryUrl('software-ai-assistants')}
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#146B4A] hover:underline hover:underline-offset-2"
              >
                GenRank 원문 ↗
              </a>
            )}
          </div>
        </article>

        {/* Card 2: Membership hub gap & unofficial citations */}
        <article className="flex flex-col justify-between rounded-xl border border-[#DCD5C9] bg-white p-5">
          <div>
            <p className="text-[11px] font-bold text-[#9A5200]">
              통신사·포털 결합 허브 상위 25위 진입
            </p>
            <div className="mt-2 flex items-baseline gap-2 tabular-nums">
              <span className="font-display text-3xl font-bold text-[#191715]">
                {globalAudit.hubInMembershipTop25}건
              </span>
              <span className="text-xs font-semibold text-[#59534B]">
                비공식 인용 {globalAudit.unofficialCitationCount}건
              </span>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-[#59534B] break-keep">
              멤버십 상위 25개 순위 안에 통신사 결합 허브는{' '}
              <strong className="font-bold text-[#191715] tabular-nums">
                {globalAudit.hubInMembershipTop25}건
              </strong>
              이었으며, 반대로 비공식 계정공유 중개 서비스가{' '}
              <strong className="font-bold text-[#C43A24] tabular-nums">
                {globalAudit.unofficialCitationCount}건
              </strong>{' '}
              인용되었습니다.
            </p>
            {globalAudit.unofficialDomains.length > 0 && (
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {globalAudit.unofficialDomains.map((domain) => (
                  <span
                    key={domain}
                    className="rounded border border-[#E5B0A8] bg-[#FAEAE7] px-2 py-0.5 text-[11px] font-bold text-[#8C2818]"
                  >
                    {domain}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#DCD5C9] pt-3 text-xs">
            <a
              href={buildCategoryPath('services-subscription')}
              onClick={(e) =>
                handleNavClick(
                  e,
                  buildCategoryPath('services-subscription'),
                  onNavigate,
                )
              }
              className="font-bold text-[#191715] hover:text-[#C43A24] hover:underline hover:underline-offset-2"
            >
              멤버십 분야 보기 →
            </a>
            <a
              href={genrankCategoryUrl('services-subscription')}
              target="_blank"
              rel="noreferrer"
              className="font-bold text-[#146B4A] hover:underline hover:underline-offset-2"
            >
              GenRank 순위 ↗
            </a>
          </div>
        </article>

        {/* Card 3: Top 3 model disagreements */}
        <article className="flex flex-col justify-between rounded-xl border border-[#DCD5C9] bg-white p-5">
          <div>
            <p className="text-[11px] font-bold text-[#146B4A]">
              모델 간 추천 격차 상위 3종
            </p>
            <ul className="mt-3 space-y-3.5">
              {topGaps.map((item) => {
                const brandHref = buildBrandPath(item.brandId);
                const leftPct = Math.max(0, Math.min(100, item.minPct));
                const widthPct = Math.max(4, Math.min(100 - leftPct, item.spreadPctPoint));
                return (
                  <li key={item.brandId} className="space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <a
                          href={brandHref}
                          onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                          className="truncate font-extrabold text-[#191715] hover:text-[#C43A24] hover:underline hover:underline-offset-2"
                        >
                          {item.brandName}
                        </a>
                        <a
                          href={genrankEntityUrl(item.genrankSlug)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${item.brandName} GenRank 원문`}
                          className="shrink-0 font-bold text-[#146B4A] hover:underline"
                        >
                          ↗
                        </a>
                      </div>
                      <span className="shrink-0 rounded border border-[#E5B0A8] bg-[#FAEAE7] px-1.5 py-0.5 text-[11px] font-extrabold text-[#C43A24] tabular-nums">
                        {item.spreadPctPoint}%p
                      </span>
                    </div>

                    <div
                      className="relative h-2 w-full overflow-hidden rounded-full bg-[#EFECE7]"
                      aria-hidden="true"
                    >
                      <div
                        className="absolute top-0 bottom-0 rounded-full bg-[#C43A24]"
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#59534B] tabular-nums">
                      <span className="truncate">
                        {item.minModelLabel} {item.minPct}% ({item.minMentions}/
                        {item.minTrials})
                      </span>
                      <span className="shrink-0 font-semibold text-[#191715]">
                        {item.maxModelLabel} {item.maxPct}% ({item.maxMentions}/
                        {item.maxTrials})
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#DCD5C9] pt-3 text-xs">
            <a
              href="/categories"
              onClick={(e) => handleNavClick(e, '/categories', onNavigate)}
              className="font-bold text-[#191715] hover:text-[#C43A24] hover:underline hover:underline-offset-2"
            >
              전체 격차 비교 →
            </a>
            {topGaps[0] && (
              <a
                href={genrankCategoryUrl(topGaps[0].genrankCategoryKey)}
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#146B4A] hover:underline hover:underline-offset-2"
              >
                GenRank 분야 ↗
              </a>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}
