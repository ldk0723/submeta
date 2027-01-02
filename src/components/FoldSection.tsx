import { useEffect, useState, type ReactNode } from 'react';

export interface FoldSectionProps {
  title: string;
  /** 접혀 있을 때도 핵심을 알 수 있게 제목 아래에 보이는 한 줄 */
  summary: string;
  children: ReactNode;
}

/** 휴대폰에서는 접고 넓은 화면에서는 펼친다. 내용은 접혀 있어도 첫 HTML에 남는다. */
export function FoldSection({ title, summary, children }: FoldSectionProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (window.matchMedia?.('(min-width: 1024px)').matches) setOpen(true);
  }, []);

  return (
    <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)} className="group/fold">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3">
        <span className="min-w-0">
          <span role="heading" aria-level={2} className="font-serif-kr block text-xl">
            {title}
          </span>
          <span className="mt-0.5 block text-[15px] text-[#6B4B2E] break-keep">{summary}</span>
        </span>
        <svg
          viewBox="0 0 20 20"
          aria-hidden="true"
          className="h-5 w-5 shrink-0 transition-transform duration-200 group-open/fold:rotate-180"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m5 7.5 5 5 5-5" />
        </svg>
      </summary>
      <div className="pt-4">{children}</div>
    </details>
  );
}
