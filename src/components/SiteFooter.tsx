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
    <footer className="mt-12 border-t border-[#DCD5C9] bg-[#F7F3EC] text-[#191715]">
      <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-[#191715] bg-[#EFECE7] font-serif-kr text-xs font-bold text-[#191715]">
                S
              </span>
              <span className="font-serif-kr text-base font-bold text-[#191715]">
                구독메타 (SubMeta)
              </span>
            </div>
            <p className="mt-3 max-w-md text-xs leading-relaxed text-[#59534B] break-keep">
              주요 AI 모델의 구독 추천 결과와 한국 공식 요금·결합 할인 경로를
              대조해 실제 결제 차액을 계산합니다.
            </p>
            <div className="mt-3 space-y-1 text-xs font-semibold text-[#191715] tabular-nums">
              <p>
                측정 주: {weekStart} (GenRank v{methodologyVersion})
              </p>
              <p className="text-[#59534B]">요금 확인일: {catalogCheckedAt}</p>
            </div>
          </div>

          <div>
            <h2 className="font-mono-label text-[11px] font-bold text-[#59534B]">
              SECTION INDEX
            </h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
              {SITE_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="inline-flex min-h-[32px] items-center font-semibold text-[#191715] hover:text-[#C43A24] hover:underline hover:underline-offset-4"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-mono-label text-[11px] font-bold text-[#59534B]">
              GENRANK SOURCE
            </h2>
            <ul className="mt-3 space-y-1.5 text-xs">
              {CATEGORY_ORDER.map((uiKey) => {
                const meta = CATEGORY_META[uiKey];
                return (
                  <li key={uiKey}>
                    <a
                      href={genrankCategoryUrl(meta.genrankKey)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[32px] items-center font-semibold text-[#146B4A] hover:underline hover:underline-offset-4"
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

        <p className="text-[11px] leading-relaxed text-[#59534B] break-keep">
          {GENRANK_DISCLAIMER}
        </p>
      </div>
    </footer>
  );
}
