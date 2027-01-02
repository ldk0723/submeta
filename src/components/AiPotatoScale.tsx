import type { MouseEvent } from 'react';
import {
  genrankCategoryUrl,
  genrankEntityUrl,
  genrankQuestionUrl,
  type AiModelProfile,
} from '../engine/aiTax';
import type { SnapshotData } from '../engine/types';
import { buildBrandPath } from '../router';

export interface AiPotatoScaleProps {
  profiles: AiModelProfile[];
  globalAudit: SnapshotData['globalAudit'];
  sampleQuestionSlug: string | null;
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
  sampleQuestionSlug,
  weekStart,
  methodologyVersion,
  activeModelId,
  onSelectModelPotato,
  onNavigate,
}: AiPotatoScaleProps) {
  const totalResp = globalAudit.totalAuditedResponses;
  const missedOfficialCount = Math.max(
    0,
    totalResp - globalAudit.officialRouteMentions,
  );
  const missedOfficialPct = Math.max(0, 100 - globalAudit.officialRouteRatePct);
  const missedInAppCount = Math.max(
    0,
    totalResp - globalAudit.inAppWarningMentions,
  );
  const missedInAppPct = Math.max(0, 100 - globalAudit.inAppWarningRatePct);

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
      className="scroll-mt-20 space-y-4 rounded-2xl border border-[#D8CCB6] bg-[#FFFDF7] p-4 text-[#1F1A16] sm:p-6"
    >
      {/* Top News-Worthy GenRank Audit Headline */}
      <div className="rounded-xl border border-[#E2C2B9] bg-[#FCECE8] p-4 text-[#4A2016]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
          <span className="font-mono-label text-[#B83B22]">
            GENRANK AUDIT · 6-MODEL SCALE
          </span>
          <span className="tabular-nums text-[#5E5348]">
            측정 주: {weekStart} (GenRank v{methodologyVersion})
          </span>
        </div>

        <h2
          id="ai-scale-heading"
          className="font-serif-kr mt-1.5 text-lg font-bold leading-snug text-[#1F1A16] break-keep sm:text-xl"
        >
          한국 AI 6모델 응답 {totalResp}건 중 {missedOfficialPct}%({missedOfficialCount}건)가
          공식 결합을 누락했고, {missedInAppPct}%({missedInAppCount}건)가 인앱 통행세를
          경고하지 않았습니다
        </h2>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <p className="font-semibold text-[#5E5348] tabular-nums break-keep">
            멤버십 상위 25위 내 통신사 공식 허브{' '}
            <strong className="text-[#1F1A16]">
              {globalAudit.hubInMembershipTop25}건
            </strong>{' '}
            · 비공식 계정공유(
            {globalAudit.unofficialDomains.join(', ') || '없음'}) 인용{' '}
            <strong className="text-[#B83B22]">
              {globalAudit.unofficialCitationCount}건
            </strong>
          </p>
          <div className="flex flex-wrap items-center gap-3 whitespace-nowrap font-bold">
            <a
              href="/questions"
              onClick={(e) => handleNavClick(e, '/questions', onNavigate)}
              className="text-[#1F1A16] underline underline-offset-2 hover:text-[#7A4B2A]"
            >
              질문 감사 전체 →
            </a>
            {sampleQuestionSlug && (
              <a
                href={genrankQuestionUrl(sampleQuestionSlug)}
                target="_blank"
                rel="noreferrer"
                className="text-[#235D3A] underline underline-offset-2 hover:text-[#184129]"
              >
                GenRank 표본 질문 ↗
              </a>
            )}
            <a
              href={genrankCategoryUrl('services-subscription')}
              target="_blank"
              rel="noreferrer"
              className="text-[#235D3A] underline underline-offset-2 hover:text-[#184129]"
            >
              GenRank 멤버십 원문 ↗
            </a>
          </div>
        </div>
      </div>

      {/* Model-by-Model Potato Weight Comparison */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-base font-extrabold text-[#1F1A16]">
            AI 모델별 추천 감자 무게 비교
          </h3>
          <p className="text-xs text-[#5E5348]">
            각 모델의 GenRank 1위 추천을 그대로 결제했을 때(통감자) vs 공식 결합·대안 적용 후(알감자)
          </p>
        </div>
      </div>

      {sortedProfiles.length === 0 ? (
        <div className="rounded-xl border border-[#D8CCB6] bg-[#F6F1E3] p-4 text-xs font-semibold text-[#5E5348]">
          표시할 AI 모델 비교 데이터가 없습니다. 측정 주 데이터를 다시 불러와 주세요.
        </div>
      ) : (
        <ul className="divide-y divide-[#E5DAC6]">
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
                  isSelected ? 'rounded-xl bg-[#F3E5D5]/70 px-3 -mx-3' : ''
                }`}
              >
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  {/* Mini potato SVG visually weighted by peel waste */}
                  <svg
                    viewBox="0 0 48 40"
                    className="mt-0.5 h-10 w-12 shrink-0"
                    aria-hidden="true"
                  >
                    <ellipse cx="24" cy="34" rx="15" ry="3.5" fill="#D8CCB6" opacity="0.65" />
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
                      fill={profile.annualAiTaxWithSwapKrw >= 280000 ? '#6E3C1B' : '#9A633A'}
                    />
                  </svg>
                  <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold text-[#1F1A16]">
                      {profile.label}
                    </span>
                    <span className="rounded bg-[#F3E5D5] px-1.5 py-0.5 text-[11px] font-bold text-[#7A4B2A] tabular-nums">
                      연 {profile.annualAiTaxWithSwapKrw.toLocaleString('ko-KR')}원 껍질
                    </span>
                    {profile.iosTotalKrw > profile.directTotalKrw && (
                      <span className="text-[11px] font-semibold text-[#B83B22] tabular-nums">
                        iOS {profile.iosTotalKrw.toLocaleString('ko-KR')}원
                      </span>
                    )}
                  </div>

                  {/* Stacked weight bar: peeled 알감자 vs peel waste */}
                  <div
                    className="flex h-2.5 w-full max-w-md overflow-hidden rounded-full bg-[#EFE7D3]"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full bg-[#235D3A]"
                      style={{ width: `${optimalPct}%` }}
                    />
                    <div
                      className="h-full bg-[#7A4B2A]"
                      style={{ width: `${peelPct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-[#5E5348] tabular-nums">
                    <span className="font-semibold text-[#1F1A16]">
                      {profile.directTotalKrw.toLocaleString('ko-KR')}원 →{' '}
                      <strong className="text-[#235D3A]">
                        {profile.afterSwapTotalKrw.toLocaleString('ko-KR')}원
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    {profile.picks.map((pick, idx) => (
                      <span key={`${profile.id}-${pick.brandId}`} className="inline-flex items-center gap-0.5 whitespace-nowrap">
                        {idx > 0 ? ', ' : ''}
                        <a
                          href={buildBrandPath(pick.brandId)}
                          onClick={(e) =>
                            handleNavClick(e, buildBrandPath(pick.brandId), onNavigate)
                          }
                          className="font-semibold text-[#1F1A16] hover:text-[#7A4B2A] hover:underline"
                        >
                          {pick.brandName}
                        </a>
                        <a
                          href={genrankEntityUrl(pick.genrankSlug)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10.5px] font-bold text-[#235D3A] hover:underline"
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
                  className={`tap-target peel-press shrink-0 cursor-pointer whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-bold ${
                    isSelected
                      ? 'border-[#235D3A] bg-[#235D3A] text-[#FFFDF7]'
                      : 'border-[#7A4B2A] bg-[#FFFDF7] text-[#4A2C17] hover:bg-[#F3E5D5]'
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
