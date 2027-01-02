import type { ReactNode } from 'react';

export interface EvidenceDisclosureProps {
  id?: string;
  titleId?: string;
  eyebrow: string;
  title: string;
  summaryLine: string;
  badgeText?: string;
  badgeTone?: 'green' | 'red' | 'neutral';
  defaultOpen?: boolean;
  children: ReactNode;
}

const BADGE_CLASSES: Record<'green' | 'red' | 'neutral', string> = {
  green: 'bg-[#C9F24B] text-[#3A2415]',
  red: 'bg-[#FBE6DC] text-[#6B4B2E]',
  neutral: 'bg-[#F1E2C3] text-[#3A2415]',
};

export function EvidenceDisclosure({
  id,
  titleId,
  eyebrow: _eyebrow,
  title,
  summaryLine,
  badgeText,
  badgeTone = 'neutral',
  defaultOpen = false,
  children,
}: EvidenceDisclosureProps) {
  return (
    <details
      id={id}
      open={defaultOpen}
      className="evidence-disclosure group scroll-mt-20 rounded-2xl bg-[#FFFDF7] text-[#3A2415]"
    >
      <summary className="tap-target flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id={titleId}
              className="font-serif-kr text-base font-bold tracking-tight text-[#3A2415] sm:text-lg"
            >
              {title}
            </h2>
            {badgeText && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[13px] font-bold tabular-nums ${BADGE_CLASSES[badgeTone]}`}
              >
                {badgeText}
              </span>
            )}
          </div>
          <p className="text-[13px] font-medium text-[#6B4B2E] break-keep sm:text-base">
            {summaryLine}
          </p>
        </div>

        <div className="flex shrink-0 items-center whitespace-nowrap text-[#3A2415]">
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E6D6B8] bg-[#FCF5E3] text-[#3A2415] transition-transform duration-200 group-open:rotate-180"
          >
            <svg
              viewBox="0 0 20 20"
              fill="none"
              className="h-4 w-4"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m5 7.5 5 5 5-5" />
            </svg>
          </span>
        </div>
      </summary>

      <div className="border-t border-[#E6D6B8] p-3.5 sm:p-5">
        {children}
      </div>
    </details>
  );
}
