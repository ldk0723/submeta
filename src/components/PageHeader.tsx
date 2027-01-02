import type { ReactNode } from 'react';
import { handleNavClick } from './navClick';

export interface PageHeaderProps {
  /** 홈 다음부터 지금 화면 바로 앞까지의 경로 */
  crumbs?: Array<{ label: string; href: string }>;
  here: string;
  title: string;
  weekStart: string;
  methodologyVersion: string;
  catalogCheckedAt?: string;
  genrankHref: string;
  /** 제목 옆에 놓는 감자 */
  art?: ReactNode;
  onNavigate?: (href: string) => void;
  children?: ReactNode;
}

/** 안쪽 화면이 함께 쓰는 제목 영역 */
export function PageHeader({
  crumbs = [],
  here,
  title,
  weekStart,
  methodologyVersion,
  catalogCheckedAt,
  genrankHref,
  art,
  onNavigate,
  children,
}: PageHeaderProps) {
  return (
    <header className="flex items-start justify-between gap-4 pt-2 sm:gap-10 sm:pt-5">
      <div className="min-w-0 flex-1">
        <nav aria-label="현재 위치" className="text-sm text-[#6B4B2E]">
          {[{ label: '홈', href: '/' }, ...crumbs].map((crumb) => (
            <span key={crumb.href}>
              <a
                href={crumb.href}
                onClick={(e) => handleNavClick(e, crumb.href, onNavigate)}
                className="hover:underline"
              >
                {crumb.label}
              </a>
              <span aria-hidden="true" className="mx-1.5">
                /
              </span>
            </span>
          ))}
          <span aria-current="page">{here}</span>
        </nav>
        <h1 className="font-serif-kr mt-2 text-[28px] leading-tight text-balance break-keep sm:text-[42px]">
          {title}
        </h1>
        {children && (
          <div className="mt-3 max-w-[38em] space-y-2 text-base leading-relaxed break-keep sm:text-[17px]">
            {children}
          </div>
        )}
        <p className="mt-3 text-sm text-[#80603F] tabular-nums">
          {`측정 주: ${weekStart} (GenRank v${methodologyVersion})`}
          {catalogCheckedAt && `, 요금 확인일: ${catalogCheckedAt}`}{' '}
          <a href={genrankHref} target="_blank" rel="noreferrer" className="text-link whitespace-nowrap">
            출처 GenRank.com
          </a>
        </p>
      </div>
      {art && <div className="page-art">{art}</div>}
    </header>
  );
}
