import { useMemo, useState, type MouseEvent } from 'react';
import { sanitizeAiPlans } from '../engine/aiPlans';
import {
  recommendByBudget,
  type BudgetCategory,
} from '../engine/budgetRecommender';
import type { AiPlans, CatalogLedger, SnapshotData, UserConstraints } from '../engine/types';
import { buildBrandPath } from '../router';

interface BudgetRoomProps {
  constraints: UserConstraints;
  snapshot: SnapshotData | null;
  catalog: CatalogLedger;
  onApplyCombo: (brandIds: string[], aiPlans?: AiPlans) => void;
  onNavigate?: (href: string) => void;
}

const MAX_BUDGET_KRW = 200000;
/** 상위 AI 요금제에 OTT 하나를 더해도 넉넉한 금액 */
const HIGH_AI_BUDGET_KRW = 150000;
const BUDGET_PRESETS = [15000, 25000, 50000, 100000, 150000, 200000];
const CATEGORY_OPTIONS: Array<{ key: BudgetCategory; label: string }> = [
  { key: 'ai', label: 'AI 어시스턴트' },
  { key: 'ott', label: 'OTT' },
  { key: 'music', label: '음악' },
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
  const startsHigh = Object.values(constraints.aiPlans ?? {}).length > 0;
  const [usesHighAi, setUsesHighAi] = useState(startsHigh);
  const [budgetKrw, setBudgetKrw] = useState(startsHigh ? HIGH_AI_BUDGET_KRW : 25000);
  const [categories, setCategories] = useState<BudgetCategory[]>(['ai', 'ott']);

  const toggleCategory = (key: BudgetCategory) => {
    setCategories((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return [...prev, key];
    });
  };

  const aiLevel = usesHighAi && categories.includes('ai') ? ('high' as const) : undefined;

  const output = useMemo(
    () =>
      recommendByBudget({
        budgetKrw,
        categories,
        constraints,
        snapshot,
        catalog,
        aiLevel,
      }),
    [budgetKrw, categories, constraints, snapshot, catalog, aiLevel],
  );

  const minimumBudgetKrw = output.cheapestFallback
    ? Math.ceil(output.cheapestFallback.result.optimalTotalKrw / 5000) * 5000
    : 25000;
  const sliderMax = Math.max(MAX_BUDGET_KRW, minimumBudgetKrw);

  return (
    <section
      id="budget-room"
      aria-label="월 예산 맞춤 설계"
      className="gogung-panel rounded-2xl p-5 sm:p-7 2xl:p-9"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif-kr mt-1 text-xl font-bold tracking-tight text-[#3A2415] sm:text-2xl">
            월 예산 맞춤 추천 조합
          </h2>
          <p className="mt-1 text-[13px] text-[#6B4B2E] break-keep sm:text-base">
            현재 통신사·할인 조건을 반영해 예산 안에서 모델 지지도가 높은 공식 조합을 계산합니다.
          </p>
        </div>
        <span className="rounded-full bg-[#F1E2C3] px-3 py-1 text-[13px] font-bold text-[#6B4B2E] tabular-nums">
          월 {budgetKrw.toLocaleString('ko-KR')}원 한도
        </span>
      </div>

      {/* Controls */}
      <div className="mt-6 grid grid-cols-1 gap-5 rounded-xl border border-[#E6D6B8] bg-[#F1E2C3] p-4 sm:p-5 lg:grid-cols-2">
        <div>
          <div className="flex items-center justify-between text-[13px] font-bold text-[#3A2415]">
            <label htmlFor="budget-slider">월 예산 설정</label>
            <span className="font-display text-lg text-[#3A2415] tabular-nums">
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
            className="mt-3 w-full cursor-pointer accent-[#3A2415]"
          />
          <div className="mt-2.5 flex min-w-0 max-w-full flex-nowrap gap-1.5 overflow-x-auto no-scrollbar sm:gap-2">
            {BUDGET_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setBudgetKrw(amt)}
                className={`tap-target shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3 py-1.5 text-[13px] font-bold tabular-nums transition sm:px-3.5 ${
                  budgetKrw === amt
                    ? 'border-[#3A2415] bg-[#3A2415] text-[#FCF5E3]'
                    : 'border-[#E6D6B8] bg-[#FFFDF7] text-[#6B4B2E] hover:border-[#80603F] hover:text-[#3A2415]'
                }`}
              >
                {(amt / 10000).toFixed(amt % 10000 === 0 ? 0 : 1)}만 원
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[13px] font-bold text-[#3A2415]">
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
                  className={`tap-target cursor-pointer rounded-xl border px-3 py-2 text-[13px] font-bold transition ${
                    active
                      ? 'border-[#3A2415] bg-[#F1E2C3] text-[#3A2415]'
                      : 'border-[#E6D6B8] bg-[#FFFDF7] text-[#6B4B2E] hover:border-[#80603F] hover:text-[#3A2415]'
                  }`}
                >
                  {active ? '선택 · ' : ''}
                  {opt.label}
                </button>
              );
            })}
          </div>
          {categories.includes('ai') && (
            <fieldset className="mt-4">
              <legend className="text-[13px] font-bold text-[#3A2415]">AI 요금제</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {[
                  { high: false, label: '기본', price: '월 3만원 안팎' },
                  { high: true, label: 'Ultra·Pro·Max', price: '월 12만원부터' },
                ].map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    aria-pressed={usesHighAi === option.high}
                    onClick={() => {
                      setUsesHighAi(option.high);
                      if (option.high) setBudgetKrw((prev) => Math.max(prev, HIGH_AI_BUDGET_KRW));
                    }}
                    className={`tap-target cursor-pointer rounded-xl border px-3 py-2 text-[13px] leading-snug font-bold ${
                      usesHighAi === option.high
                        ? 'border-[#3A2415] bg-[#3A2415] text-[#FCF5E3]'
                        : 'border-[#E6D6B8] bg-[#FFFDF7] text-[#6B4B2E] hover:border-[#80603F] hover:text-[#3A2415]'
                    }`}
                  >
                    {option.label}
                    <span className="block font-medium">{option.price}</span>
                  </button>
                ))}
              </div>
              {usesHighAi && (
                <p className="mt-2 text-[13px] text-[#6B4B2E] break-keep">
                  기본보다 사용량이 약 5배인 요금제로 찾아요. 월 30만원 안팎의 최상위 요금제는 홈
                  감자밭에서 고를 수 있어요. AI 추천 순위는 요금제가 아니라 서비스 기준이에요.
                </p>
              )}
            </fieldset>
          )}
          <p className="mt-2 text-[13px] text-[#6B4B2E]">
            멤버십(네이버 플러스·쿠팡 와우)은 총액이 더 싸질 때 자동으로 결합됩니다.
          </p>
        </div>
      </div>

      {/* Results */}
      {output.recommendations.length === 0 ? (
        <div className="mt-5 rounded-xl border border-[#E9BFAE] bg-[#FBE6DC] p-5 text-sm text-[#3A2415]">
          <p className="font-bold text-[#A9311D]">
            월 {budgetKrw.toLocaleString('ko-KR')}원 안에는 선택한 분야 조합이 없습니다.
          </p>
          {output.cheapestFallback ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-[#6B4B2E] break-keep">
                가장 저렴한 공식 조합은{' '}
                <strong className="text-[#3A2415]">
                  {output.cheapestFallback.brandIds.map((brandId, idx) => {
                    const href = buildBrandPath(brandId);
                    const name = output.cheapestFallback!.brandNames[idx] ?? brandId;
                    return (
                      <span key={brandId}>
                        {idx > 0 ? ' + ' : ''}
                        <a
                          href={href}
                          onClick={(e) => handleNavClick(e, href, onNavigate)}
                          className="underline decoration-[#E6D6B8] underline-offset-2 hover:text-[#80603F]"
                        >
                          {name}
                        </a>
                      </span>
                    );
                  })}
                </strong>{' '}
                (월{' '}
                {output.cheapestFallback.result.optimalTotalKrw.toLocaleString('ko-KR')}원, 예산을{' '}
                <strong className="text-[#A9311D]">
                  +{output.cheapestFallback.shortfallKrw.toLocaleString('ko-KR')}원
                </strong>{' '}
                올리면 가능)입니다.
              </p>
              <button
                type="button"
                onClick={() => setBudgetKrw(minimumBudgetKrw)}
                className="tap-target cursor-pointer rounded-xl bg-[#3A2415] px-4 py-2 text-[13px] font-bold text-[#FCF5E3] transition-colors hover:bg-[#573620]"
              >
                최소 가능 예산({minimumBudgetKrw.toLocaleString('ko-KR')}원)으로 올리기
              </button>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[13px] text-[#6B4B2E]">
                예산을 높이거나 선택 분야 수를 줄여 다시 확인해 주세요.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBudgetKrw(25000);
                  setUsesHighAi(false);
                  setCategories(['ai', 'ott']);
                }}
                className="tap-target cursor-pointer rounded-xl bg-[#3A2415] px-4 py-2 text-[13px] font-bold text-[#FCF5E3] transition-colors hover:bg-[#573620]"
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
                  ? 'border-[#3A2415] bg-[#FFFDF7]'
                  : 'border-[#E6D6B8] bg-[#FFFDF7]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[13px] font-bold ${
                      idx === 0
                        ? 'bg-[#3A2415] text-[#FCF5E3]'
                        : 'bg-[#F1E2C3] text-[#3A2415]'
                    }`}
                  >
                    {rec.badge}
                  </span>
                  <span className="text-[13px] font-semibold text-[#6B4B2E] tabular-nums">
                    AI 평균 {rec.avgModelSupport}/6 지지
                  </span>
                </div>
                <h3 className="mt-3 text-base font-bold text-[#3A2415] break-keep">
                  {rec.brandIds.map((brandId, brandIdx) => {
                    const href = buildBrandPath(brandId);
                    const name = rec.brandNames[brandIdx] ?? brandId;
                    return (
                      <span key={brandId}>
                        {brandIdx > 0 ? ' + ' : ''}
                        <a
                          href={href}
                          onClick={(e) => handleNavClick(e, href, onNavigate)}
                          className="hover:text-[#80603F] hover:underline hover:underline-offset-4"
                        >
                          {name}
                        </a>
                      </span>
                    );
                  })}
                </h3>
                <div className="mt-3 flex items-baseline gap-2 tabular-nums">
                  <span className="font-display text-2xl font-bold text-[#3A2415]">
                    월 {rec.result.optimalTotalKrw.toLocaleString('ko-KR')}원
                  </span>
                  {rec.leftoverKrw > 0 && (
                    <span className="text-[13px] font-semibold text-[#6B4B2E]">
                      예산 {rec.leftoverKrw.toLocaleString('ko-KR')}원 남음
                    </span>
                  )}
                </div>
                <ul className="mt-3 space-y-1 border-t border-[#E6D6B8] pt-3 text-[13px] text-[#6B4B2E]">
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
                onClick={() =>
                  onApplyCombo(
                    rec.brandIds,
                    aiLevel &&
                      sanitizeAiPlans(
                        Object.fromEntries(rec.brandIds.map((id) => [id, aiLevel])),
                        catalog.brands,
                      ),
                  )
                }
                className="tap-target mt-5 w-full cursor-pointer rounded-xl bg-[#3A2415] px-4 py-2.5 text-[13px] font-bold text-[#FCF5E3] transition hover:bg-[#573620]"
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
