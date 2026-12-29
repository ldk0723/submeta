import { BRAND_BY_ID } from '../engine/catalog';
import type { OptimizeResult, SwapSuggestion } from '../engine/types';
import { ScrollRevealSection } from './ScrollRevealSection';

interface RouteAndSwapPanelProps {
  result: OptimizeResult;
  swaps: SwapSuggestion[];
  onApplySwap: (swap: SwapSuggestion) => void;
  swapAppliedBanner: string | null;
  onUndoSwap: (() => void) | null;
}

export function RouteAndSwapPanel({
  result,
  swaps,
  onApplySwap,
  swapAppliedBanner,
  onUndoSwap,
}: RouteAndSwapPanelProps) {
  return (
    <>
      {/* 02 / OPTIMAL ROUTES */}
      <ScrollRevealSection id="sec-routes" ariaLabel="02 최적 결제 경로">
        <div className="gogung-panel rounded-2xl p-5 sm:p-7 2xl:p-9">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-mono-label text-[10px] font-bold text-[var(--save-emerald)]">
                02 / OPTIMAL ROUTES
              </p>
              <h2 className="font-serif-kr mt-0.5 text-xl font-bold tracking-tight text-[var(--ink-primary)] sm:text-2xl 2xl:text-[28px]">
                최적 공식 결제 경로
              </h2>
            </div>
            <span className="font-mono-label rounded-full border border-[#A5D1BE] bg-[var(--save-emerald-soft)] px-3 py-1 text-[10px] font-bold text-[var(--save-emerald)] tabular-nums">
              {result.chosenOffers.length}개 경로 조합
            </span>
          </div>

          {result.selectedBrandIds.length === 0 ? (
            <p className="mt-4 rounded-xl bg-[var(--bg-subtle)] p-4 text-sm text-[var(--ink-secondary)]">
              위 01 구독 고르기에서 이용 중인 서비스를 선택하면 가장 싼 공식 경로를 즉시 계산합니다.
            </p>
          ) : (
            <div
              className={`mt-5 border-t border-[var(--border-subtle)] ${
                result.chosenOffers.length >= 2
                  ? 'divide-y divide-[var(--border-subtle)] 2xl:grid 2xl:grid-cols-2 2xl:gap-5 2xl:divide-y-0 2xl:pt-5'
                  : 'divide-y divide-[var(--border-subtle)]'
              }`}
            >
              {result.chosenOffers.map((item) => {
                const coveredNames = item.coveredBrands
                  .map((id) => BRAND_BY_ID[id]?.name ?? id)
                  .join(' + ');
                return (
                  <div
                    key={item.offer.id}
                    className={`gogung-row py-4 transition-all duration-300 first:pt-5 last:pb-1 hover:translate-x-0.5 ${
                      result.chosenOffers.length >= 2
                        ? '2xl:rounded-xl 2xl:border 2xl:border-[var(--border-subtle)] 2xl:bg-white/75 2xl:p-5 2xl:first:pt-5 2xl:last:pb-5'
                        : ''
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-[var(--ink-primary)] px-2 py-0.5 text-[10px] font-bold text-[#F7F3EC]">
                            {item.offer.hubName}
                          </span>
                          {item.offer.hasAds && (
                            <span className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                              · 광고 포함
                            </span>
                          )}
                          {item.offer.requiresContract && (
                            <span className="text-[11px] font-bold text-[var(--warn-amber)]">
                              · 12개월 약정
                            </span>
                          )}
                          {item.offer.requiresAnnual && (
                            <span className="text-[11px] font-bold text-[#14536E]">
                              · 연간 환산
                            </span>
                          )}
                          {item.offer.expiresAt &&
                            item.daysUntilExpiry !== null &&
                            item.daysUntilExpiry <= 7 && (
                              <span className="rounded bg-[var(--stamp-red-soft)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--stamp-red)] tabular-nums">
                                D-{item.daysUntilExpiry} 만료 임박
                              </span>
                            )}
                        </div>
                        <h3 className="mt-1.5 text-base font-extrabold text-[var(--ink-primary)] break-keep 2xl:text-[17px]">
                          {item.offer.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-[var(--ink-secondary)] break-keep 2xl:text-[13px]">
                          포함: {coveredNames}
                          {item.offer.note ? ` · ${item.offer.note}` : ''}
                        </p>
                      </div>
                      <div className="shrink-0 text-right tabular-nums">
                        <div className="font-display text-xl font-bold text-[var(--save-emerald)] sm:text-2xl">
                          월 {item.effectivePriceKrw.toLocaleString('ko-KR')}원
                        </div>
                        {item.appliedVipDiscount && (
                          <div className="text-[11px] font-semibold text-[var(--stamp-red)]">
                            VIP콕 -4,000원
                          </div>
                        )}
                        {item.appliedOwnedDiscountKrw > 0 && (
                          <div className="text-[11px] font-semibold text-[var(--save-emerald)]">
                            보유 -{item.appliedOwnedDiscountKrw.toLocaleString('ko-KR')}원
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)]">
                      <span className="tabular-nums">확인일 {item.offer.checkedAt}</span>
                      <a
                        href={item.offer.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-bold text-[var(--ink-primary)] underline underline-offset-2 transition-colors hover:text-[var(--save-emerald)]"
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
            <div className="mt-4 rounded-xl border border-[#A5D1BE] bg-[var(--save-emerald-soft)] p-3.5 text-xs text-[#0E4D35]">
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

      {/* 03 / SMART SWAP */}
      <ScrollRevealSection id="sec-swap" ariaLabel="03 1클릭 동급 스왑">
        <div
          id="smart-swap-panel"
          className="rounded-2xl border border-[#1E1E1E]/20 bg-[#1C1B19] p-5 text-[#F5F2EC] shadow-[0_14px_34px_-16px_rgba(28,27,25,0.42)] sm:p-7 2xl:p-9"
        >
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="font-mono-label text-[10px] font-bold text-[#F26449]">
                03 / SMART SWAP
              </p>
              <h2 className="font-serif-kr mt-0.5 text-xl font-bold tracking-tight text-[#F5F2EC] sm:text-2xl 2xl:text-[28px]">
                하나만 바꿔도 더 싼 동급 대안
              </h2>
              <p className="mt-1 text-xs text-[var(--studio-muted)] break-keep 2xl:text-sm">
                GenRank 동반언급 그래프와 6개 AI 모델 합의 기반 1클릭 절약 스왑
              </p>
            </div>
            {onUndoSwap && (
              <button
                type="button"
                onClick={onUndoSwap}
                className="tap-target cursor-pointer rounded-lg border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-[#F5F2EC] transition-colors hover:bg-white/20"
              >
                대안 되돌리기
              </button>
            )}
          </div>

          {swapAppliedBanner && (
            <div
              role="status"
              className="animate-gallery-fade mt-4 rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-bold text-emerald-200 2xl:text-sm"
            >
              ✓ {swapAppliedBanner}
            </div>
          )}

          {swaps.length === 0 ? (
            <p className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4 text-xs text-[var(--studio-muted)]">
              {swapAppliedBanner
                ? '현재 조합에서 추가로 더 저렴해지는 동급 대안이 없습니다.'
                : '선택한 구독 내에서 상위 동급 브랜드 교체로 더 아낄 수 있는 조합이 없거나 이미 최저가 구간입니다.'}
            </p>
          ) : (
            <div className="mt-5 space-y-3">
              {swaps.map((swap) => (
                <div
                  key={`${swap.fromBrandId}-${swap.toBrandId}`}
                  className="group flex flex-col gap-3 rounded-xl border border-white/12 bg-[#252320] p-4 transition-all duration-300 hover:border-white/25 sm:flex-row sm:items-center sm:justify-between sm:p-5 2xl:p-6"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-extrabold sm:text-base 2xl:text-lg">
                      <span className="text-[#F5F2EC]">
                        {swap.fromBrandName}{' '}
                        <span className="text-xs font-medium text-[var(--studio-muted)] tabular-nums">
                          (#{swap.fromRank ?? '-'} · AI {swap.fromModelSupport}/{swap.modelCount})
                        </span>
                      </span>
                      <span
                        className="inline-block text-[#F26449] transition-transform duration-300 group-hover:translate-x-0.5"
                        aria-hidden="true"
                      >
                        →
                      </span>
                      <span className="text-[var(--save-emerald-bright)]">
                        {swap.toBrandName}{' '}
                        <span className="text-xs font-medium text-emerald-200/80 tabular-nums">
                          (#{swap.toRank ?? '-'} · AI {swap.toModelSupport}/{swap.modelCount})
                        </span>
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[var(--studio-muted)] break-keep 2xl:text-sm">
                      동반언급 {swap.coMentionAnswers}건 · 열리는 조합:{' '}
                      <strong className="text-[#F5F2EC]">
                        {swap.unlockedOfferName}
                      </strong>
                    </p>
                    <div className="mt-2 flex flex-wrap items-baseline gap-2 tabular-nums">
                      <span className="text-xs text-[var(--studio-muted)] line-through 2xl:text-sm">
                        월 {swap.beforeTotalKrw.toLocaleString('ko-KR')}원
                      </span>
                      <span className="font-display text-xl font-bold text-[#F5F2EC] 2xl:text-2xl">
                        월 {swap.afterTotalKrw.toLocaleString('ko-KR')}원
                      </span>
                      <span className="rounded bg-[#C43A24]/25 px-2 py-0.5 text-[11px] font-bold text-[#FF8F7A] 2xl:text-xs">
                        -{swap.extraSavingsKrw.toLocaleString('ko-KR')}원/월
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplySwap(swap)}
                    className="tap-target w-full shrink-0 cursor-pointer rounded-xl bg-[var(--stamp-red)] px-5 py-2.5 text-sm font-bold text-white transition-all duration-300 hover:translate-y-[-1px] hover:bg-[#D9462E] sm:w-auto 2xl:px-7 2xl:py-3 2xl:text-base"
                  >
                    1클릭 대안 적용
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </ScrollRevealSection>
    </>
  );
}
