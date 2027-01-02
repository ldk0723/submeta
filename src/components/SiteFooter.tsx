import { CATEGORY_META, GENRANK_DISCLAIMER } from '../engine/catalog';
import { genrankCategoryUrl } from '../engine/aiTax';
import type { UiCategory } from '../engine/types';

export interface SiteFooterProps {
  weekStart: string;
  methodologyVersion: string;
  catalogCheckedAt: string;
}

const SITE_LINKS = [
  { href: '/', label: '홈' },
  { href: '/categories', label: '분야별 순위' },
  { href: '/brands', label: '브랜드' },
  { href: '/questions', label: '질문 감사' },
  { href: '/tools/budget', label: '예산 설계' },
  { href: '/tools/benefits', label: '숨은 혜택' },
  { href: '/tools/split', label: '공동·분담' },
] as const;

const CATEGORY_ORDER: readonly UiCategory[] = [
  'ai',
  'ott',
  'music',
  'reading',
  'membership',
];

export function SiteFooter({
  weekStart,
  methodologyVersion,
  catalogCheckedAt,
}: SiteFooterProps) {
  return (
    <footer className="mt-12 border-t border-[#E6D6B8] bg-[#FFFDF7] text-[#3A2415]">
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[#80603F] bg-[#FCF5E3]">
                <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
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
              <span className="font-serif-kr text-base font-bold text-[#3A2415]">
                감자 깎기 (GAMJA PEEL)
              </span>
            </div>
            <p className="mt-3 max-w-md text-[13px] leading-relaxed text-[#6B4B2E] break-keep">
              주요 AI 모델의 구독 추천 결과와 한국 공식 요금·결합 할인 경로를
              대조해 구독료 껍질을 깎고 알감자 요금을 계산합니다.
            </p>
            <div className="mt-3 space-y-1 text-[13px] font-semibold text-[#3A2415] tabular-nums">
              <p>
                측정 주: {weekStart} (GenRank v{methodologyVersion})
              </p>
              <p className="text-[#6B4B2E]">요금 확인일: {catalogCheckedAt}</p>
            </div>
          </div>

          <div>
            <h2 className="font-mono-label text-[13px] font-bold text-[#6B4B2E]">
              메뉴
            </h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px]">
              {SITE_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="inline-flex min-h-[32px] items-center font-semibold text-[#3A2415] hover:text-[#80603F] hover:underline hover:underline-offset-4"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-mono-label text-[13px] font-bold text-[#6B4B2E]">
              GenRank 출처
            </h2>
            <ul className="mt-3 space-y-1.5 text-[13px]">
              {CATEGORY_ORDER.map((uiKey) => {
                const meta = CATEGORY_META[uiKey];
                return (
                  <li key={uiKey}>
                    <a
                      href={genrankCategoryUrl(meta.genrankKey)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[32px] items-center font-semibold text-[#3A2415] hover:underline hover:underline-offset-4"
                    >
                      {meta.label} 원본 순위 ↗
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <hr className="receipt-divider my-6" />

        <p className="text-[13px] leading-relaxed text-[#6B4B2E] break-keep">
          {GENRANK_DISCLAIMER}
        </p>
      </div>
    </footer>
  );
}
