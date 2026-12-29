import { BRAND_BY_ID } from '../engine/catalog';
import type { OptimizeResult, SwapSuggestion } from '../engine/types';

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
    <section className="space-y-4">
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[var(--ink-primary)]">
            ② 최적 공식 결제 경로
          </h2>
          <span className="rounded-full bg-[var(--save-emerald-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--save-emerald)] tabular-nums">
            {result.chosenOffers.length}개 경로 조합
          </span>
        </div>

        {result.selectedBrandIds.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--ink-secondary)]">
            위에서 구독 중인 서비스를 하나 이상 선택하면 가장 싼 공식 경로를 바로 계산합니다.
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {result.chosenOffers.map((item) => {
              const coveredNames = item.coveredBrands
                .map((id) => BRAND_BY_ID[id]?.name ?? id)
                .join(' + ');
              return (
                <div
                  key={item.offer.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-paper)] p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-[var(--ink-primary)] px-2 py-0.5 text-[11px] font-bold text-[#F7F3EC]">
                          {item.offer.hubName}
                        </span>
                        {item.offer.hasAds && (
                          <span className="rounded border border-[#D7CEC0] bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                            광고 포함
                          </span>
                        )}
                        {item.offer.requiresContract && (
                          <span className="rounded border border-[#E5C18A] bg-[var(--warn-amber-soft)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--warn-amber)]">
                            12개월 약정
                          </span>
                        )}
                        {item.offer.requiresAnnual && (
                          <span className="rounded border border-[#B4D4E0] bg-[#EBF4F8] px-1.5 py-0.5 text-[11px] font-semibold text-[#14536E]">
                            연간 환산
                          </span>
                        )}
                        {item.offer.expiresAt &&
                          item.daysUntilExpiry !== null &&
                          item.daysUntilExpiry <= 7 && (
                            <span className="rounded border border-[var(--stamp-red)] bg-[var(--stamp-red-soft)] px-1.5 py-0.5 text-[11px] font-bold text-[var(--stamp-red)] tabular-nums">
                              D-{item.daysUntilExpiry} 만료 임박
                            </span>
                          )}
                      </div>
                      <h3 className="mt-1.5 text-sm font-extrabold text-[var(--ink-primary)]">
                        {item.offer.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                        포함: {coveredNames}
                        {item.offer.note ? ` · ${item.offer.note}` : ''}
                      </p>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <div className="text-lg font-extrabold text-[var(--save-emerald)]">
                        월 {item.effectivePriceKrw.toLocaleString('ko-KR')}원
                      </div>
                      {item.appliedVipDiscount && (
                        <div className="text-[11px] font-semibold text-[var(--stamp-red)]">
                          VIP콕 -4,000원 반영
                        </div>
                      )}
                      {item.appliedOwnedDiscountKrw > 0 && (
                        <div className="text-[11px] font-semibold text-[var(--save-emerald)]">
                          보유 멤버십 -{item.appliedOwnedDiscountKrw.toLocaleString('ko-KR')}원
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                    <span>확인일: {item.offer.checkedAt}</span>
                    <a
                      href={item.offer.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-[var(--ink-primary)] underline"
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
          <div className="mt-3 rounded-lg border border-[#A5D1BE] bg-[var(--save-emerald-soft)] p-3 text-sm text-[#0E4D35]">
            <div className="font-bold">
              추가 절약 팁: {result.youtubeLiteTip.via} (월{' '}
              {result.youtubeLiteTip.suggestedPriceKrw.toLocaleString('ko-KR')}원)
            </div>
            <p className="mt-0.5 text-xs leading-relaxed">
              {result.youtubeLiteTip.reason} (정가 대비 월{' '}
              {result.youtubeLiteTip.monthlySavingsKrw.toLocaleString('ko-KR')}원 추가 절감)
            </p>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-[var(--ink-primary)]">
              ★ 하나만 바꿔도 더 싼 동급 대안
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              GenRank 동반언급 그래프와 6개 AI 모델 지지 데이터를 기반으로 찾은 공식 절약 스왑
            </p>
          </div>
          {onUndoSwap && (
            <button
              type="button"
              onClick={onUndoSwap}
              className="tap-target cursor-pointer rounded-md border border-[var(--border-subtle)] bg-[var(--bg-paper)] px-3 py-1 text-xs font-bold text-[var(--ink-primary)]"
            >
              대안 되돌리기
            </button>
          )}
        </div>

        {swapAppliedBanner && (
          <div
            role="status"
            className="mt-3 rounded-md border border-[#A5D1BE] bg-[var(--save-emerald-soft)] px-3 py-2 text-sm font-semibold text-[var(--save-emerald)]"
          >
            ✓ {swapAppliedBanner}
          </div>
        )}

        {swaps.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--ink-secondary)]">
            {swapAppliedBanner
              ? '현재 조합에서 추가로 더 저렴해지는 동급 대안이 없습니다.'
              : '선택한 구독 내에서 상위 동급 브랜드 교체로 더 아낄 수 있는 조합이 없거나 이미 최저가 구간입니다.'}
          </p>
        ) : (
          <div className="mt-3 space-y-2.5">
            {swaps.map((swap) => (
              <div
                key={`${swap.fromBrandId}-${swap.toBrandId}`}
                className="flex flex-col gap-3 rounded-lg border border-[var(--stamp-red)]/40 bg-[#FFF8F6] p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-sm font-extrabold text-[var(--ink-primary)]">
                    <span>
                      {swap.fromBrandName} (#{swap.fromRank ?? '-'} · AI{' '}
                      {swap.fromModelSupport}/{swap.modelCount})
                    </span>
                    <span className="text-[var(--stamp-red)]" aria-hidden="true">
                      →
                    </span>
                    <span className="text-[var(--save-emerald)]">
                      {swap.toBrandName} (#{swap.toRank ?? '-'} · AI{' '}
                      {swap.toModelSupport}/{swap.modelCount})
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                    동반언급 {swap.coMentionAnswers}건 · 열리는 조합:{' '}
                    <strong className="text-[var(--ink-primary)]">
                      {swap.unlockedOfferName}
                    </strong>
                  </p>
                  <div className="mt-1 text-xs font-bold tabular-nums text-[var(--stamp-red)]">
                    월 {swap.beforeTotalKrw.toLocaleString('ko-KR')}원 →{' '}
                    {swap.afterTotalKrw.toLocaleString('ko-KR')}원 (-
                    {swap.extraSavingsKrw.toLocaleString('ko-KR')}원/월)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onApplySwap(swap)}
                  className="tap-target shrink-0 cursor-pointer rounded-md bg-[var(--stamp-red)] px-4 py-2 text-sm font-bold text-white transition-opacity hover:opacity-90"
                >
                  1클릭 대안 적용
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
