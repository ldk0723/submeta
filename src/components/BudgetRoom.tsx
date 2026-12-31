import { useMemo, useState, type MouseEvent } from 'react';
import {
  recommendByBudget,
  type BudgetCategory,
} from '../engine/budgetRecommender';
import type { CatalogLedger, SnapshotData, UserConstraints } from '../engine/types';
import { buildBrandPath } from '../router';

interface BudgetRoomProps {
  constraints: UserConstraints;
  snapshot: SnapshotData | null;
  catalog: CatalogLedger;
  onApplyCombo: (brandIds: string[]) => void;
  onNavigate?: (href: string) => void;
}

const BUDGET_PRESETS = [15000, 25000, 35000, 50000];
const CATEGORY_OPTIONS: Array<{ key: BudgetCategory; label: string }> = [
  { key: 'ai', label: 'AI 어시스턴트' },
  { key: 'ott', label: 'OTT' },
  { key: 'music', label: '영상·음악' },
  { key: 'reading', label: '독서' },
];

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

export function BudgetRoom({
  constraints,
  snapshot,
  catalog,
  onApplyCombo,
  onNavigate,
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

  const minimumBudgetKrw = output.cheapestFallback
    ? Math.ceil(output.cheapestFallback.result.optimalTotalKrw / 5000) * 5000
    : 25000;
  const sliderMax = Math.max(60000, minimumBudgetKrw);

  return (
    <section
      id="budget-room"
      aria-label="월 예산 맞춤 설계"
      className="gogung-panel rounded-2xl p-5 sm:p-7 2xl:p-9"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono-label text-[10px] font-bold text-[#14536E]">
            TOOL 01 / BUDGET
          </p>
          <h2 className="font-serif-kr mt-1 text-xl font-bold tracking-tight text-[#191715] sm:text-2xl">
            월 예산 맞춤 추천 조합
          </h2>
          <p className="mt-1 text-xs text-[#59534B] break-keep sm:text-sm">
            현재 통신사·할인 조건을 반영해 예산 안에서 모델 지지도가 높은 공식 조합을 계산합니다.
          </p>
        </div>
        <span className="rounded-full border border-[#B4D4E0] bg-[#EAF1F4] px-3 py-1 text-xs font-bold text-[#14536E] tabular-nums">
          월 {budgetKrw.toLocaleString('ko-KR')}원 한도
        </span>
      </div>

      {/* Controls */}
      <div className="mt-6 grid grid-cols-1 gap-5 rounded-xl border border-[#DCD5C9] bg-[#EFECE7] p-4 sm:p-5 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between text-xs font-bold text-[#191715]">
            <label htmlFor="budget-slider">월 예산 설정</label>
            <span className="font-display text-lg text-[#A9311D] tabular-nums">
              {budgetKrw.toLocaleString('ko-KR')}원
            </span>
          </div>
          <input
            id="budget-slider"
            type="range"
            min={10000}
            max={sliderMax}
            step={5000}
            value={budgetKrw}
            onChange={(e) => setBudgetKrw(Number(e.target.value))}
            className="mt-3 w-full cursor-pointer accent-[#C43A24]"
          />
          <div className="mt-2.5 flex min-w-0 max-w-full flex-nowrap gap-1.5 overflow-x-auto no-scrollbar sm:gap-2">
            {BUDGET_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setBudgetKrw(amt)}
                className={`tap-target shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold tabular-nums transition sm:px-3.5 ${
                  budgetKrw === amt
                    ? 'border-[#C43A24] bg-[#C43A24] text-white'
                    : 'border-[#DCD5C9] bg-white text-[#59534B] hover:border-[#191715] hover:text-[#191715]'
                }`}
              >
                {(amt / 10000).toFixed(amt % 10000 === 0 ? 0 : 1)}만 원
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-xs font-bold text-[#191715]">
            포함할 분야 (분야당 최대 1개 자동 조합)
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {CATEGORY_OPTIONS.map((opt) => {
              const active = categories.includes(opt.key);
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleCategory(opt.key)}
                  className={`tap-target cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition ${
                    active
                      ? 'border-[#C43A24] bg-[#FAEAE7] text-[#8C2818]'
                      : 'border-[#DCD5C9] bg-white text-[#59534B] hover:border-[#191715] hover:text-[#191715]'
                  }`}
                >
                  {active ? '선택 · ' : ''}
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-[#59534B]">
            멤버십(네이버 플러스·쿠팡 와우)은 총액이 더 싸질 때 자동으로 결합됩니다.
          </p>
        </div>
      </div>

      {/* Results */}
      {output.recommendations.length === 0 ? (
        <div className="mt-5 rounded-xl border border-[#E5B0A8] bg-[#FAEAE7] p-5 text-sm text-[#191715]">
          <p className="font-bold text-[#8C2818]">
            월 {budgetKrw.toLocaleString('ko-KR')}원 안에는 선택한 분야 조합이 없습니다.
          </p>
          {output.cheapestFallback ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#59534B] break-keep">
                가장 저렴한 공식 조합은{' '}
                <strong className="text-[#191715]">
                  {output.cheapestFallback.brandIds.map((brandId, idx) => {
                    const href = buildBrandPath(brandId);
                    const name = output.cheapestFallback!.brandNames[idx] ?? brandId;
                    return (
                      <span key={brandId}>
                        {idx > 0 ? ' + ' : ''}
                        <a
                          href={href}
                          onClick={(e) => handleNavClick(e, href, onNavigate)}
                          className="underline decoration-[#DCD5C9] underline-offset-2 hover:text-[#A9311D]"
                        >
                          {name}
                        </a>
                      </span>
                    );
                  })}
                </strong>{' '}
                (월{' '}
                {output.cheapestFallback.result.optimalTotalKrw.toLocaleString('ko-KR')}원, 예산을{' '}
                <strong className="text-[#8C2818]">
                  +{output.cheapestFallback.shortfallKrw.toLocaleString('ko-KR')}원
                </strong>{' '}
                올리면 가능)입니다.
              </p>
              <button
                type="button"
                onClick={() => setBudgetKrw(minimumBudgetKrw)}
                className="tap-target cursor-pointer rounded-xl bg-[#C43A24] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#A9311D]"
              >
                최소 가능 예산({minimumBudgetKrw.toLocaleString('ko-KR')}원)으로 올리기
              </button>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#59534B]">
                예산을 높이거나 선택 분야 수를 줄여 다시 확인해 주세요.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBudgetKrw(25000);
                  setCategories(['ai', 'ott']);
                }}
                className="tap-target cursor-pointer rounded-xl bg-[#191715] px-4 py-2 text-xs font-bold text-[#F7F3EC] transition-colors hover:bg-[#C43A24]"
              >
                기본 예산(25,000원)으로 복구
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
                  ? 'border-[#C43A24] bg-[#FAEAE7]'
                  : 'border-[#DCD5C9] bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                      idx === 0
                        ? 'bg-[#C43A24] text-white'
                        : 'bg-[#EFECE7] text-[#191715]'
                    }`}
                  >
                    {rec.badge}
                  </span>
                  <span className="text-xs font-semibold text-[#59534B] tabular-nums">
                    AI 평균 {rec.avgModelSupport}/6 지지
                  </span>
                </div>
                <h3 className="mt-3 text-base font-extrabold text-[#191715] break-keep">
                  {rec.brandIds.map((brandId, brandIdx) => {
                    const href = buildBrandPath(brandId);
                    const name = rec.brandNames[brandIdx] ?? brandId;
                    return (
                      <span key={brandId}>
                        {brandIdx > 0 ? ' + ' : ''}
                        <a
                          href={href}
                          onClick={(e) => handleNavClick(e, href, onNavigate)}
                          className="hover:text-[#A9311D] hover:underline hover:underline-offset-4"
                        >
                          {name}
                        </a>
                      </span>
                    );
                  })}
                </h3>
                <div className="mt-3 flex items-baseline gap-2 tabular-nums">
                  <span className="font-display text-2xl font-bold text-[#146B4A]">
                    월 {rec.result.optimalTotalKrw.toLocaleString('ko-KR')}원
                  </span>
                  {rec.leftoverKrw > 0 && (
                    <span className="text-xs font-bold text-[#8C2818]">
                      예산 {rec.leftoverKrw.toLocaleString('ko-KR')}원 남음
                    </span>
                  )}
                </div>
                <ul className="mt-3 space-y-1 border-t border-[#DCD5C9] pt-3 text-xs text-[#59534B]">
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
                className="tap-target mt-5 w-full cursor-pointer rounded-xl bg-[#191715] px-4 py-2.5 text-xs font-bold text-[#F7F3EC] transition hover:bg-[#C43A24]"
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
