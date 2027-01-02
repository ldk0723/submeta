import { useEffect, useState, type MouseEvent } from 'react';
import { MiniPotato } from './MiniPotato';

export interface SiteHeaderProps {
  currentPath: string;
  weekStart: string;
  onNavigate?: (href: string) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export const NAV_ITEMS = [
  { href: '/', label: '홈' },
  { href: '/categories', label: '분야별 순위' },
  { href: '/brands', label: '구독별 요금' },
  { href: '/questions', label: 'AI 답변 확인' },
  { href: '/tools/budget', label: '예산 맞추기' },
  { href: '/tools/benefits', label: '숨은 혜택' },
  { href: '/tools/split', label: '나눠 내기' },
] as const;

function isNavActive(currentPath: string, href: string): boolean {
  const cleanCurrent = (currentPath.split('?')[0]?.split('#')[0] || '/').replace(/\/+$/, '') || '/';
  if (href === '/') return cleanCurrent === '/';
  return cleanCurrent === href || cleanCurrent.startsWith(`${href}/`);
}

function handleClientNav(
  event: MouseEvent<HTMLAnchorElement>,
  href: string,
  onNavigate?: (href: string) => void,
  onAfter?: () => void,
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
  onAfter?.();
}

export function SiteHeader({
  currentPath,
  weekStart,
  onNavigate,
  onRefresh,
  refreshing = false,
}: SiteHeaderProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E6D6B8] bg-[#FCF5E3] text-[#3A2415]">
        <div className="shell flex h-14 items-center justify-between gap-2 sm:h-16">
          <a
            href="/"
            onClick={(e) => handleClientNav(e, '/', onNavigate, () => setDrawerOpen(false))}
            className="tap-target flex min-w-0 shrink-0 items-center gap-2.5 text-left"
          >
            <MiniPotato peeledPct={55} className="w-10" />
            <span className="font-serif-kr text-[21px] leading-none">감자 깎기</span>
          </a>

          <nav
            aria-label="주요 메뉴"
            className="hidden h-full items-stretch gap-1 lg:flex xl:gap-2"
          >
            {NAV_ITEMS.map((item) => {
              const active = isNavActive(currentPath, item.href);
              return (
                <a
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => handleClientNav(e, item.href, onNavigate)}
                  className={`tap-target flex items-center border-b-2 px-2 text-[15px] whitespace-nowrap transition-colors xl:px-3 ${
                    active
                      ? 'border-[#80603F] font-bold text-[#3A2415]'
                      : 'border-transparent font-semibold text-[#6B4B2E] hover:border-[#E6D6B8] hover:text-[#3A2415]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                aria-label={refreshing ? '최신 순위 확인 중' : '최신 순위 새로고침'}
                className="tap-target peel-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E6D6B8] bg-[#FFFDF7] px-3 py-1.5 text-[13px] font-bold text-[#3A2415] hover:border-[#80603F] disabled:cursor-wait disabled:opacity-60"
              >
                <svg
                  className={`h-3.5 w-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                  <path d="M21 3v6h-6" />
                </svg>
                <span className="hidden sm:inline">
                  {refreshing ? '확인 중' : '새로고침'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label={drawerOpen ? '전체 메뉴 닫기' : '전체 메뉴 열기'}
              aria-expanded={drawerOpen}
              aria-controls="site-nav-drawer"
              className={`nav-morph-btn lg:hidden ${drawerOpen ? 'is-open' : ''}`}
            >
              <span className="nav-morph-mid" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <div
        id="site-nav-drawer"
        aria-hidden={!drawerOpen}
        className={`sitemap-backdrop lg:hidden ${drawerOpen ? 'is-open' : ''}`}
        onClick={(event) => {
          if (event.target === event.currentTarget) setDrawerOpen(false);
        }}
      >
        <div className="sitemap-panel overflow-y-auto bg-[#FFFDF7] p-5">
          <div>
            <div className="flex items-center justify-between border-b border-[#E6D6B8] pb-4">
              <p className="font-serif-kr text-lg font-bold text-[#3A2415]">전체 메뉴</p>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="tap-target inline-flex min-w-[44px] cursor-pointer items-center justify-center rounded-lg border border-[#E6D6B8] bg-[#F1E2C3] px-3 text-sm font-bold text-[#3A2415] hover:border-[#80603F]"
                aria-label="메뉴 닫기"
              >
                ×
              </button>
            </div>

            <nav aria-label="모바일 전체 메뉴" className="mt-3 divide-y divide-[#E6D6B8]">
              {NAV_ITEMS.map((item) => {
                const active = isNavActive(currentPath, item.href);
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={(e) =>
                      handleClientNav(e, item.href, onNavigate, () => setDrawerOpen(false))
                    }
                    className={`sitemap-link tap-target flex items-center justify-between py-3 text-sm ${
                      active
                        ? 'font-bold text-[#6B4B2E]'
                        : 'font-bold text-[#3A2415] hover:text-[#80603F]'
                    }`}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>
          </div>

          <div className="mt-6 border-t border-[#E6D6B8] pt-4 text-[13px] text-[#6B4B2E] tabular-nums">
            <p className="font-semibold text-[#3A2415]">측정 주: {weekStart}</p>
            <p className="mt-1">출처: GenRank.com</p>
          </div>
        </div>
      </div>
    </>
  );
}
