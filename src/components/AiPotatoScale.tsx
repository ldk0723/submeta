import type { MouseEvent } from 'react';
import {
  genrankCategoryUrl,
  genrankEntityUrl,
  type AiModelProfile,
} from '../engine/aiTax';
import type { SnapshotData } from '../engine/types';
import { buildBrandPath } from '../router';

export interface AiPotatoScaleProps {
  profiles: AiModelProfile[];
  globalAudit: SnapshotData['globalAudit'];
  weekStart: string;
  methodologyVersion: string;
  activeModelId: string | null;
  onSelectModelPotato: (profile: AiModelProfile) => void;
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

export function AiPotatoScale({
  profiles,
  globalAudit,
  weekStart,
  methodologyVersion,
  activeModelId,
  onSelectModelPotato,
  onNavigate,
}: AiPotatoScaleProps) {
  const totalResp = globalAudit.totalAuditedResponses;
  // Show consensus + all individual AI model surfaces sorted by annual waste descending
  const sortedProfiles = [...profiles].sort((a, b) => {
    if (a.id === 'consensus') return -1;
    if (b.id === 'consensus') return 1;
    return b.annualAiTaxWithSwapKrw - a.annualAiTaxWithSwapKrw;
  });

  const maxDirectKrw = Math.max(
    1,
    ...sortedProfiles.map((p) => p.directTotalKrw),
  );

  return (
    <section
      id="sec-ai-scale"
      aria-labelledby="ai-scale-heading"
      className="scroll-mt-20 space-y-4 text-[#3A2415]"
    >
      <div>
        <h3 id="ai-scale-heading" className="font-serif-kr text-lg">
          AI 모델별 추천 감자 무게 비교
        </h3>
        <p className="mt-1 text-[15px] text-[#6B4B2E] break-keep">
          1위 추천을 그대로 결제할 때와 공식 결합·대안을 쓸 때의 차이예요.
        </p>
        <p className="mt-2 text-[15px] text-[#6B4B2E] break-keep tabular-nums">
          앱스토어 결제 주의는 답변 {totalResp}개 중 {globalAudit.inAppWarningMentions}개에만
          있었어요. 비공식 계정공유 사이트(
          {globalAudit.unofficialDomains.join(', ') || '없음'})는 {globalAudit.unofficialCitationCount}번
          인용됐어요.
        </p>
        <p className="mt-2 text-[13px] text-[#80603F] tabular-nums">
          측정 주: {weekStart} (GenRank v{methodologyVersion})
        </p>
        <div className="flex flex-wrap items-center gap-x-4 text-[13px] font-bold">
          <a
            href="/questions"
            onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
            className="tap-target inline-flex items-center underline underline-offset-2 hover:text-[#80603F]"
          >
            질문별 결과 전체
          </a>
          <a
            href={genrankCategoryUrl('services-subscription')}
            target="_blank"
            rel="noreferrer"
            className="tap-target inline-flex items-center underline underline-offset-2 hover:text-[#80603F]"
          >
            GenRank 멤버십 원문 ↗
          </a>
        </div>
      </div>

      {sortedProfiles.length === 0 ? (
        <div className="rounded-xl border border-[#E6D6B8] bg-[#FCF5E3] p-4 text-[13px] font-semibold text-[#6B4B2E]">
          표시할 AI 모델 비교 데이터가 없습니다. 측정 주 데이터를 다시 불러와 주세요.
        </div>
      ) : (
        <ul className="divide-y divide-[#E6D6B8]">
          {sortedProfiles.map((profile) => {
            const isSelected = activeModelId === profile.id;
            const optimalPct = Math.max(
              14,
              Math.round((profile.afterSwapTotalKrw / maxDirectKrw) * 100),
            );
            const peelPct = Math.max(
              0,
              Math.round(
                ((profile.directTotalKrw - profile.afterSwapTotalKrw) /
                  maxDirectKrw) *
                  100,
              ),
            );

            return (
              <li
                key={profile.id}
                className={`flex flex-col gap-2.5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 ${
                  isSelected ? 'rounded-xl bg-[#F1E2C3]/70 px-3 -mx-3' : ''
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  {/* Mini potato SVG visually weighted by peel waste */}
                  <svg
                    viewBox="0 0 48 40"
                    className="mt-0.5 h-10 w-12 shrink-0"
                    aria-hidden="true"
                  >
                    <ellipse cx="24" cy="34" rx="15" ry="3.5" fill="#E6D6B8" opacity="0.65" />
                    <path
                      d={
                        profile.annualAiTaxWithSwapKrw >= 280000
                          ? 'M7 22c-2-9 5-16 17-17 12-1 19 6 18 15-1 9-8 14-18 14-10 0-15-4-17-12Z'
                          : 'M10 22c-2-7 4-13 14-14 10-1 16 5 15 12-1 8-7 12-15 12-8 0-12-3-14-10Z'
                      }
                      fill="#F5C748"
                      stroke="#9C6B14"
                      strokeWidth="1.6"
                    />
                    <path
                      d={
                        profile.annualAiTaxWithSwapKrw >= 280000
                          ? 'M7 22c-2-9 5-16 17-17 4 0 8 1 11 3-6 5-11 11-13 20-1 2-1 4 0 6-7-1-13-4-15-12Z'
                          : 'M10 22c-2-7 4-13 14-14 2 0 4 0 6 1-5 5-8 11-9 20-5-1-9-3-11-7Z'
                      }
                      fill={profile.annualAiTaxWithSwapKrw >= 280000 ? '#6E3C1B' : '#80603F'}
                    />
                  </svg>
                  <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-[#3A2415]">
                      {profile.label}
                    </span>
                    <span className="rounded bg-[#F1E2C3] px-1.5 py-0.5 text-[13px] font-bold text-[#6B4B2E] tabular-nums">
                      연 {profile.annualAiTaxWithSwapKrw.toLocaleString('ko-KR')}원 껍질
                    </span>
                    {profile.iosTotalKrw > profile.directTotalKrw && (
                      <span className="text-[13px] font-semibold text-[#A9311D] tabular-nums">
                        iOS {profile.iosTotalKrw.toLocaleString('ko-KR')}원
                      </span>
                    )}
                  </div>

                  {/* Stacked weight bar: peeled 알감자 vs peel waste */}
                  <div
                    className="flex h-2.5 w-full max-w-md overflow-hidden rounded-full bg-[#F1E2C3]"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full bg-[#3A2415]"
                      style={{ width: `${optimalPct}%` }}
                    />
                    <div
                      className="h-full bg-[#C9F24B]"
                      style={{ width: `${peelPct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[#6B4B2E] tabular-nums">
                    <span className="font-semibold text-[#3A2415]">
                      {profile.directTotalKrw.toLocaleString('ko-KR')}원 →{' '}
                      <strong className="text-[#3A2415]">
                        {profile.afterSwapTotalKrw.toLocaleString('ko-KR')}원
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    {profile.picks.map((pick) => (
                      <span key={`${profile.id}-${pick.brandId}`} className="inline-flex items-center gap-0.5 whitespace-nowrap">
                        <a
                          href={buildBrandPath(pick.brandId)}
                          onClick={(e) =>
                            handleNavClick(e, buildBrandPath(pick.brandId), onNavigate)
                          }
                          className="font-semibold text-[#3A2415] hover:text-[#80603F] hover:underline"
                        >
                          {pick.brandName}
                        </a>
                        <a
                          href={genrankEntityUrl(pick.genrankSlug)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[13px] font-bold text-[#3A2415] hover:underline"
                        >
                          GenRank ↗
                        </a>
                      </span>
                    ))}
                  </div>
                </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectModelPotato(profile)}
                  className={`tap-target peel-press shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-2 text-[13px] font-bold ${
                    isSelected
                      ? 'border-[#3A2415] bg-[#3A2415] text-[#FFFDF7]'
                      : 'border-[#80603F] bg-[#FFFDF7] text-[#3A2415] hover:bg-[#F1E2C3]'
                  }`}
                >
                  {isSelected ? '도마에 올라감' : '도마에 올려 깎기'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
