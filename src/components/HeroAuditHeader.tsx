import type { SnapshotData } from '../engine/types';

interface HeroAuditHeaderProps {
  snapshot: SnapshotData | null;
  fxRate: number;
  sourceLabel: string;
  activeTab: 'receipt' | 'audit';
  onTabChange: (tab: 'receipt' | 'audit') => void;
  rankChangeNotice: string | null;
  onDismissNotice: () => void;
}

export function HeroAuditHeader({
  snapshot,
  fxRate,
  sourceLabel,
  activeTab,
  onTabChange,
  rankChangeNotice,
  onDismissNotice,
}: HeroAuditHeaderProps) {
  const audit = snapshot?.globalAudit;
  const weekStart = snapshot?.weekStart ?? '2026-12-27';
  const methodVer = snapshot?.methodologyVersion ?? '7.3';
  const totalQuestions = snapshot?.totalQuestions;

  const auditTabLabel = totalQuestions
    ? `AI ${totalQuestions}문항 사각지대`
    : 'AI 사각지대 도감';

  return (
    <>
      {/* Sticky Minimal Studio Nav Bar (top-level so it stays pinned past hero) */}
      <div className="sticky top-0 z-30 border-b border-white/10 bg-[#0B0C0F]/92 text-[var(--studio-ink)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="font-display text-base font-bold tracking-tight text-[#F5F2EC] sm:text-lg">
              SUBMETA
            </span>
            <span
              className="hidden h-3.5 w-px bg-white/20 sm:inline-block"
              aria-hidden="true"
            />
            <span className="hidden text-xs font-medium text-[var(--studio-muted)] sm:inline">
              구독메타
            </span>
          </div>

          <nav
            aria-label="주요 화면 전환"
            className="flex h-full items-stretch gap-5 sm:gap-7"
          >
            <button
              type="button"
              onClick={() => onTabChange('receipt')}
              aria-pressed={activeTab === 'receipt'}
              className={`relative flex cursor-pointer items-center text-[13px] font-bold tracking-tight whitespace-nowrap transition-colors sm:text-sm ${
                activeTab === 'receipt'
                  ? 'text-[#F5F2EC]'
                  : 'text-[var(--studio-muted)] hover:text-[#F5F2EC]'
              }`}
            >
              절약 영수증
              {activeTab === 'receipt' && (
                <span
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-[#F26449]"
                  aria-hidden="true"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => onTabChange('audit')}
              aria-pressed={activeTab === 'audit'}
              className={`relative flex cursor-pointer items-center text-[13px] font-bold tracking-tight whitespace-nowrap transition-colors sm:text-sm ${
                activeTab === 'audit'
                  ? 'text-[#F5F2EC]'
                  : 'text-[var(--studio-muted)] hover:text-[#F5F2EC]'
              }`}
            >
              {auditTabLabel}
              {activeTab === 'audit' && (
                <span
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-[#F26449]"
                  aria-hidden="true"
                />
              )}
            </button>
          </nav>

          <div className="hidden shrink-0 items-center gap-3 text-[11px] font-medium text-[var(--studio-muted)] tabular-nums lg:flex">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--save-emerald-bright)]"
                aria-hidden="true"
              />
              출처: GenRank.com · {weekStart} · v{methodVer}
            </span>
            <span className="text-white/25">|</span>
            <span>1$ ≈ {Math.round(fxRate).toLocaleString('ko-KR')}원</span>
          </div>
        </div>
      </div>

      <header className="studio-hero-bg w-full text-[var(--studio-ink)]">
        {/* Compact Architectural Studio Hero + 3-Column Monumental KPI Strip */}
        <div className="mx-auto max-w-[1280px] px-4 pt-4 pb-4 sm:px-6 sm:pt-7 sm:pb-6 lg:px-8">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
            <div className="min-w-0 max-w-2xl">
              <p className="font-mono-label text-[10px] font-bold text-[#F26449] sm:text-[11px]">
                SUBSCRIPTION ROUTE AUDIT · {sourceLabel}
              </p>
              <h1 className="font-display mt-1.5 text-[1.52rem] leading-[1.22] font-bold text-[#F5F2EC] break-keep sm:text-3xl lg:text-[2.35rem]">
                AI가 추천한 구독,
                <br className="sm:hidden" /> 내 입맛대로 쪼개고 묶기
              </h1>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[var(--studio-muted)] break-keep sm:text-sm">
                결제 직전 1분 안에 찾는 공식 절약 경유지 · 출처: GenRank.com ({weekStart} · v{methodVer}) · 1$ ≈{' '}
                <span className="tabular-nums">
                  {Math.round(fxRate).toLocaleString('ko-KR')}원
                </span>
              </p>
            </div>

          {/* 3-Column Hairline Monumental KPI Strip (side-by-side even on 390px mobile!) */}
          <section
            aria-label="AI 추천 사각지대 실측 요약"
            className="grid shrink-0 grid-cols-3 divide-x divide-white/12 border-y border-white/12 py-3 lg:w-[460px] lg:border-y-0 lg:border-l lg:border-white/12 lg:py-0 lg:pl-6"
          >
            <div className="pr-2.5 sm:pr-4">
              <div className="font-display text-2xl leading-none font-bold text-[#F26449] tabular-nums sm:text-3xl">
                {audit?.officialRouteRatePct ?? 0}%
              </div>
              <div className="mt-1.5 text-[11px] font-bold text-[#F5F2EC]">
                공식 결합 언급
              </div>
              <div className="mt-0.5 text-[10px] text-[var(--studio-muted)] tabular-nums">
                인앱 경고 {audit?.inAppWarningRatePct ?? 0}%
              </div>
            </div>

            <div className="px-2.5 sm:px-4">
              <div className="font-display text-2xl leading-none font-bold text-[#F26449] tabular-nums sm:text-3xl">
                {audit?.hubInMembershipTop25 ?? 0}건
              </div>
              <div className="mt-1.5 text-[11px] font-bold text-[#F5F2EC]">
                허브 TOP 25
              </div>
              <a
                href="https://www.genrank.com/ko-kr/c/services-subscription"
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 inline-block text-[10px] font-semibold text-[var(--save-emerald-bright)] underline underline-offset-2"
              >
                {audit?.hubInMembershipTop25 === 0
                  ? '유독·T우주 누락 ↗'
                  : '순위 근거 ↗'}
              </a>
            </div>

            <div className="pl-2.5 sm:pl-4">
              <div className="font-display text-2xl leading-none font-bold text-[#F5F2EC] tabular-nums sm:text-3xl">
                {audit?.unofficialCitationCount ?? 0}건
              </div>
              <div className="mt-1.5 text-[11px] font-bold text-[#F5F2EC]">
                비공식 인용
              </div>
              <div className="mt-0.5 truncate text-[10px] text-[var(--studio-muted)]">
                {audit?.unofficialDomains?.length
                  ? audit.unofficialDomains.join(', ')
                  : '공식 경로 검증'}
              </div>
            </div>
          </section>
        </div>

        {rankChangeNotice && (
          <div
            role="status"
            className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200"
          >
            <span>{rankChangeNotice}</span>
            <button
              type="button"
              onClick={onDismissNotice}
              className="cursor-pointer font-bold underline"
            >
              닫기
            </button>
          </div>
        )}
        </div>
      </header>
    </>
  );
}
