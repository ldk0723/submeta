import { CATEGORY_META, GENRANK_DISCLAIMER } from '../engine/catalog';
import { genrankCategoryUrl } from '../engine/aiTax';
import type { UiCategory } from '../engine/types';
import { MiniPotato } from './MiniPotato';
import { NAV_ITEMS } from './SiteHeader';

export interface SiteFooterProps {
  weekStart: string;
  methodologyVersion: string;
  catalogCheckedAt: string;
}

const CATEGORY_ORDER: readonly UiCategory[] = ['ai', 'ott', 'music', 'reading', 'membership'];

export function SiteFooter({ weekStart, methodologyVersion, catalogCheckedAt }: SiteFooterProps) {
  return (
    <footer className="mt-16 bg-[#F1E2C3] text-[#3A2415]">
      <div className="shell py-10">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <p className="font-serif-kr flex items-center gap-2.5 text-xl">
              <MiniPotato peeledPct={55} className="w-9" />
              감자 깎기
            </p>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed break-keep">
              AI가 추천한 구독과 한국 공식 요금, 결합 할인을 맞대 보고 더 싸게 결제하는 길을
              찾아드려요.
            </p>
            <p className="mt-3 text-sm text-[#6B4B2E] tabular-nums">
              {`측정 주: ${weekStart} (GenRank v${methodologyVersion})`}
              <br />
              {`요금 확인일: ${catalogCheckedAt}`}
            </p>
          </div>

          <nav aria-label="전체 화면">
            <h2 className="text-[15px] font-semibold">메뉴</h2>
            <ul className="mt-2 grid grid-cols-2 gap-x-4 text-[15px]">
              {NAV_ITEMS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    className="inline-flex min-h-[36px] items-center hover:underline hover:underline-offset-4"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="text-[15px] font-semibold">출처: GenRank.com 순위</h2>
            <ul className="mt-2 grid grid-cols-2 gap-x-4 text-[15px]">
              {CATEGORY_ORDER.map((uiKey) => {
                const meta = CATEGORY_META[uiKey];
                return (
                  <li key={uiKey}>
                    <a
                      href={genrankCategoryUrl(meta.genrankKey)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-[36px] items-center hover:underline hover:underline-offset-4"
                    >
                      {meta.label}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>

        <p className="mt-8 border-t border-[#CDB48F] pt-5 text-sm leading-relaxed break-keep">
          {GENRANK_DISCLAIMER}
        </p>
      </div>
    </footer>
  );
}
