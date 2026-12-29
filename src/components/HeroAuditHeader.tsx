import { useEffect, useRef, useState } from 'react';
import { PRESETS } from '../engine/catalog';
import { useSlidingIndicator } from '../hooks/useMotion';
import type { PresetDef, SnapshotData } from '../engine/types';

interface HeroAuditHeaderProps {
  snapshot: SnapshotData | null;
  fxRate: number;
  sourceLabel: string;
  activeTab: 'receipt' | 'audit';
  onTabChange: (tab: 'receipt' | 'audit') => void;
  rankChangeNotice: string | null;
  onDismissNotice: () => void;
  activePresetId?: string | null;
  onApplyPreset?: (preset: PresetDef) => void;
  onReset?: () => void;
}

function MuseumArrow({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 14"
      fill="none"
      aria-hidden="true"
      className={`h-3.5 w-6 shrink-0 ${className}`}
    >
      <path
        d="M1 7h21M16.5 1.5 22 7l-5.5 5.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HeroAuditHeader({
  snapshot,
  fxRate,
  sourceLabel,
  activeTab,
  onTabChange,
  rankChangeNotice,
  onDismissNotice,
  activePresetId,
  onApplyPreset,
  onReset,
}: HeroAuditHeaderProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const indicator = useSlidingIndicator(navRef, activeTab);

  const audit = snapshot?.globalAudit;
  const weekStart = snapshot?.weekStart ?? '2026-12-27';
  const methodVer = snapshot?.methodologyVersion ?? '7.3';
  const totalQuestions = snapshot?.totalQuestions;

  const auditTabLabel = totalQuestions
    ? `AI ${totalQuestions}문항 사각지대`
    : 'AI 사각지대 도감';

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const handleDrawerTab = (tab: 'receipt' | 'audit') => {
    onTabChange(tab);
    setDrawerOpen(false);
  };

  const handleDrawerPreset = (preset: PresetDef) => {
    if (onApplyPreset) {
      onApplyPreset(preset);
    } else {
      onTabChange('receipt');
    }
    setDrawerOpen(false);
  };

  return (
    <>
      {/* Top-Level Sticky Museum Nav Bar (light frosted hanji + 2-stage morph menu) */}
      <div
        className={`sticky top-0 border-b border-[#1E1E1E]/10 bg-[#EFECE7]/88 text-[#1E1E1E] backdrop-blur-md transition-[z-index] ${
          drawerOpen ? 'z-[70]' : 'z-30'
        }`}
      >
        <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-2 px-4 sm:h-16 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-col leading-none">
            <span className="font-serif-kr text-[17px] font-bold tracking-tight text-[#1E1E1E] sm:text-[19px]">
              구독메타
            </span>
            <span className="font-en-sub mt-0.5 text-[8px] font-semibold text-[#6E6E6E] sm:text-[9px]">
              SUBMETA · AUDIT
            </span>
          </div>

          <nav
            ref={navRef}
            aria-label="주요 화면 전환"
            className="relative flex h-full items-stretch gap-4 sm:gap-7"
          >
            <button
              type="button"
              data-tab-key="receipt"
              onClick={() => onTabChange('receipt')}
              aria-pressed={activeTab === 'receipt'}
              className={`relative flex cursor-pointer items-center text-[12.5px] font-bold tracking-tight whitespace-nowrap transition-colors sm:text-sm ${
                activeTab === 'receipt'
                  ? 'text-[#1E1E1E]'
                  : 'text-[#6E6E6E] hover:text-[#1E1E1E]'
              }`}
            >
              절약 영수증
            </button>
            <button
              type="button"
              data-tab-key="audit"
              onClick={() => onTabChange('audit')}
              aria-pressed={activeTab === 'audit'}
              className={`relative flex cursor-pointer items-center text-[12.5px] font-bold tracking-tight whitespace-nowrap transition-colors sm:text-sm ${
                activeTab === 'audit'
                  ? 'text-[#1E1E1E]'
                  : 'text-[#6E6E6E] hover:text-[#1E1E1E]'
              }`}
            >
              {auditTabLabel}
            </button>

            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 h-[2px] bg-[#C43A24] transition-[transform,width,opacity] duration-300"
              style={{
                width: indicator.ready ? `${indicator.width}px` : '0px',
                transform: `translateX(${indicator.left}px)`,
                opacity: indicator.ready ? 1 : 0,
                transitionTimingFunction: 'var(--ease-gogung)',
              }}
            />
          </nav>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden items-center gap-2.5 text-[11px] font-medium text-[#59534B] tabular-nums lg:flex">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--save-emerald)]"
                  aria-hidden="true"
                />
                GenRank · {weekStart} · v{methodVer}
              </span>
              <span className="text-[#1E1E1E]/25">|</span>
              <span>1$ ≈ {Math.round(fxRate).toLocaleString('ko-KR')}원</span>
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label={drawerOpen ? '전체 메뉴 닫기' : '전체 메뉴 열기'}
              aria-expanded={drawerOpen}
              aria-controls="sitemap-drawer"
              className={`nav-morph-btn ${drawerOpen ? 'is-open' : ''}`}
            >
              <span className="nav-morph-mid" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Right-Hand Dashed Sitemap Drawer (Gogung #sitemap) */}
      <div
        id="sitemap-drawer"
        role="dialog"
        aria-modal="true"
        aria-hidden={!drawerOpen}
        aria-label="전체 메뉴 및 빠른 프리셋"
        onClick={(e) => {
          if (e.target === e.currentTarget) setDrawerOpen(false);
        }}
        className={`sitemap-backdrop ${drawerOpen ? 'is-open' : ''}`}
      >
        <div className="sitemap-panel px-7 pt-8 pb-8 sm:px-9">
          <div className="flex flex-col overflow-y-auto">
            <p className="font-en-sub mb-3 text-[10px] font-semibold text-[#6E6E6E]">
              CURATION & NAVIGATION
            </p>

            <ul className="divide-y divide-dashed divide-[#CECECE] border-y border-dashed border-[#CECECE]">
              <li>
                <button
                  type="button"
                  onClick={() => handleDrawerTab('receipt')}
                  className="sitemap-link flex w-full cursor-pointer items-center justify-between gap-3 py-4 text-left"
                >
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="text-[17px] font-bold text-[#1E1E1E]">
                      절약 영수증
                    </span>
                    <span className="font-en-sub text-[10px] font-medium text-[#7E7E7E]">
                      Savings Receipt
                    </span>
                  </div>
                  <MuseumArrow className="gogung-arrow text-[#1E1E1E]" />
                </button>
              </li>

              <li>
                <button
                  type="button"
                  onClick={() => handleDrawerTab('audit')}
                  className="sitemap-link flex w-full cursor-pointer items-center justify-between gap-3 py-4 text-left"
                >
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="text-[17px] font-bold text-[#1E1E1E]">
                      {auditTabLabel}
                    </span>
                    <span className="font-en-sub text-[10px] font-medium text-[#7E7E7E]">
                      AI Blind-Spot Audit
                    </span>
                  </div>
                  <MuseumArrow className="gogung-arrow text-[#1E1E1E]" />
                </button>
              </li>

              {PRESETS.map((preset, idx) => {
                const subLabels = [
                  'Preset · AI & Video',
                  'Preset · OTT Bundle',
                  'Preset · MVNO & Student',
                ];
                const isSelected = activePresetId === preset.id;
                return (
                  <li key={preset.id}>
                    <button
                      type="button"
                      onClick={() => handleDrawerPreset(preset)}
                      className="sitemap-link flex w-full cursor-pointer items-center justify-between gap-3 py-4 text-left"
                    >
                      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                        <span className="text-[17px] font-bold text-[#1E1E1E]">
                          {isSelected ? '● ' : ''}
                          {preset.label}
                        </span>
                        <span className="font-en-sub text-[10px] font-medium text-[#7E7E7E]">
                          {subLabels[idx] ?? 'Quick Preset'}
                        </span>
                      </div>
                      <MuseumArrow className="gogung-arrow text-[#1E1E1E]" />
                    </button>
                  </li>
                );
              })}

              <li>
                <a
                  href="https://www.genrank.com/ko-kr/c/services-subscription"
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setDrawerOpen(false)}
                  className="sitemap-link flex w-full items-center justify-between gap-3 py-4 text-left"
                >
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <span className="text-[17px] font-bold text-[#1E1E1E]">
                      GenRank 원문 보기
                    </span>
                    <span className="font-en-sub text-[10px] font-medium text-[#7E7E7E]">
                      Official Source ↗
                    </span>
                  </div>
                  <MuseumArrow className="gogung-arrow text-[#1E1E1E]" />
                </a>
              </li>
            </ul>

            {onReset && (
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setDrawerOpen(false);
                }}
                className="mt-5 self-start cursor-pointer text-xs font-semibold text-[#59534B] underline underline-offset-4 hover:text-[#1E1E1E]"
              >
                선택 조합 초기화
              </button>
            )}
          </div>

          <div className="pt-6 text-center text-[11px] leading-relaxed text-[#6E6E6E] tabular-nums">
            <div className="font-en-sub font-semibold text-[#59534B]">
              ©2026 SUBMETA
            </div>
            <div className="mt-0.5">
              출처: GenRank.com ({weekStart} · v{methodVer})
            </div>
          </div>
        </div>
      </div>

      {/* Compact Paper-Gallery Hero + 3-Column Frosted Hairline KPI Strip */}
      <header className="w-full text-[#1E1E1E]">
        <div className="mx-auto max-w-[1280px] px-4 pt-3.5 pb-3 sm:px-6 sm:pt-5 sm:pb-4 lg:px-8">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
            <div className="min-w-0 max-w-2xl">
              <p className="font-mono-label text-[10px] font-bold text-[var(--stamp-red)] sm:text-[10.5px]">
                SUBSCRIPTION ROUTE AUDIT · {sourceLabel}
              </p>
              <h1 className="font-serif-kr mt-1 text-[1.45rem] leading-[1.24] font-bold text-[#1E1E1E] break-keep sm:text-[1.85rem] lg:text-[2.1rem]">
                AI가 추천한 구독,
                <br className="sm:hidden" /> 내 입맛대로 쪼개고 묶기
              </h1>
              <p className="mt-1 text-[12px] leading-relaxed text-[#59534B] break-keep sm:text-[13px]">
                결제 직전 1분 안에 찾는 공식 절약 경유지 · 출처: GenRank.com ({weekStart} · v{methodVer}) · 1$ ≈{' '}
                <span className="tabular-nums">
                  {Math.round(fxRate).toLocaleString('ko-KR')}원
                </span>
              </p>
            </div>

            {/* 3-Column Hairline KPI Strip (frosted museum-paper card) */}
            <section
              aria-label="AI 추천 사각지대 실측 요약"
              className="grid shrink-0 grid-cols-3 divide-x divide-[#1E1E1E]/12 border-y border-[#1E1E1E]/12 bg-white/40 py-2.5 backdrop-blur-sm lg:w-[440px] lg:border-y-0 lg:border-l lg:border-[#1E1E1E]/12 lg:bg-transparent lg:py-0.5 lg:pl-6 lg:backdrop-blur-none"
            >
              <div className="px-2 sm:px-3 lg:pl-0 lg:pr-4">
                <div className="font-display text-[22px] leading-none font-bold text-[var(--stamp-red)] tabular-nums sm:text-[28px]">
                  {audit?.officialRouteRatePct ?? 0}%
                </div>
                <div className="mt-1 text-[11px] font-bold text-[#1E1E1E]">
                  공식 결합 언급
                </div>
                <div className="mt-0.5 text-[10px] text-[#6E6E6E] tabular-nums">
                  인앱 경고 {audit?.inAppWarningRatePct ?? 0}%
                </div>
              </div>

              <div className="px-2 sm:px-3">
                <div className="font-display text-[22px] leading-none font-bold text-[var(--stamp-red)] tabular-nums sm:text-[28px]">
                  {audit?.hubInMembershipTop25 ?? 0}건
                </div>
                <div className="mt-1 text-[11px] font-bold text-[#1E1E1E]">
                  허브 TOP 25
                </div>
                <a
                  href="https://www.genrank.com/ko-kr/c/services-subscription"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-0.5 inline-block text-[10px] font-semibold text-[var(--save-emerald)] underline underline-offset-2"
                >
                  {audit?.hubInMembershipTop25 === 0
                    ? '유독·T우주 누락 ↗'
                    : '순위 근거 ↗'}
                </a>
              </div>

              <div className="px-2 sm:px-3 lg:pr-0">
                <div className="font-display text-[22px] leading-none font-bold text-[#1E1E1E] tabular-nums sm:text-[28px]">
                  {audit?.unofficialCitationCount ?? 0}건
                </div>
                <div className="mt-1 text-[11px] font-bold text-[#1E1E1E]">
                  비공식 인용
                </div>
                <div className="mt-0.5 truncate text-[10px] text-[#6E6E6E]">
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
              className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5B887] bg-[var(--warn-amber-soft)] px-3.5 py-2 text-xs text-[var(--warn-amber)]"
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
