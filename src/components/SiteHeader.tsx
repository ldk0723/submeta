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
  { href: '/', label: '홈', shortLabel: '홈' },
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
      <header className="sticky top-0 z-40 border-b border-[#DCD5C9] bg-[#EFECE7] text-[#191715]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-4 sm:h-16 sm:px-6 lg:px-8">
          <a
            href="/"
            onClick={(e) => handleClientNav(e, '/', onNavigate, () => setDrawerOpen(false))}
            className="tap-target flex min-w-0 shrink-0 items-center gap-2.5 text-left"
          >
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-sm border border-[#C43A24] bg-[#F7F3EC] font-serif-kr text-sm font-bold text-[#C43A24]">
              R
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-serif-kr text-[17px] font-bold tracking-tight text-[#191715] sm:text-[18px]">
                빨간 펜
              </span>
              <span className="font-en-sub mt-0.5 text-[9px] font-semibold text-[#59534B]">
                Red Pen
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
                      ? 'border-[#C43A24] font-extrabold text-[#191715]'
                      : 'border-transparent font-semibold text-[#59534B] hover:border-[#DCD5C9] hover:text-[#191715]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden rounded-full border border-[#DCD5C9] bg-[#F7F3EC] px-2.5 py-1 text-[11px] font-semibold text-[#59534B] tabular-nums xl:inline-flex">
              측정 주: {weekStart}
            </span>

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                aria-label={refreshing ? '최신 데이터 확인 중' : '최신 데이터 새로고침'}
                className="tap-target inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#DCD5C9] bg-[#F7F3EC] px-3 py-1.5 text-xs font-bold text-[#191715] transition-colors hover:border-[#191715] disabled:cursor-wait disabled:opacity-60"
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
        <div className="sitemap-panel overflow-y-auto bg-[#F7F3EC] p-5">
          <div>
            <div className="flex items-center justify-between border-b border-[#DCD5C9] pb-4">
              <div>
                <p className="font-mono-label text-[10px] font-bold text-[#C43A24]">
                  RED PEN INDEX
                </p>
                <p className="font-serif-kr mt-0.5 text-lg font-bold text-[#191715]">
                  전체 메뉴
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="tap-target inline-flex min-w-[44px] cursor-pointer items-center justify-center rounded-lg border border-[#DCD5C9] bg-[#EFECE7] px-3 text-sm font-bold text-[#191715] hover:border-[#191715]"
                aria-label="메뉴 닫기"
              >
                ×
              </button>
            </div>

            <nav aria-label="모바일 전체 메뉴" className="mt-3 divide-y divide-[#DCD5C9]">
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
                        ? 'font-extrabold text-[#C43A24]'
                        : 'font-bold text-[#191715] hover:text-[#C43A24]'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="text-xs text-[#59534B]" aria-hidden="true">
                      →
                    </span>
                  </a>
                );
              })}
            </nav>
          </div>

          <div className="mt-6 border-t border-[#DCD5C9] pt-4 text-xs text-[#59534B] tabular-nums">
            <p className="font-semibold text-[#191715]">측정 주: {weekStart}</p>
            <p className="mt-1">출처: GenRank.com 공개 순위·인용 데이터</p>
          </div>
        </div>
      </div>
    </>
  );
}
