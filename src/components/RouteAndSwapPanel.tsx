import type { MouseEvent } from 'react';
import { genrankCategoryUrl, genrankEntityUrl } from '../engine/aiTax';
import { BRAND_BY_ID } from '../engine/catalog';
import type { OptimizeResult, SwapSuggestion } from '../engine/types';
import { buildBrandPath } from '../router';
import { ScrollRevealSection } from './ScrollRevealSection';

interface RouteAndSwapPanelProps {
  result: OptimizeResult;
  swaps: SwapSuggestion[];
  onApplySwap: (swap: SwapSuggestion) => void;
  swapAppliedBanner: string | null;
  onUndoSwap: (() => void) | null;
  mode?: 'both' | 'routes' | 'swap';
  weekStart?: string;
  onFillAiRank1?: () => void;
  onNavigate?: (href: string) => void;
}

function handleNavClick(
  event: MouseEvent<HTMLAnchorElement>,
  href: string,
  onNavigate?: (href: string) => void,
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
}

export function RouteAndSwapPanel({
  result,
  swaps,
  onApplySwap,
  swapAppliedBanner,
  onUndoSwap,
  mode = 'both',
  weekStart,
  onFillAiRank1,
  onNavigate,
}: RouteAndSwapPanelProps) {
  const showRoutes = mode === 'both' || mode === 'routes';
  const showSwap = mode === 'both' || mode === 'swap';

  return (
    <>
      {showRoutes && (
        <ScrollRevealSection id="sec-routes" ariaLabel="02 최적 결제 경로">
          <div className="gogung-panel rounded-2xl p-5 sm:p-7 2xl:p-9">
            <div className="flex flex-nowrap items-end justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-[#3A2415]">
                  02 · 최적 공식 경로
                </p>
                <h2 className="font-serif-kr mt-0.5 text-xl font-bold tracking-tight text-[#3A2415] sm:text-2xl">
                  최적 공식 결제 경로
                </h2>
              </div>
              <span className="shrink-0 whitespace-nowrap rounded-full border border-[#CDB48F] bg-[#F1E2C3] px-3 py-1 text-[13px] font-bold text-[#3A2415] tabular-nums">
                {result.chosenOffers.length}개 경로 조합
              </span>
            </div>

            {result.selectedBrandIds.length === 0 ? (
              <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl border border-[#E6D6B8] bg-[#F1E2C3] p-4 sm:flex-row sm:items-center">
                <p className="text-base text-[#6B4B2E] break-keep">
                  01 구독 고르기에서 이용 중인 서비스를 선택하면 가장 싼 공식 경로를 즉시 계산합니다.
                </p>
                {onFillAiRank1 && (
                  <button
                    type="button"
                    onClick={onFillAiRank1}
                    className="tap-target shrink-0 cursor-pointer rounded-xl bg-[#3A2415] px-4 py-2 text-[13px] font-bold text-[#FFFDF7] transition-colors hover:bg-[#573620]"
                  >
                    AI 1위 조합 채우기
                  </button>
                )}
              </div>
            ) : (
              <div
                className={`mt-5 border-t border-[#E6D6B8] ${
                  result.chosenOffers.length >= 2
                    ? 'divide-y divide-[#E6D6B8] 2xl:grid 2xl:grid-cols-2 2xl:gap-5 2xl:divide-y-0 2xl:pt-5'
                    : 'divide-y divide-[#E6D6B8]'
                }`}
              >
                {result.chosenOffers.map((item) => (
                  <div
                    key={item.offer.id}
                    className={`gogung-row py-4 transition-all duration-300 first:pt-5 last:pb-1 ${
                      result.chosenOffers.length >= 2
                        ? '2xl:rounded-xl 2xl:border 2xl:border-[#E6D6B8] 2xl:bg-[#FFFDF7] 2xl:p-5 2xl:first:pt-5 2xl:last:pb-5'
                        : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar">
                          <span className="shrink-0 whitespace-nowrap rounded bg-[#3A2415] px-2 py-0.5 text-[13px] font-bold text-[#FCF5E3]">
                            {item.offer.hubName}
                          </span>
                          {item.offer.hasAds && (
                            <span className="shrink-0 whitespace-nowrap text-[13px] font-semibold text-[#6B4B2E]">
                              · 광고 포함
                            </span>
                          )}
                          {item.offer.requiresContract && (
                            <span className="shrink-0 whitespace-nowrap text-[13px] font-bold text-[#A9311D]">
                              · 12개월 약정
                            </span>
                          )}
                          {item.offer.requiresAnnual && (
                            <span className="shrink-0 whitespace-nowrap text-[13px] font-bold text-[#A9311D]">
                              · 연간 환산
                            </span>
                          )}
                          {item.offer.expiresAt &&
                            item.daysUntilExpiry !== null &&
                            item.daysUntilExpiry <= 7 && (
                              <span className="shrink-0 whitespace-nowrap rounded border border-[#E9BFAE] bg-[#FBE6DC] px-1.5 py-0.5 text-[13px] font-bold text-[#A9311D] tabular-nums">
                                D-{item.daysUntilExpiry} 만료 임박
                              </span>
                            )}
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-[#3A2415] break-keep">
                          {item.offer.name}
                        </h3>
                        <p className="mt-0.5 text-[13px] text-[#6B4B2E] break-keep">
                          포함:{' '}
                          {item.coveredBrands.map((id, idx) => {
                            const href = buildBrandPath(id);
                            const name = BRAND_BY_ID[id]?.name ?? id;
                            return (
                              <span key={id}>
                                {idx > 0 ? ' + ' : ''}
                                <a
                                  href={href}
                                  onClick={(e) => handleNavClick(e, href, onNavigate)}
                                  className="font-semibold text-[#3A2415] underline decoration-[#E6D6B8] underline-offset-2 hover:text-[#80603F] hover:decoration-[#3A2415]"
                                >
                                  {name}
                                </a>
                              </span>
                            );
                          })}
                          {item.offer.note ? ` · ${item.offer.note}` : ''}
                        </p>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <div className="font-display whitespace-nowrap text-xl font-bold text-[#3A2415] sm:text-2xl">
                          월 {item.effectivePriceKrw.toLocaleString('ko-KR')}원
                        </div>
                        {item.appliedVipDiscount && (
                          <div className="whitespace-nowrap text-[13px] font-semibold text-[#3A2415]">
                            VIP콕 -4,000원
                          </div>
                        )}
                        {item.appliedOwnedDiscountKrw > 0 && (
                          <div className="whitespace-nowrap text-[13px] font-semibold text-[#3A2415]">
                            보유 -{item.appliedOwnedDiscountKrw.toLocaleString('ko-KR')}원
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-nowrap items-center justify-between gap-2 text-[13px] text-[#6B4B2E]">
                      <span className="shrink-0 whitespace-nowrap tabular-nums">
                        {item.offer.isCurrentPayment
                          ? '입력한 결제 금액 기준'
                          : `확인일 ${item.offer.checkedAt}`}
                      </span>
                      <a
                        href={item.offer.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="shrink-0 whitespace-nowrap font-bold text-[#3A2415] underline underline-offset-2 hover:text-[#80603F]"
                      >
                        공식 안내 확인 ↗
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {result.youtubeLiteTip && (
              <div className="mt-4 rounded-xl border border-[#CDB48F] bg-[#F1E2C3] p-3.5 text-[13px] text-[#3A2415]">
                <div className="font-bold">
                  추가 절약 팁 · {result.youtubeLiteTip.via} (월{' '}
                  {result.youtubeLiteTip.suggestedPriceKrw.toLocaleString('ko-KR')}원)
                </div>
                <p className="mt-1 leading-relaxed break-keep">
                  {result.youtubeLiteTip.reason} (정가 대비 월{' '}
                  {result.youtubeLiteTip.monthlySavingsKrw.toLocaleString('ko-KR')}원 추가 절감)
                </p>
              </div>
            )}
          </div>
        </ScrollRevealSection>
      )}

      {showSwap && (
        <ScrollRevealSection id="sec-swap" ariaLabel="03 동급 대안 스왑">
          <div
            id="smart-swap-panel"
            className="rounded-2xl bg-[#3A2415] p-5 text-[#FCF5E3] sm:p-7 2xl:p-9"
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[13px] font-bold text-[#FCF5E3]">
                  03 · 동급 대안 깎기 {weekStart ? `· 측정 주: ${weekStart}` : ''}
                </p>
                <h2 className="font-serif-kr mt-0.5 text-xl font-bold tracking-tight text-[#FCF5E3] sm:text-2xl">
                  하나만 바꿔도 더 가벼운 동급 대안
                </h2>
                <p className="mt-1 text-[13px] text-[#E2CDA6] break-keep sm:text-base">
                  동반언급 데이터와 6개 모델 합의에서 찾은 절약 대안
                </p>
              </div>
              {onUndoSwap && (
                <button
                  type="button"
                  onClick={onUndoSwap}
                  className="tap-target peel-press cursor-pointer rounded-lg border border-white/25 bg-[#4E3321] px-3.5 py-2 text-[13px] font-bold text-[#FCF5E3] hover:border-[#FCF5E3]"
                >
                  대안 되돌리기
                </button>
              )}
            </div>

            {swapAppliedBanner && (
              <div
                role="status"
                className="animate-gallery-fade mt-4 rounded-xl border border-transparent bg-[#4E3321] px-3.5 py-2.5 text-[13px] font-bold text-[#FCF5E3]"
              >
                ✓ {swapAppliedBanner}
              </div>
            )}

            {swaps.length === 0 ? (
              <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-xl bg-[#4E3321] p-4 sm:flex-row sm:items-center">
                <p className="text-[13px] text-[#E2CDA6] break-keep">
                  {swapAppliedBanner
                    ? '현재 조합에서 추가로 더 저렴해지는 동급 대안이 없습니다.'
                    : result.selectedBrandIds.length === 0
                      ? '구독 조합을 선택하면 더 저렴한 동급 대안을 비교합니다.'
                      : '선택한 구독 내에서 상위 동급 브랜드 교체로 더 아낄 수 있는 조합이 없거나 이미 최저가 구간입니다.'}
                </p>
                {result.selectedBrandIds.length === 0 && onFillAiRank1 && (
                  <button
                    type="button"
                    onClick={onFillAiRank1}
                    className="tap-target peel-press shrink-0 cursor-pointer rounded-lg bg-[#FCF5E3] px-4 py-2 text-[13px] font-bold text-[#3A2415] hover:bg-[#F1E2C3]"
                  >
                    AI 1위 조합 채우기
                  </button>
                )}
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                {swaps.map((swap) => {
                  const fromHref = buildBrandPath(swap.fromBrandId);
                  const toHref = buildBrandPath(swap.toBrandId);
                  const fromBrand = BRAND_BY_ID[swap.fromBrandId];
                  const toBrand = BRAND_BY_ID[swap.toBrandId];
                  return (
                    <div
                      key={`${swap.fromBrandId}-${swap.toBrandId}`}
                      className="group flex flex-col gap-3 rounded-xl bg-[#4E3321] p-4 transition-colors duration-200 hover:bg-[#573620] sm:flex-row sm:items-center sm:justify-between sm:p-5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-bold sm:text-base">
                          <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <a
                              href={fromHref}
                              onClick={(e) => handleNavClick(e, fromHref, onNavigate)}
                              className="text-[#FCF5E3] hover:underline hover:underline-offset-2"
                            >
                              {swap.fromBrandName}
                            </a>
                            <span className="text-[13px] font-medium text-[#E2CDA6] tabular-nums">
                              (#{swap.fromRank ?? '-'} · AI {swap.fromModelSupport}/{swap.modelCount})
                            </span>
                          </span>
                          <span
                            className="inline-block shrink-0 text-[#E2CDA6]"
                            aria-hidden="true"
                          >
                            →
                          </span>
                          <span className="inline-flex items-center gap-1 whitespace-nowrap">
                            <a
                              href={toHref}
                              onClick={(e) => handleNavClick(e, toHref, onNavigate)}
                              className="text-[#FCF5E3] hover:underline hover:underline-offset-2"
                            >
                              {swap.toBrandName}
                            </a>
                            <span className="text-[13px] font-medium text-[#FCF5E3] tabular-nums">
                              (#{swap.toRank ?? '-'} · AI {swap.toModelSupport}/{swap.modelCount})
                            </span>
                          </span>
                        </div>
                        <p className="mt-1.5 text-[13px] text-[#E2CDA6] break-keep">
                          동반언급 {swap.coMentionAnswers}건 · 열리는 조합:{' '}
                          <strong className="text-[#FCF5E3]">
                            {swap.unlockedOfferName}
                          </strong>
                          {toBrand && (
                            <a
                              href={genrankEntityUrl(toBrand.genrankSlug)}
                              target="_blank"
                              rel="noreferrer"
                              className="ml-2 whitespace-nowrap font-bold text-[#FCF5E3] underline underline-offset-2"
                            >
                              GenRank 원문 ↗
                            </a>
                          )}
                          {fromBrand && (
                            <a
                              href={genrankCategoryUrl(fromBrand.genrankCategoryKey)}
                              target="_blank"
                              rel="noreferrer"
                              className="ml-2 whitespace-nowrap font-bold text-[#E2CDA6] underline underline-offset-2"
                            >
                              GenRank 동반언급 ↗
                            </a>
                          )}
                        </p>
                        <div className="mt-2 flex min-w-0 max-w-full flex-nowrap items-baseline gap-1.5 overflow-x-auto no-scrollbar tabular-nums sm:gap-2">
                          <span className="shrink-0 whitespace-nowrap text-[13px] text-[#E2CDA6] line-through">
                            월 {swap.beforeTotalKrw.toLocaleString('ko-KR')}원
                          </span>
                          <span className="font-display shrink-0 whitespace-nowrap text-lg font-bold text-[#FCF5E3] sm:text-xl">
                            월 {swap.afterTotalKrw.toLocaleString('ko-KR')}원
                          </span>
                          <span className="shrink-0 whitespace-nowrap rounded-full bg-[#C9F24B] px-2.5 py-0.5 text-[#3A2415] text-[13px] font-bold">
                            -{swap.extraSavingsKrw.toLocaleString('ko-KR')}원/월
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onApplySwap(swap)}
                        className="tap-target peel-press w-full shrink-0 cursor-pointer rounded-xl bg-[#FCF5E3] px-5 py-2.5 text-sm font-bold text-[#3A2415] hover:bg-[#F1E2C3] sm:w-auto"
                      >
                        1클릭 대안 적용
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </ScrollRevealSection>
      )}
    </>
  );
}
