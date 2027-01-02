import type { ReactNode } from 'react';

export interface EvidenceDisclosureProps {
  id?: string;
  titleId?: string;
  title: string;
  summaryLine: string;
  /** 아낀 금액이나 할인율처럼 라임색으로 강조할 값 */
  cutText?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

export function EvidenceDisclosure({
  id,
  titleId,
  title,
  summaryLine,
  cutText,
  defaultOpen = false,
  children,
}: EvidenceDisclosureProps) {
  return (
    <details
      id={id}
      open={defaultOpen}
      className="group scroll-mt-20 border-b border-[#CDB48F] text-[#3A2415]"
    >
      <summary className="flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-3 py-3.5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h3 id={titleId} className="font-serif-kr text-lg leading-snug sm:text-xl">
              {title}
            </h3>
            {cutText && (
              <span className="rounded-full bg-[#C9F24B] px-2.5 py-0.5 text-sm font-semibold tabular-nums">
                {cutText}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[15px] text-[#6B4B2E] break-keep">{summaryLine}</p>
        </div>
        <svg
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden="true"
          className="h-5 w-5 shrink-0 transition-transform duration-200 group-open:rotate-180"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m5 7.5 5 5 5-5" />
        </svg>
      </summary>
      <div className="pt-2 pb-8">{children}</div>
    </details>
  );
}
