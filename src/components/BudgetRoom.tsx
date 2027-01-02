import { useMemo, useState } from 'react';
import { sanitizeAiPlans } from '../engine/aiPlans';
import { recommendByBudget, type BudgetCategory } from '../engine/budgetRecommender';
import { describeOfferLowerTiers } from '../engine/savingsSplit';
import type { AiPlans, CatalogLedger, SnapshotData, UserConstraints } from '../engine/types';
import { buildBrandPath } from '../router';
import { handleNavClick } from './navClick';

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
  { key: 'ai', label: 'AI' },
  { key: 'ott', label: 'OTT' },
  { key: 'music', label: '음악' },
  { key: 'reading', label: '독서' },
];

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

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
      if (!prev.includes(key)) return [...prev, key];
      return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
    });
  };

  const aiLevel = usesHighAi && categories.includes('ai') ? ('high' as const) : undefined;

  const output = useMemo(
    () => recommendByBudget({ budgetKrw, categories, constraints, snapshot, catalog, aiLevel }),
    [budgetKrw, categories, constraints, snapshot, catalog, aiLevel],
  );

  const fallback = output.cheapestFallback;
  const minimumBudgetKrw = fallback
    ? Math.ceil(fallback.result.optimalTotalKrw / 5000) * 5000
    : 25000;

  const renderNames = (brandIds: string[], names: string[]) =>
    brandIds.map((brandId, index) => {
      const href = buildBrandPath(brandId);
      return (
        <span key={brandId}>
          {index > 0 && ' + '}
          <a
            href={href}
            onClick={(e) => handleNavClick(e, href, onNavigate)}
            className="hover:underline hover:underline-offset-4"
          >
            {names[index] ?? brandId}
          </a>
        </span>
      );
    });

  return (
    <section id="budget-room" aria-label="예산 맞추기" className="text-base">
      <div className="section-rule grid gap-x-14 gap-y-7 lg:grid-cols-2">
        <div>
          <label htmlFor="budget-slider" className="flex items-baseline justify-between gap-3">
            <span className="font-semibold">한 달에 쓸 돈</span>
            <span className="font-jua text-3xl tabular-nums">{won(budgetKrw)}</span>
          </label>
          <input
            id="budget-slider"
            type="range"
            min={10000}
            max={Math.max(MAX_BUDGET_KRW, minimumBudgetKrw)}
            step={5000}
            value={budgetKrw}
            onChange={(e) => setBudgetKrw(Number(e.target.value))}
            className="tap-target mt-1 w-full cursor-pointer accent-[#3A2415]"
          />
          <div className="mt-1 flex flex-wrap gap-2">
            {BUDGET_PRESETS.map((amount) => (
              <button
                key={amount}
                type="button"
                aria-pressed={budgetKrw === amount}
                onClick={() => setBudgetKrw(amount)}
                className="chip"
              >
                {amount / 10000}만 원
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          <fieldset>
            <legend className="font-semibold">필요한 분야 (하나씩 골라 드려요)</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={categories.includes(opt.key)}
                  onClick={() => toggleCategory(opt.key)}
                  className="chip"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </fieldset>
          {categories.includes('ai') && (
            <fieldset>
              <legend className="font-semibold">AI 요금제</legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {[
                  { high: false, label: '기본 (월 3만원 안팎)' },
                  { high: true, label: 'Ultra, Pro, Max (월 12만원부터)' },
                ].map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    aria-pressed={usesHighAi === option.high}
                    onClick={() => {
                      setUsesHighAi(option.high);
                      if (option.high) setBudgetKrw((prev) => Math.max(prev, HIGH_AI_BUDGET_KRW));
                    }}
                    className="chip"
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {usesHighAi && (
                <p className="mt-2 text-[15px] text-[#6B4B2E] break-keep">
                  기본보다 5배쯤 더 쓸 수 있는 요금제로 찾아요. 월 30만원 안팎의 가장 비싼 요금제는 홈
                  감자밭에서 고를 수 있어요. GenRank 순위는 요금제가 아니라 서비스를 비교한 거예요.
                </p>
              )}
            </fieldset>
          )}
        </div>
      </div>

      {output.recommendations.length === 0 ? (
        <div className="section-rule mt-8">
          <h2 className="font-serif-kr text-2xl break-keep">
            월 {won(budgetKrw)} 안에는 맞는 조합이 없어요
          </h2>
          {fallback ? (
            <>
              <p className="mt-2 leading-relaxed break-keep">
                가장 싼 조합은 <b>{renderNames(fallback.brandIds, fallback.brandNames)}</b>, 월{' '}
                {won(fallback.result.optimalTotalKrw)}이에요. 예산을 {won(fallback.shortfallKrw)} 더
                잡으면 돼요.
              </p>
              <button
                type="button"
                onClick={() => setBudgetKrw(minimumBudgetKrw)}
                className="btn mt-4"
              >
                예산을 {won(minimumBudgetKrw)}으로 올리기
              </button>
            </>
          ) : (
            <>
              <p className="mt-2">예산을 올리거나 분야를 줄여 보세요.</p>
              <button
                type="button"
                onClick={() => {
                  setBudgetKrw(25000);
                  setUsesHighAi(false);
                  setCategories(['ai', 'ott']);
                }}
                className="btn mt-4"
              >
                예산을 25,000원으로 되돌리기
              </button>
            </>
          )}
        </div>
      ) : (
        <ul className="mt-9 grid gap-x-10 gap-y-9 lg:grid-cols-3">
          {output.recommendations.map((rec) => {
            const lowerTiers = describeOfferLowerTiers(
              rec.result.chosenOffers.map(({ offer }) => offer),
              catalog.brands,
            );
            return (
              <li
                key={`${rec.badge}-${rec.brandIds.join('-')}`}
                className="flex flex-col border-t-2 border-[#3A2415] pt-4"
              >
                <p className="text-[15px] font-semibold text-[#6B4B2E]">{rec.badge}</p>
                <h2 className="font-serif-kr mt-1 text-xl leading-snug break-keep">
                  {renderNames(rec.brandIds, rec.brandNames)}
                </h2>
                <p className="mt-2 tabular-nums">
                  <span className="font-jua text-3xl">월 {won(rec.result.optimalTotalKrw)}</span>{' '}
                  {rec.leftoverKrw > 0 && (
                    <span className="inline-block text-[15px]">{won(rec.leftoverKrw)} 남아요</span>
                  )}
                </p>
                <p className="text-[15px] text-[#6B4B2E]">
                  {rec.avgModelSupport === 6
                    ? 'AI 6개 모두 추천했어요.'
                    : `AI 6개 중 평균 ${rec.avgModelSupport}개가 추천했어요.`}
                  {lowerTiers && ` ${lowerTiers} 요금 기준이에요.`}
                </p>
                <ul className="mt-3 mb-4 space-y-1.5 text-[15px]">
                  {rec.result.chosenOffers.map((chosen) => (
                    <li key={chosen.offer.id} className="flex justify-between gap-3 break-keep">
                      <span>{chosen.offer.name}</span>
                      <span className="shrink-0 tabular-nums">{won(chosen.effectivePriceKrw)}</span>
                    </li>
                  ))}
                </ul>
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
                  className="btn mt-auto"
                >
                  이 조합으로 영수증 보기
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 text-[15px] text-[#6B4B2E] break-keep">
        네이버 멤버십이나 쿠팡 와우를 더하는 편이 싸면 알아서 넣어 계산해요.
      </p>
    </section>
  );
}
