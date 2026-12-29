import { useEffect, useRef, useState } from 'react';
import { PRESETS } from '../engine/catalog';
import { useSlidingIndicator } from '../hooks/useMotion';
import type { PresetDef, SnapshotData } from '../engine/types';

interface HeroAuditHeaderProps {
  snapshot: SnapshotData | null;
  fxRate: number;
  sourceLabel?: string;
  activeTab?: 'receipt' | 'audit';
  onTabChange?: (tab: 'receipt' | 'audit') => void;
  rankChangeNotice: string | null;
  onDismissNotice: () => void;
  activeSection?: string;
  isPastGallery?: boolean;
  onNavigateSection?: (sectionId: string) => void;
  activePresetId?: string | null;
  onApplyPreset?: (preset: PresetDef) => void;
  onReset?: () => void;
}

const SECTION_NAV = [
  { id: 'sec-picker', num: '01', short: '구독', label: '구독 고르기', en: 'Subscription Picker' },
  { id: 'sec-routes', num: '02', short: '경로', label: '최적 결제 경로', en: 'Optimal Routes' },
  { id: 'sec-swap', num: '03', short: '스왑', label: '1클릭 동급 스왑', en: 'Smart Swap' },
  { id: 'sec-receipt', num: '04', short: '영수증', label: '실시간 절약 영수증', en: 'Savings Receipt' },
  { id: 'sec-audit', num: '05', short: '사각지대', label: 'AI 36문항 사각지대', en: 'AI Blind-Spot Audit' },
  { id: 'sec-flexibility', num: '06', short: '도감', label: '구독 유연성 도감', en: 'Flexibility Index' },
] as const;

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
  activeTab,
  onTabChange,
  rankChangeNotice,
  onDismissNotice,
  activeSection = 'sec-gallery',
  isPastGallery = false,
  onNavigateSection,
  activePresetId,
  onApplyPreset,
  onReset,
}: HeroAuditHeaderProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const indicator = useSlidingIndicator(navRef, activeSection);

  const weekStart = snapshot?.weekStart ?? '2026-12-27';
  const methodVer = snapshot?.methodologyVersion ?? '7.3';
  const totalQuestions = snapshot?.totalQuestions;

  const auditTitle = totalQuestions
    ? `AI ${totalQuestions}문항 사각지대`
    : 'AI 사각지대 도감';

  const sections = SECTION_NAV.map((s) =>
    s.id === 'sec-audit' ? { ...s, label: auditTitle } : s,
  );
  const currentSec = sections.find((s) => s.id === activeSection) ?? sections[0];

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const handleNav = (sectionId: string) => {
    if (onNavigateSection) {
      onNavigateSection(sectionId);
    } else if (onTabChange) {
      onTabChange(
        sectionId === 'sec-audit' || sectionId === 'sec-flexibility'
          ? 'audit'
          : 'receipt',
      );
    }
    setDrawerOpen(false);
  };

  const handleDrawerPreset = (preset: PresetDef) => {
    if (onApplyPreset) {
      onApplyPreset(preset);
    }
    setDrawerOpen(false);
  };

  const showScrolledChrome = isPastGallery || Boolean(activeTab);

  return (
    <>
      {/* Scroll-Aware Sticky Header: ultra-minimal on 100vh gallery, frosted jump nav on scroll */}
      <header
        className={`sticky top-0 transition-all duration-300 ${
          drawerOpen ? 'z-[70]' : 'z-30'
        } ${
          showScrolledChrome || drawerOpen
            ? 'border-b border-[#1E1E1E]/10 bg-[#EFECE7]/92 text-[#1E1E1E] backdrop-blur-md'
            : 'border-b border-transparent bg-transparent text-[#1E1E1E]'
        }`}
      >
        <div className="mx-auto flex h-14 max-w-[1840px] items-center justify-between gap-2 px-4 sm:h-16 sm:px-6 lg:px-8 2xl:h-[76px] 2xl:px-10">
          <button
            type="button"
            onClick={() => handleNav('sec-gallery')}
            className="flex min-w-0 cursor-pointer flex-col text-left leading-none"
          >
            <span className="font-serif-kr text-[17px] font-bold tracking-tight text-[#1E1E1E] sm:text-[19px] 2xl:text-[22px]">
              구독메타
            </span>
            <span className="font-en-sub mt-0.5 text-[8px] font-semibold text-[#6E6E6E] sm:text-[9px] 2xl:text-[10px]">
              SUBMETA · AUDIT
            </span>
          </button>

          {/* Compact 01~06 section jump bar (appears once scrolled past 100vh gallery) */}
          <nav
            ref={navRef}
            aria-label="서비스 구간 이동"
            className={`relative hidden h-full items-stretch gap-4 transition-all duration-300 md:flex lg:gap-5 2xl:gap-7 ${
              isPastGallery
                ? 'translate-y-0 opacity-100 pointer-events-auto'
                : '-translate-y-1 opacity-0 pointer-events-none'
            }`}
          >
            {sections.map((sec) => {
              const active = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  data-tab-key={sec.id}
                  onClick={() => handleNav(sec.id)}
                  className={`relative flex cursor-pointer items-center gap-1 text-[12.5px] font-bold whitespace-nowrap transition-colors 2xl:gap-1.5 2xl:text-[14px] ${
                    active
                      ? 'text-[#1E1E1E]'
                      : 'text-[#6E6E6E] hover:text-[#1E1E1E]'
                  }`}
                >
                  <span className="font-mono-label text-[9.5px] text-[#8A8378] 2xl:text-[10.5px]">
                    {sec.num}
                  </span>
                  <span>{sec.short}</span>
                </button>
              );
            })}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 h-[2px] bg-[#C43A24] transition-[transform,width,opacity] duration-300"
              style={{
                width: indicator.ready ? `${indicator.width}px` : '0px',
                transform: `translateX(${indicator.left}px)`,
                opacity: indicator.ready && isPastGallery ? 1 : 0,
                transitionTimingFunction: 'var(--ease-gogung)',
              }}
            />
          </nav>

          {/* Mobile current section indicator pill */}
          {isPastGallery && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#1E1E1E]/12 bg-white/75 px-3 py-1 text-[11px] font-bold text-[#1E1E1E] md:hidden"
            >
              <span className="font-mono-label text-[9.5px] text-[var(--stamp-red)]">
                {currentSec.num}
              </span>
              <span className="truncate">{currentSec.short}</span>
            </button>
          )}

          <div className="flex shrink-0 items-center gap-3 2xl:gap-4">
            {isPastGallery && (
              <div className="hidden items-center gap-2 text-[11px] font-medium text-[#59534B] tabular-nums xl:flex 2xl:text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--save-emerald)]"
                    aria-hidden="true"
                  />
                  GenRank · {weekStart}
                </span>
                <span className="text-[#1E1E1E]/25">|</span>
                <span>1$ ≈ {Math.round(fxRate).toLocaleString('ko-KR')}원</span>
              </div>
            )}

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
      </header>

      {/* Right-Hand Dashed Sitemap Drawer (Gogung #sitemap, flush below sticky nav) */}
      <div
        id="sitemap-drawer"
        role="dialog"
        aria-modal="true"
        aria-hidden={!drawerOpen}
        aria-label="전체 서비스 메뉴 및 빠른 프리셋"
        onClick={(e) => {
          if (e.target === e.currentTarget) setDrawerOpen(false);
        }}
        className={`sitemap-backdrop ${drawerOpen ? 'is-open' : ''}`}
      >
        <div className="sitemap-panel px-7 pt-7 pb-7 sm:px-9">
          <div className="flex flex-col overflow-y-auto">
            <p className="font-en-sub mb-2 text-[10px] font-semibold text-[#6E6E6E]">
              SERVICES · 01 — 06
            </p>

            <ul className="divide-y divide-dashed divide-[#CECECE] border-y border-dashed border-[#CECECE]">
              {sections.map((sec) => {
                const isCurrent = activeSection === sec.id;
                return (
                  <li key={sec.id}>
                    <button
                      type="button"
                      onClick={() => handleNav(sec.id)}
                      className="sitemap-link flex w-full cursor-pointer items-center justify-between gap-3 py-3.5 text-left"
                    >
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span
                          className={`font-mono-label text-[10px] font-bold ${
                            isCurrent ? 'text-[var(--stamp-red)]' : 'text-[#8A8378]'
                          }`}
                        >
                          {sec.num}
                        </span>
                        <span className="text-[16px] font-bold text-[#1E1E1E]">
                          {sec.label}
                        </span>
                        <span className="font-en-sub text-[9.5px] font-medium text-[#7E7E7E]">
                          {sec.en}
                        </span>
                      </div>
                      <MuseumArrow className="gogung-arrow text-[#1E1E1E]" />
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="mt-5">
              <p className="font-en-sub mb-2 text-[10px] font-semibold text-[#6E6E6E]">
                QUICK PRESETS
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((preset) => {
                  const active = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleDrawerPreset(preset)}
                      className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold transition-colors ${
                        active
                          ? 'border-[#1E1E1E] bg-[#1E1E1E] text-[#F7F3EC]'
                          : 'border-[#D7CEC0] bg-[#F5F1EA] text-[#1E1E1E] hover:border-[#1E1E1E]'
                      }`}
                    >
                      {active ? '● ' : ''}
                      {preset.label}
                    </button>
                  );
                })}
                {onReset && (
                  <button
                    type="button"
                    onClick={() => {
                      onReset();
                      setDrawerOpen(false);
                    }}
                    className="cursor-pointer px-2 py-1.5 text-xs font-semibold text-[#59534B] underline underline-offset-4 hover:text-[#1E1E1E]"
                  >
                    초기화
                  </button>
                )}
              </div>
            </div>

            <a
              href="https://www.genrank.com/ko-kr/c/services-subscription"
              target="_blank"
              rel="noreferrer"
              onClick={() => setDrawerOpen(false)}
              className="mt-4 inline-flex items-center gap-1.5 self-start text-xs font-bold text-[var(--save-emerald)] underline underline-offset-2"
            >
              GenRank 원문 보기 ↗
            </a>
          </div>

          <div className="pt-5 text-center text-[11px] leading-relaxed text-[#6E6E6E] tabular-nums">
            <div className="font-en-sub font-semibold text-[#59534B]">
              ©2026 SUBMETA
            </div>
            <div className="mt-0.5">
              출처: GenRank.com ({weekStart} · v{methodVer})
            </div>
          </div>
        </div>
      </div>

      {rankChangeNotice && (
        <div className="mx-auto max-w-[1160px] px-4 pt-2 sm:px-6 lg:px-8 xl:max-w-[1320px] 2xl:max-w-[1560px]">
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5B887] bg-[var(--warn-amber-soft)] px-3.5 py-2 text-xs text-[var(--warn-amber)]"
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
        </div>
      )}
    </>
  );
}
