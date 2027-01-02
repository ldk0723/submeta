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
  green: 'border border-[#A5D1BE] bg-[#E3F1E8] text-[#1A5E36]',
  red: 'border border-[#E2C2B9] bg-[#FCECE8] text-[#B8381E]',
  neutral: 'border border-[#D8CCB6] bg-[#F3E5D5] text-[#4A2C17]',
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
      className="evidence-disclosure group scroll-mt-20 rounded-2xl border border-[#D8CCB6] bg-[#FFFDF7] text-[#1E150F]"
    >
      <summary className="tap-target flex min-h-[56px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4">
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id={titleId}
              className="font-serif-kr text-base font-extrabold tracking-tight text-[#1E150F] sm:text-lg"
            >
              {title}
            </h2>
            {badgeText && (
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums ${BADGE_CLASSES[badgeTone]}`}
              >
                {badgeText}
              </span>
            )}
          </div>
          <p className="text-[13px] font-medium text-[#5E5348] break-keep sm:text-sm">
            {summaryLine}
          </p>
        </div>

        <div className="flex shrink-0 items-center whitespace-nowrap text-[#4A2C17]">
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#D8CCB6] bg-[#F6F1E3] text-[#4A2C17] transition-transform duration-200 group-open:rotate-180"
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

      <div className="border-t border-[#E5DAC6] p-3.5 sm:p-5">
        {children}
      </div>
    </details>
  );
}
