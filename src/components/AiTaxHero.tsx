import { type KeyboardEvent, type MouseEvent } from 'react';
import {
  genrankCategoryUrl,
  genrankEntityUrl,
  type AiModelProfile,
} from '../engine/aiTax';
import { CATEGORY_META } from '../engine/catalog';
import { buildBrandPath } from '../router';

export interface AiTaxHeroProps {
  profiles: AiModelProfile[];
  activeProfileId: string;
  onSelectProfile: (profileId: string) => void;
  onApplyProfile: (profile: AiModelProfile) => void;
  weekStart: string;
  methodologyVersion: string;
  catalogCheckedAt: string;
  fxRate: number;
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

export function AiTaxHero({
  profiles,
  activeProfileId,
  onSelectProfile,
  onApplyProfile,
  weekStart,
  methodologyVersion,
  catalogCheckedAt,
  fxRate,
  onNavigate,
}: AiTaxHeroProps) {
  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) ?? profiles[0];

  if (!activeProfile) {
    return null;
  }

  const activeIndex = Math.max(
    0,
    profiles.findIndex((p) => p.id === activeProfile.id),
  );
  const iosExtraKrw = Math.max(
    0,
    activeProfile.iosTotalKrw - activeProfile.directTotalKrw,
  );

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (profiles.length <= 1) return;
    let nextIndex = index;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % profiles.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + profiles.length) % profiles.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = profiles.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    const target = profiles[nextIndex];
    if (!target) return;
    onSelectProfile(target.id);
    const parent = event.currentTarget.parentElement;
    const buttons = parent?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    buttons?.[nextIndex]?.focus();
  };

  return (
    <section
      aria-labelledby="ai-tax-hero-heading"
      className="rounded-2xl border border-[#DCD5C9] bg-[#F7F3EC] p-5 text-[#191715] sm:p-7 lg:p-9"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="font-semibold text-[#A9311D]">
          월말 카드 명세서 보고 AI에게 구독료 줄이는 법을 물어본 직후 · 결제 바꾸기 전 3분 검증
        </p>
        <p className="font-semibold text-[#59534B] tabular-nums">
          측정 주: {weekStart} (GenRank v{methodologyVersion})
        </p>
      </div>

      <h1
        id="ai-tax-hero-heading"
        className="font-serif-kr mt-2.5 text-[28px] font-bold leading-[1.2] tracking-tight text-[#191715] break-keep sm:text-[36px] lg:text-[42px]"
      >
        AI 추천 구독 그대로 결제하면 매달 ‘AI 추천세’를 더 냅니다
      </h1>

      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#59534B] break-keep sm:text-[15px]">
        AI가 추천한 구독을 그대로 결제할 때 매달 더 내는 &apos;AI 추천세&apos;를
        GenRank 주간 데이터로 실측하고, 10초 만에 한국 공식 최저 결합 경로와
        해지·가입 일정을 뽑아주는 도구입니다.{' '}
        <strong className="font-bold text-[#191715]">
          {activeProfile.label}
        </strong>{' '}
        기준 추천 {activeProfile.picks.length}종의 직구독 정가와 공식 결합·동급
        대안 경로 청구 차액을 즉시 비교합니다.
      </p>

      {/* Keyboard-accessible model switcher */}
      <div
        role="tablist"
        aria-label="AI 모델별 1위 조합 선택"
        className="mt-5 flex flex-wrap gap-2 border-y border-[#DCD5C9] py-3"
      >
        {profiles.map((profile, idx) => {
          const selected = profile.id === activeProfile.id;
          return (
            <button
              key={profile.id}
              type="button"
              role="tab"
              id={`hero-model-tab-${idx}`}
              aria-selected={selected}
              aria-controls="hero-model-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => onSelectProfile(profile.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
              className={`tap-target cursor-pointer rounded-full border px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-colors sm:text-[13px] ${
                selected
                  ? 'border-[#191715] bg-[#191715] text-[#F7F3EC]'
                  : 'border-[#DCD5C9] bg-[#EFECE7] text-[#191715] hover:border-[#191715]'
              }`}
            >
              {profile.label}
            </button>
          );
        })}
      </div>

      <div
        id="hero-model-panel"
        role="tabpanel"
        aria-labelledby={`hero-model-tab-${activeIndex}`}
        className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_0.95fr] lg:items-start"
      >
        {/* Left: Price Comparison Ledger + CTA */}
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#DCD5C9] bg-white p-4">
              <p className="text-[11px] font-bold text-[#59534B]">
                직구독 정가 (추천 그대로)
              </p>
              <p className="font-display mt-1.5 text-2xl font-bold text-[#191715] tabular-nums">
                월 {activeProfile.directTotalKrw.toLocaleString('ko-KR')}원
              </p>
              {iosExtraKrw > 0 ? (
                <p className="mt-1 text-[11px] font-semibold text-[#9A5200] tabular-nums">
                  앱스토어 결제 시 월{' '}
                  {activeProfile.iosTotalKrw.toLocaleString('ko-KR')}원 (+
                  {iosExtraKrw.toLocaleString('ko-KR')}원)
                </p>
              ) : (
                <p className="mt-1 text-[11px] text-[#59534B]">
                  웹 공식 정가 합계 기준
                </p>
              )}
            </div>

            <div className="rounded-xl border border-[#A5D1BE] bg-[#E6F3ED] p-4">
              <p className="text-[11px] font-bold text-[#0E4D35]">
                공식 결합 경로 적용
              </p>
              <p className="font-display mt-1.5 text-2xl font-bold text-[#146B4A] tabular-nums">
                월{' '}
                {activeProfile.optimalResult.optimalTotalKrw.toLocaleString(
                  'ko-KR',
                )}
                원
              </p>
              <p className="mt-1 text-[11px] font-bold text-[#0E4D35] tabular-nums">
                정가 대비 -
                {activeProfile.monthlyAiTaxKrw.toLocaleString('ko-KR')}원/월
              </p>
            </div>

            <div className="rounded-xl border border-[#191715] bg-[#191715] p-4 text-[#F7F3EC]">
              <p className="text-[11px] font-bold text-[#B5AEA3]">
                동급 대안 1건 교체 시
              </p>
              <p className="font-display mt-1.5 text-2xl font-bold text-[#F7F3EC] tabular-nums">
                월 {activeProfile.afterSwapTotalKrw.toLocaleString('ko-KR')}원
              </p>
              <p className="mt-1 text-[11px] font-semibold text-[#34D399] break-keep">
                {activeProfile.topSwap
                  ? `${activeProfile.topSwap.fromBrandName} → ${activeProfile.topSwap.toBrandName}`
                  : '추가 교체 없이 최저가'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DCD5C9] bg-[#EFECE7] p-4">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#59534B]">
                {activeProfile.label} 기준 매달 아끼는 차액
              </p>
              <p className="mt-0.5 text-sm font-semibold text-[#191715] tabular-nums">
                공식 경로만으로 월{' '}
                <strong>
                  {activeProfile.monthlyAiTaxKrw.toLocaleString('ko-KR')}원
                </strong>
                , 대안 교체 포함 연{' '}
                <strong className="text-[#A9311D]">
                  {activeProfile.annualAiTaxWithSwapKrw.toLocaleString('ko-KR')}
                  원
                </strong>
              </p>
            </div>

            <div className="stamp-badge shrink-0 rounded-md px-3.5 py-2 text-center tabular-nums">
              <div className="text-[10px] font-extrabold tracking-wide">
                월 차액
              </div>
              <div className="font-display text-lg font-bold">
                -{activeProfile.monthlyAiTaxWithSwapKrw.toLocaleString('ko-KR')}
                원
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onApplyProfile(activeProfile)}
              className="tap-target cursor-pointer rounded-xl bg-[#C43A24] px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-[#A9311D]"
            >
              이 조합으로 계산하기 ↓
            </button>
            <a
              href="/categories"
              onClick={(e) => handleNavClick(e, '/categories', onNavigate)}
              className="tap-target inline-flex items-center rounded-xl border border-[#191715] bg-white px-5 py-3 text-sm font-bold text-[#191715] transition-colors hover:bg-[#EFECE7]"
            >
              분야별 AI 순위 보기 →
            </a>
          </div>
        </div>

        {/* Right: Active Profile Picks Breakdown */}
        <div className="rounded-xl border border-[#DCD5C9] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2 border-b border-[#DCD5C9] pb-2.5">
            <h2 className="text-xs font-extrabold text-[#191715]">
              {activeProfile.label} 추천 목록 ({activeProfile.picks.length}종)
            </h2>
            <span className="text-[11px] font-semibold text-[#59534B]">
              정가 · 출처
            </span>
          </div>

          <ul className="divide-y divide-[#DCD5C9]">
            {activeProfile.picks.map((pick) => {
              const catMeta = CATEGORY_META[pick.uiCategory];
              const brandHref = buildBrandPath(pick.brandId);
              const pct =
                pick.mentions !== null && pick.trials !== null && pick.trials > 0
                  ? Math.round((pick.mentions / pick.trials) * 100)
                  : null;
              return (
                <li
                  key={`${pick.uiCategory}-${pick.brandId}`}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded border border-[#DCD5C9] bg-[#F7F3EC] px-1.5 py-0.5 text-[10px] font-bold text-[#59534B]">
                        {catMeta.label}
                      </span>
                      <a
                        href={brandHref}
                        onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                        className="text-sm font-extrabold text-[#191715] hover:text-[#C43A24] hover:underline hover:underline-offset-4"
                      >
                        {pick.brandName}
                      </a>
                      {pick.rank !== null && (
                        <span className="font-semibold text-[#59534B] tabular-nums">
                          #{pick.rank}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#59534B] tabular-nums">
                      {pct !== null && (
                        <span>
                          언급률 {pct}% ({pick.mentions}/{pick.trials})
                        </span>
                      )}
                      <a
                        href={genrankEntityUrl(pick.genrankSlug)}
                        target="_blank"
                        rel="noreferrer"
                        className="font-bold text-[#146B4A] hover:underline hover:underline-offset-2"
                      >
                        GenRank ↗
                      </a>
                    </div>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <div className="text-sm font-bold text-[#191715]">
                      {pick.directPriceKrw.toLocaleString('ko-KR')}원
                    </div>
                    {pick.iosPriceKrw > pick.directPriceKrw && (
                      <div className="text-[10.5px] font-semibold text-[#9A5200]">
                        앱 {pick.iosPriceKrw.toLocaleString('ko-KR')}원
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <hr className="receipt-divider mt-6" />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#59534B] tabular-nums">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>요금 확인일: {catalogCheckedAt}</span>
          <span>·</span>
          <span>환율 기준: 1$≈{Math.round(fxRate).toLocaleString('ko-KR')}원</span>
        </div>
        <a
          href={genrankCategoryUrl('software-ai-assistants')}
          target="_blank"
          rel="noreferrer"
          className="font-bold text-[#146B4A] hover:underline hover:underline-offset-2"
        >
          GenRank 원본 순위 보기 ↗
        </a>
      </div>
    </section>
  );
}
