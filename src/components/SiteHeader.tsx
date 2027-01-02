import { useEffect, useState, type MouseEvent } from 'react';

export interface SiteHeaderProps {
  currentPath: string;
  weekStart: string;
  onNavigate?: (href: string) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
}

const NAV_ITEMS: readonly NavItem[] = [
  { href: '/', label: '도마 홈', shortLabel: '도마' },
  { href: '/categories', label: '분야별 순위', shortLabel: '분야' },
  { href: '/brands', label: '브랜드', shortLabel: '브랜드' },
  { href: '/questions', label: '질문·근거', shortLabel: '근거' },
  { href: '/tools/budget', label: '예산 설계', shortLabel: '예산' },
  { href: '/tools/benefits', label: '숨은 혜택', shortLabel: '혜택' },
  { href: '/tools/split', label: '공동·분담', shortLabel: '분담' },
];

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
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-4 sm:h-16 sm:px-6 lg:px-8">
          <a
            href="/"
            onClick={(e) => handleClientNav(e, '/', onNavigate, () => setDrawerOpen(false))}
            className="tap-target flex min-w-0 shrink-0 items-center gap-2.5 text-left"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#80603F] bg-[#FFFDF7]">
              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                <path
                  d="M5.5 14.5c-1.1-3.4 1-7.1 4.5-7.6 3.8-.5 6.8 2.6 6.1 6.6-.6 3.5-3.4 5.4-6.5 5.2-2.1-.1-3.5-1.8-4.1-4.2Z"
                  fill="#80603F"
                />
                <path
                  d="M7.8 14.8c-.6-2.2.7-4.7 2.9-5 2.4-.3 4.2 1.6 3.8 4-.4 2.1-2 3.3-3.9 3.2-1.3-.1-2.3-.9-2.8-2.2Z"
                  fill="#F4D37E"
                />
                <path
                  d="M11.6 7c0-2.1 1.3-3.5 3.2-3.7-.1 1.9-1.2 3.2-3.2 3.7Z"
                  fill="#3A2415"
                />
              </svg>
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-serif-kr text-[17px] font-bold tracking-tight text-[#3A2415] sm:text-[18px]">
                감자 깎기
              </span>
              <span className="font-en-sub mt-0.5 text-[13px] font-semibold text-[#80603F]">
                GAMJA PEEL
              </span>
            </span>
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
                  className={`tap-target flex items-center border-b-2 px-2.5 text-[13px] whitespace-nowrap transition-colors xl:px-3 ${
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
            <span className="hidden rounded-full border border-[#E6D6B8] bg-[#FFFDF7] px-2.5 py-1 text-[13px] font-semibold text-[#6B4B2E] tabular-nums xl:inline-flex">
              측정 주: {weekStart}
            </span>

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                aria-label={refreshing ? '최신 데이터 확인 중' : '최신 데이터 새로고침'}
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
              <div>
                <p className="font-mono-label text-[13px] font-bold text-[#80603F]">
                  전체 메뉴
                </p>
                <p className="font-serif-kr mt-0.5 text-lg font-bold text-[#3A2415]">
                  전체 메뉴
                </p>
              </div>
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
                    <span>{item.label}</span>
                    <span className="text-[13px] text-[#6B4B2E]" aria-hidden="true">
                      →
                    </span>
                  </a>
                );
              })}
            </nav>
          </div>

          <div className="mt-6 border-t border-[#E6D6B8] pt-4 text-[13px] text-[#6B4B2E] tabular-nums">
            <p className="font-semibold text-[#3A2415]">측정 주: {weekStart}</p>
            <p className="mt-1">출처: GenRank.com 공개 순위·인용 데이터</p>
          </div>
        </div>
      </div>
    </>
  );
}
