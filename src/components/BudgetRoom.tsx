import { useMemo, useState } from 'react';
import {
  recommendByBudget,
  type BudgetCategory,
} from '../engine/budgetRecommender';
import type { CatalogLedger, SnapshotData, UserConstraints } from '../engine/types';

interface BudgetRoomProps {
  constraints: UserConstraints;
  snapshot: SnapshotData | null;
  catalog: CatalogLedger;
  onApplyCombo: (brandIds: string[]) => void;
}

const BUDGET_PRESETS = [15000, 25000, 35000, 50000];
const CATEGORY_OPTIONS: Array<{ key: BudgetCategory; label: string }> = [
  { key: 'ai', label: 'AI 어시스턴트' },
  { key: 'ott', label: 'OTT' },
  { key: 'music', label: '영상·음악' },
  { key: 'reading', label: '독서' },
];

export function BudgetRoom({
  constraints,
  snapshot,
  catalog,
  onApplyCombo,
}: BudgetRoomProps) {
  const [budgetKrw, setBudgetKrw] = useState(25000);
  const [categories, setCategories] = useState<BudgetCategory[]>(['ai', 'ott']);

  const toggleCategory = (key: BudgetCategory) => {
    setCategories((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return [...prev, key];
    });
  };

  const output = useMemo(
    () =>
      recommendByBudget({
        budgetKrw,
        categories,
        constraints,
        snapshot,
        catalog,
      }),
    [budgetKrw, categories, constraints, snapshot, catalog],
  );

  return (
    <section
      id="budget-room"
      aria-label="05 월 예산 맞춤 추천기"
      className="gogung-panel rounded-2xl p-5 sm:p-7 2xl:p-9"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-[#0284C7]">05 · 예산 맞춤 추천</p>
          <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-[#0F172A] sm:text-2xl">
            월 예산 맞춤 가성비 꿀조합
          </h2>
          <p className="mt-1 text-xs text-[#475569] break-keep sm:text-sm">
            현재 통신사·할인 조건을 반영해 예산 안에서 인기·합의가 높은 공식 조합을 찾아줍니다.
          </p>
        </div>
        <span className="rounded-full border border-[#BAE6FD] bg-[#E0F2FE] px-3 py-1 text-xs font-bold text-[#0284C7] tabular-nums">
          월 {budgetKrw.toLocaleString('ko-KR')}원 한도
        </span>
      </div>

      {/* Controls */}
      <div className="mt-6 grid grid-cols-1 gap-5 rounded-xl border border-[#DCE4EE] bg-[#EEF3F9]/75 p-4 sm:p-5 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between text-xs font-bold text-[#0F172A]">
            <label htmlFor="budget-slider">월 예산 설정</label>
            <span className="font-display text-lg text-[#1D4ED8] tabular-nums">
              {budgetKrw.toLocaleString('ko-KR')}원
            </span>
          </div>
          <input
            id="budget-slider"
            type="range"
            min={10000}
            max={60000}
            step={5000}
            value={budgetKrw}
            onChange={(e) => setBudgetKrw(Number(e.target.value))}
            className="mt-3 w-full cursor-pointer accent-[#1D4ED8]"
          />
          <div className="mt-2.5 flex flex-wrap gap-2">
            {BUDGET_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setBudgetKrw(amt)}
                className={`tap-target cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold tabular-nums transition ${
                  budgetKrw === amt
                    ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                    : 'border-[#DCE4EE] bg-white text-[#475569] hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                }`}
              >
                {(amt / 10000).toFixed(amt % 10000 === 0 ? 0 : 1)}만 원
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-bold text-[#0F172A]">
            포함할 분야 (분야당 최대 1개 자동 조합)
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {CATEGORY_OPTIONS.map((opt) => {
              const active = categories.includes(opt.key);
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => toggleCategory(opt.key)}
                  className={`tap-target cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    active
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                      : 'border-[#DCE4EE] bg-white text-[#475569] hover:border-[#1D4ED8]'
                  }`}
                >
                  {active ? '✓ ' : ''}
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-[#64748B]">
            멤버십(네이버 플러스·쿠팡 와우)은 총액이 더 싸질 때 자동으로 결합됩니다.
          </p>
        </div>
      </div>

      {/* Results */}
      {output.recommendations.length === 0 ? (
        <div className="mt-5 rounded-xl border border-[#FECDD3] bg-[#FFF1F2] p-5 text-sm text-[#0F172A]">
          <p className="font-bold text-[#E11D48]">
            월 {budgetKrw.toLocaleString('ko-KR')}원 안에는 선택한 분야 조합이 없습니다.
          </p>
          {output.cheapestFallback && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#475569] break-keep">
                가장 저렴한 공식 조합은{' '}
                <strong className="text-[#0F172A]">
                  {output.cheapestFallback.brandNames.join(' + ')}
                </strong>{' '}
                (월{' '}
                {output.cheapestFallback.result.optimalTotalKrw.toLocaleString('ko-KR')}원, 예산을{' '}
                <strong className="text-[#E11D48]">
                  +{output.cheapestFallback.shortfallKrw.toLocaleString('ko-KR')}원
                </strong>{' '}
                올리면 가능)입니다.
              </p>
              <button
                type="button"
                onClick={() =>
                  setBudgetKrw(
                    Math.min(
                      60000,
                      Math.ceil(output.cheapestFallback!.result.optimalTotalKrw / 5000) *
                        5000,
                    ),
                  )
                }
                className="tap-target cursor-pointer rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-white hover:bg-[#2563EB]"
              >
                가능 예산으로 올리기
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {output.recommendations.map((rec, idx) => (
            <div
              key={`${rec.badge}-${rec.brandIds.join('-')}`}
              className={`flex flex-col justify-between rounded-2xl border p-5 transition ${
                idx === 0
                  ? 'border-[#1D4ED8] bg-[#EFF6FF]/65 shadow-sm'
                  : 'border-[#DCE4EE] bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                      idx === 0
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-[#EEF3F9] text-[#0F172A]'
                    }`}
                  >
                    {rec.badge}
                  </span>
                  <span className="text-xs font-semibold text-[#475569] tabular-nums">
                    AI 평균 {rec.avgModelSupport}/6 지지
                  </span>
                </div>
                <h3 className="mt-3 text-base font-extrabold text-[#0F172A] break-keep">
                  {rec.brandNames.join(' + ')}
                </h3>
                <div className="mt-3 flex items-baseline gap-2 tabular-nums">
                  <span className="font-display text-2xl font-bold text-[#059669]">
                    월 {rec.result.optimalTotalKrw.toLocaleString('ko-KR')}원
                  </span>
                  {rec.leftoverKrw > 0 && (
                    <span className="text-xs font-bold text-[#1D4ED8]">
                      예산 {rec.leftoverKrw.toLocaleString('ko-KR')}원 남음
                    </span>
                  )}
                </div>
                <ul className="mt-3 space-y-1 border-t border-[#DCE4EE] pt-3 text-xs text-[#475569]">
                  {rec.result.chosenOffers.map((o) => (
                    <li key={o.offer.id} className="break-keep">
                      · {o.offer.hubName}: {o.offer.name} (
                      {o.effectivePriceKrw.toLocaleString('ko-KR')}원)
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onApplyCombo(rec.brandIds)}
                className="tap-target mt-5 w-full cursor-pointer rounded-xl bg-[#0F172A] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#1D4ED8]"
              >
                이 조합 적용하고 영수증 보기
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
