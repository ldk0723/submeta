import { BRAND_BY_ID } from '../engine/catalog';
import type { OptimizeResult, SwapSuggestion } from '../engine/types';
import { ScrollRevealSection } from './ScrollRevealSection';

interface RouteAndSwapPanelProps {
  result: OptimizeResult;
  swaps: SwapSuggestion[];
  onApplySwap: (swap: SwapSuggestion) => void;
  swapAppliedBanner: string | null;
  onUndoSwap: (() => void) | null;
  mode?: 'both' | 'routes' | 'swap';
}

export function RouteAndSwapPanel({
  result,
  swaps,
  onApplySwap,
  swapAppliedBanner,
  onUndoSwap,
  mode = 'both',
}: RouteAndSwapPanelProps) {
  const showRoutes = mode === 'both' || mode === 'routes';
  const showSwap = mode === 'both' || mode === 'swap';

  return (
    <>
      {showRoutes && (
        <ScrollRevealSection id="sec-routes" ariaLabel="02 최적 결제 경로">
          <div className="gogung-panel rounded-2xl p-5 sm:p-7 2xl:p-9">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#059669]">
                  02 · 최적 공식 경로
                </p>
                <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
                  최적 공식 결제 경로
                </h2>
              </div>
              <span className="rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-bold text-[#059669] tabular-nums">
                {result.chosenOffers.length}개 경로 조합
              </span>
            </div>

            {result.selectedBrandIds.length === 0 ? (
              <p className="mt-4 rounded-xl bg-[#EEF3F9] p-4 text-sm text-[#475569]">
                01 구독 고르기에서 이용 중인 서비스를 선택하면 가장 싼 공식 경로를 즉시 계산합니다.
              </p>
            ) : (
              <div
                className={`mt-5 border-t border-[#DCE4EE] ${
                  result.chosenOffers.length >= 2
                    ? 'divide-y divide-[#DCE4EE] 2xl:grid 2xl:grid-cols-2 2xl:gap-5 2xl:divide-y-0 2xl:pt-5'
                    : 'divide-y divide-[#DCE4EE]'
                }`}
              >
                {result.chosenOffers.map((item) => {
                  const coveredNames = item.coveredBrands
                    .map((id) => BRAND_BY_ID[id]?.name ?? id)
                    .join(' + ');
                  return (
                    <div
                      key={item.offer.id}
                      className={`gogung-row py-4 transition-all duration-300 first:pt-5 last:pb-1 ${
                        result.chosenOffers.length >= 2
                          ? '2xl:rounded-xl 2xl:border 2xl:border-[#DCE4EE] 2xl:bg-white 2xl:p-5 2xl:first:pt-5 2xl:last:pb-5'
                          : ''
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-[#0F172A] px-2 py-0.5 text-[11px] font-bold text-[#F8FAFC]">
                              {item.offer.hubName}
                            </span>
                            {item.offer.hasAds && (
                              <span className="text-[11px] font-semibold text-[#475569]">
                                · 광고 포함
                              </span>
                            )}
                            {item.offer.requiresContract && (
                              <span className="text-[11px] font-bold text-[#B45309]">
                                · 12개월 약정
                              </span>
                            )}
                            {item.offer.requiresAnnual && (
                              <span className="text-[11px] font-bold text-[#1D4ED8]">
                                · 연간 환산
                              </span>
                            )}
                            {item.offer.expiresAt &&
                              item.daysUntilExpiry !== null &&
                              item.daysUntilExpiry <= 7 && (
                                <span className="rounded bg-[#FFF1F2] px-1.5 py-0.5 text-[11px] font-extrabold text-[#E11D48] tabular-nums">
                                  D-{item.daysUntilExpiry} 만료 임박
                                </span>
                              )}
                          </div>
                          <h3 className="mt-1.5 text-base font-extrabold text-[#0F172A] break-keep">
                            {item.offer.name}
                          </h3>
                          <p className="mt-0.5 text-xs text-[#475569] break-keep">
                            포함: {coveredNames}
                            {item.offer.note ? ` · ${item.offer.note}` : ''}
                          </p>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <div className="font-display text-xl font-bold text-[#059669] sm:text-2xl">
                            월 {item.effectivePriceKrw.toLocaleString('ko-KR')}원
                          </div>
                          {item.appliedVipDiscount && (
                            <div className="text-[11px] font-semibold text-[#E11D48]">
                              VIP콕 -4,000원
                            </div>
                          )}
                          {item.appliedOwnedDiscountKrw > 0 && (
                            <div className="text-[11px] font-semibold text-[#059669]">
                              보유 -{item.appliedOwnedDiscountKrw.toLocaleString('ko-KR')}원
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                        <span className="tabular-nums">확인일 {item.offer.checkedAt}</span>
                        <a
                          href={item.offer.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-bold text-[#1D4ED8] underline underline-offset-2 hover:text-[#2563EB]"
                        >
                          공식 안내 확인 ↗
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {result.youtubeLiteTip && (
              <div className="mt-4 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] p-3.5 text-xs text-[#065F46]">
                <div className="font-extrabold">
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
        <ScrollRevealSection id="sec-swap" ariaLabel="03 1클릭 동급 스왑">
          <div
            id="smart-swap-panel"
            className="rounded-2xl border border-[#1E293B] bg-[#0F172A] p-5 text-[#F8FAFC] shadow-[0_18px_38px_-18px_rgba(15,23,42,0.5)] sm:p-7 2xl:p-9"
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-[#34D399]">
                  03 · 1클릭 동급 스왑
                </p>
                <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-2xl">
                  하나만 바꿔도 더 싼 동급 대안
                </h2>
                <p className="mt-1 text-xs text-[#94A3B8] break-keep sm:text-sm">
                  동반언급 데이터와 6개 AI 모델 합의 기반 1클릭 절약 스왑
                </p>
              </div>
              {onUndoSwap && (
                <button
                  type="button"
                  onClick={onUndoSwap}
                  className="tap-target cursor-pointer rounded-lg border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-[#F8FAFC] transition-colors hover:bg-white/20"
                >
                  대안 되돌리기
                </button>
              )}
            </div>

            {swapAppliedBanner && (
              <div
                role="status"
                className="animate-gallery-fade mt-4 rounded-xl border border-[#34D399]/35 bg-[#34D399]/15 px-3.5 py-2.5 text-xs font-bold text-[#A7F3D0]"
              >
                ✓ {swapAppliedBanner}
              </div>
            )}

            {swaps.length === 0 ? (
              <p className="mt-4 rounded-xl border border-white/10 bg-[#162033] p-4 text-xs text-[#94A3B8]">
                {swapAppliedBanner
                  ? '현재 조합에서 추가로 더 저렴해지는 동급 대안이 없습니다.'
                  : '선택한 구독 내에서 상위 동급 브랜드 교체로 더 아낄 수 있는 조합이 없거나 이미 최저가 구간입니다.'}
              </p>
            ) : (
              <div className="mt-5 space-y-3">
                {swaps.map((swap) => (
                  <div
                    key={`${swap.fromBrandId}-${swap.toBrandId}`}
                    className="group flex flex-col gap-3 rounded-xl border border-white/12 bg-[#162033] p-4 transition-all duration-300 hover:border-[#38BDF8]/40 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-extrabold sm:text-base">
                        <span className="text-[#F8FAFC]">
                          {swap.fromBrandName}{' '}
                          <span className="text-xs font-medium text-[#94A3B8] tabular-nums">
                            (#{swap.fromRank ?? '-'} · AI {swap.fromModelSupport}/{swap.modelCount})
                          </span>
                        </span>
                        <span
                          className="inline-block text-[#FB7185] transition-transform duration-300 group-hover:translate-x-0.5"
                          aria-hidden="true"
                        >
                          →
                        </span>
                        <span className="text-[#34D399]">
                          {swap.toBrandName}{' '}
                          <span className="text-xs font-medium text-[#A7F3D0]/85 tabular-nums">
                            (#{swap.toRank ?? '-'} · AI {swap.toModelSupport}/{swap.modelCount})
                          </span>
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs text-[#94A3B8] break-keep">
                        동반언급 {swap.coMentionAnswers}건 · 열리는 조합:{' '}
                        <strong className="text-[#F8FAFC]">
                          {swap.unlockedOfferName}
                        </strong>
                      </p>
                      <div className="mt-2 flex flex-wrap items-baseline gap-2 tabular-nums">
                        <span className="text-xs text-[#94A3B8] line-through">
                          월 {swap.beforeTotalKrw.toLocaleString('ko-KR')}원
                        </span>
                        <span className="font-display text-xl font-bold text-[#F8FAFC]">
                          월 {swap.afterTotalKrw.toLocaleString('ko-KR')}원
                        </span>
                        <span className="rounded bg-[#E11D48]/25 px-2 py-0.5 text-xs font-bold text-[#FB7185]">
                          -{swap.extraSavingsKrw.toLocaleString('ko-KR')}원/월
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onApplySwap(swap)}
                      className="tap-target w-full shrink-0 cursor-pointer rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#2563EB] sm:w-auto"
                    >
                      1클릭 대안 적용
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </ScrollRevealSection>
      )}
    </>
  );
}
