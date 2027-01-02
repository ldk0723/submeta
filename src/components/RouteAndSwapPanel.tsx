import { genrankCategoryUrl, genrankEntityUrl } from '../engine/aiTax';
import { BRAND_BY_ID, getSellerLabel } from '../engine/catalog';
import { describeModelSupport } from '../engine/flexibilityParts';
import { getLowerTierLabel } from '../engine/savingsSplit';
import type { OptimizeResult, SwapSuggestion } from '../engine/types';
import { buildBrandPath } from '../router';
import { FoldSection } from './FoldSection';
import { handleNavClick } from './navClick';

interface RouteAndSwapPanelProps {
  result: OptimizeResult;
  swaps: SwapSuggestion[];
  onApplySwap: (swap: SwapSuggestion) => void;
  swapAppliedBanner: string | null;
  onUndoSwap: (() => void) | null;
  weekStart?: string;
  onNavigate?: (href: string) => void;
}

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

export function RouteAndSwapPanel({
  result,
  swaps,
  onApplySwap,
  swapAppliedBanner,
  onUndoSwap,
  weekStart,
  onNavigate,
}: RouteAndSwapPanelProps) {
  const isEmpty = result.selectedBrandIds.length === 0;

  const brandLink = (brandId: string, name: string) => {
    const href = buildBrandPath(brandId);
    return (
      <a
        key={brandId}
        href={href}
        onClick={(e) => handleNavClick(e, href, onNavigate)}
        className="underline decoration-[#CDB48F] underline-offset-4 hover:decoration-[#3A2415]"
      >
        {name}
      </a>
    );
  };

  const renderSwap = (swap: SwapSuggestion) => {
    const fromBrand = BRAND_BY_ID[swap.fromBrandId];
    const toBrand = BRAND_BY_ID[swap.toBrandId];
    return (
      <li
        key={`${swap.fromBrandId}-${swap.toBrandId}`}
        className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
      >
        <div className="min-w-0 break-keep">
          <p className="text-[17px] font-bold">
            {brandLink(swap.fromBrandId, swap.fromBrandName)} 대신{' '}
            {brandLink(swap.toBrandId, swap.toBrandName)}
          </p>
          <p className="mt-0.5 tabular-nums">
            <s className="text-[#80603F]">월 {won(swap.beforeTotalKrw)}</s>{' '}
            <b>월 {won(swap.afterTotalKrw)}</b>{' '}
            <span className="rounded-full bg-[#C9F24B] px-2.5 py-0.5 text-sm font-bold whitespace-nowrap">
              {won(swap.extraSavingsKrw)} 더 깎기
            </span>
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[#6B4B2E]">
            {describeModelSupport(swap.toModelSupport, swap.modelCount)}한 구독이에요. 두 구독은 AI
            답변 {swap.coMentionAnswers}개에 함께 나왔어요.{' '}
            {toBrand && (
              <a
                href={genrankEntityUrl(toBrand.genrankSlug)}
                target="_blank"
                rel="noreferrer"
                className="whitespace-nowrap underline underline-offset-4"
              >
                GenRank 원문
              </a>
            )}{' '}
            {fromBrand && (
              <a
                href={genrankCategoryUrl(fromBrand.genrankCategoryKey)}
                target="_blank"
                rel="noreferrer"
                className="whitespace-nowrap underline underline-offset-4"
              >
                GenRank 분야 순위
              </a>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onApplySwap(swap)}
          className="peel-press min-h-12 w-full shrink-0 cursor-pointer rounded-full border-[1.5px] border-[#3A2415] px-6 font-bold hover:bg-[#F1E2C3] sm:w-auto"
        >
          바꿔서 계산하기
        </button>
      </li>
    );
  };

  return (
    <>
      <section id="sec-routes" className="section-rule scroll-mt-32 lg:scroll-mt-20">
        <FoldSection
          title="어디서 결제하면 되나요"
          summary={
            isEmpty
              ? '감자밭에서 구독을 먼저 뽑아 주세요'
              : `${result.chosenOffers.length}곳에서 결제하면 월 ${won(result.optimalTotalKrw)}`
          }
        >
          <ul className="space-y-5 text-[15px]">
            {result.chosenOffers.map(({ offer, ...item }) => {
              const conditions = [
                ...item.coveredBrands.map((id) => {
                  const label = getLowerTierLabel(offer, BRAND_BY_ID[id]);
                  return label && `${BRAND_BY_ID[id].name} ${label} 요금제`;
                }),
                offer.requiresContract && '12개월 약정',
                offer.requiresAnnual && '1년치 미리 결제',
                item.appliedVipDiscount && 'U+ VIP콕 4,000원 할인 적용',
                item.appliedOwnedDiscountKrw > 0 &&
                  `이미 쓰는 멤버십으로 ${won(item.appliedOwnedDiscountKrw)} 할인 적용`,
              ].filter(Boolean);
              return (
                <li key={offer.id} className="flex items-start justify-between gap-4">
                  <div className="min-w-0 break-keep">
                    <h3 className="text-[17px] font-bold">{offer.name}</h3>
                    <p className="text-[#6B4B2E]">
                      {getSellerLabel(offer.hubName)}에서{' '}
                      {item.coveredBrands.map((id, index) => (
                        <span key={id}>
                          {index > 0 && ', '}
                          {brandLink(id, BRAND_BY_ID[id]?.name ?? id)}
                        </span>
                      ))}
                    </p>
                    {conditions.length > 0 && <p className="font-semibold">{conditions.join(', ')}</p>}
                    {offer.note && <p className="text-sm text-[#6B4B2E]">{offer.note}</p>}
                    {item.daysUntilExpiry !== null && item.daysUntilExpiry <= 7 && (
                      <p className="text-sm font-semibold text-[#A9311D]">
                        {item.daysUntilExpiry}일 뒤에 끝나는 할인이에요
                      </p>
                    )}
                    <p className="text-sm text-[#6B4B2E]">
                      {offer.isCurrentPayment
                        ? '넣어 주신 결제 금액 기준'
                        : `${offer.checkedAt}에 확인한 요금`}
                      {', '}
                      <a
                        href={offer.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="whitespace-nowrap underline underline-offset-4"
                      >
                        공식 안내 보기
                      </a>
                    </p>
                  </div>
                  <p className="font-display shrink-0 text-[22px] whitespace-nowrap">
                    {won(item.effectivePriceKrw)}
                  </p>
                </li>
              );
            })}
          </ul>

          {result.youtubeLiteTip && (
            <div className="mt-5 text-[15px] leading-relaxed break-keep">
              <h3 className="font-bold">
                {result.youtubeLiteTip.via}로 낮추면 월{' '}
                {won(result.youtubeLiteTip.monthlySavingsKrw)} 더 아껴요
              </h3>
              <p className="text-[#6B4B2E]">{result.youtubeLiteTip.reason}</p>
            </div>
          )}
        </FoldSection>
      </section>

      <section id="sec-swap" className="section-rule scroll-mt-32 lg:scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-serif-kr text-xl">하나만 바꿔도 더 가벼워져요</h2>
            <p className="mt-0.5 text-[15px] text-[#6B4B2E] break-keep">
              AI 답변에 함께 나온 비슷한 구독 중에서 골랐어요
              {weekStart && <span className="whitespace-nowrap"> (측정 주: {weekStart})</span>}
            </p>
          </div>
          {onUndoSwap && (
            <button
              type="button"
              onClick={onUndoSwap}
              className="tap-target cursor-pointer font-semibold underline underline-offset-4"
            >
              바꾼 구독 되돌리기
            </button>
          )}
        </div>

        {swapAppliedBanner && (
          <p role="status" className="mt-3 font-bold break-keep">
            {swapAppliedBanner}
          </p>
        )}

        {swaps.length === 0 ? (
          <p className="mt-3 text-[15px] break-keep">
            {isEmpty
              ? '감자밭에서 구독을 뽑으면 더 싼 구독이 있는지 비교해 드려요.'
              : '지금 조합에서는 바꿔서 더 싸지는 비슷한 구독이 없어요.'}
          </p>
        ) : (
          <div className="mt-4 text-[15px]">
            <ul>{renderSwap(swaps[0])}</ul>
            {swaps.length > 1 && (
              <details className="group/swap">
                <summary className="tap-target mt-1 flex cursor-pointer list-none items-center font-semibold underline underline-offset-4">
                  <span className="group-open/swap:hidden">다른 구독 {swaps.length - 1}개 더 보기</span>
                  <span className="hidden group-open/swap:inline">접기</span>
                </summary>
                <ul className="mt-2 space-y-5">{swaps.slice(1).map(renderSwap)}</ul>
              </details>
            )}
          </div>
        )}
      </section>
    </>
  );
}
