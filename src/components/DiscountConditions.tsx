import { CARRIER_LABELS } from '../engine/catalog';
import { FoldSection } from './FoldSection';
import type { Carrier, UserConstraints } from '../engine/types';

export interface DiscountConditionsProps {
  constraints: UserConstraints;
  onUpdateConstraints: (patch: Partial<UserConstraints>) => void;
}

const CARRIERS: Carrier[] = ['MVNO', 'SKT', 'KT', 'LGU'];

export function DiscountConditions({
  constraints,
  onUpdateConstraints,
}: DiscountConditionsProps) {
  const carrierIdx = Math.max(0, CARRIERS.indexOf(constraints.carrier));

  const toggleOwned = (id: string) => {
    const exists = constraints.ownedMemberships.includes(id);
    onUpdateConstraints({
      ownedMemberships: exists
        ? constraints.ownedMemberships.filter((m) => m !== id)
        : [...constraints.ownedMemberships, id],
    });
  };

  const summary = [
    CARRIER_LABELS[constraints.carrier],
    constraints.allowAds ? '광고형 허용' : '광고 없이',
    constraints.allowContract && '12개월 약정',
    constraints.allowAnnual && '연간 결제',
    constraints.isStudent && '대학생',
    constraints.naverClub && '네이버 1년 무료',
    constraints.ownedMemberships.length > 0 &&
      `보유 멤버십 ${constraints.ownedMemberships.length}개`,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <section id="discount-conditions" className="gogung-panel scroll-mt-32 rounded-2xl p-5 sm:p-7">
      <FoldSection title="내 할인 조건" summary={summary}>
        <div className="space-y-3 2xl:grid 2xl:grid-cols-[1.15fr_1.45fr_0.9fr] 2xl:items-start 2xl:gap-6 2xl:space-y-0">
          {/* Equal-width 4-segment Carrier Control with Sliding Charcoal Thumb */}
          <div>
            <span className="mb-1.5 block text-[13px] font-bold text-[var(--ink-secondary)]">
              통신사
            </span>
            <div className="relative grid grid-cols-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-lg bg-[var(--ink-primary)] shadow-sm transition-transform duration-300"
                style={{
                  width: 'calc((100% - 8px) / 4)',
                  transform: `translateX(${carrierIdx * 100}%)`,
                  transitionTimingFunction: 'var(--ease-gogung)',
                }}
              />
              {CARRIERS.map((c) => {
                const active = constraints.carrier === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onUpdateConstraints({
                        carrier: c,
                        uplusVip: c === 'LGU' ? constraints.uplusVip : false,
                      })
                    }
                    className={`tap-target relative z-10 cursor-pointer whitespace-nowrap rounded-lg text-[13px] font-bold transition-colors sm:text-sm ${
                      active
                        ? 'text-[#FCF5E3]'
                        : 'text-[var(--ink-primary)] hover:text-[#000000]'
                    }`}
                  >
                    {CARRIER_LABELS[c]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Conditions Toggle Grid */}
          <div>
            <span className="mb-1.5 hidden text-[13px] font-bold text-[var(--ink-secondary)] 2xl:block">
              할인 조건
            </span>
            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] font-semibold transition-colors hover:border-[var(--ink-primary)] sm:text-[13px]">
            <input
              type="checkbox"
              checked={constraints.allowAds}
              onChange={(e) =>
                onUpdateConstraints({ allowAds: e.target.checked })
              }
              className="h-4 w-4 shrink-0 accent-[#3A2415]"
            />
            광고형 허용
          </label>
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] font-semibold transition-colors hover:border-[var(--ink-primary)] sm:text-[13px]">
            <input
              type="checkbox"
              checked={constraints.allowContract}
              onChange={(e) =>
                onUpdateConstraints({ allowContract: e.target.checked })
              }
              className="h-4 w-4 shrink-0 accent-[#3A2415]"
            />
            12개월 약정
          </label>
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] font-semibold transition-colors hover:border-[var(--ink-primary)] sm:text-[13px]">
            <input
              type="checkbox"
              checked={constraints.allowAnnual}
              onChange={(e) =>
                onUpdateConstraints({ allowAnnual: e.target.checked })
              }
              className="h-4 w-4 shrink-0 accent-[#3A2415]"
            />
            연간 결제
          </label>
          <label className="tap-target inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] font-semibold transition-colors hover:border-[var(--ink-primary)] sm:text-[13px]">
            <input
              type="checkbox"
              checked={constraints.isStudent}
              onChange={(e) =>
                onUpdateConstraints({ isStudent: e.target.checked })
              }
              className="h-4 w-4 shrink-0 accent-[#3A2415]"
            />
            대학생 인증
          </label>
          <label className="tap-target col-span-2 inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] font-semibold transition-colors hover:border-[var(--ink-primary)] sm:text-[13px]">
            <input
              type="checkbox"
              checked={Boolean(constraints.naverClub)}
              onChange={(e) =>
                onUpdateConstraints({ naverClub: e.target.checked })
              }
              className="h-4 w-4 shrink-0 accent-[#3A2415]"
            />
            2004~2008년생 네이버 1년 무료
          </label>
          {constraints.carrier === 'LGU' && (
            <label className="tap-target col-span-2 inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[#CDB48F] bg-[#F1E2C3] px-3 py-1.5 text-[13px] font-bold text-[#3A2415]">
              <input
                type="checkbox"
                checked={Boolean(constraints.uplusVip)}
                onChange={(e) =>
                  onUpdateConstraints({ uplusVip: e.target.checked })
                }
                className="h-4 w-4 shrink-0 accent-[#3A2415]"
              />
              U+ VIP콕 (-4,000원)
            </label>
          )}
            </div>
          </div>

          {/* Owned Memberships (clean block label + 2-col row) */}
          <div>
            <span className="mb-1.5 block text-[13px] font-bold text-[var(--ink-secondary)]">
              이미 쓰는 멤버십
            </span>
            <div className="grid grid-cols-2 gap-2">
              <label className="tap-target inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] font-semibold transition-colors hover:border-[var(--ink-primary)] sm:text-[13px]">
                <input
                  type="checkbox"
                  checked={constraints.ownedMemberships.includes('naver-membership')}
                  onChange={() => toggleOwned('naver-membership')}
                  className="h-4 w-4 shrink-0 accent-[#3A2415]"
                />
                네이버 멤버십
              </label>
              <label className="tap-target inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-1.5 text-[13px] font-semibold transition-colors hover:border-[var(--ink-primary)] sm:text-[13px]">
                <input
                  type="checkbox"
                  checked={constraints.ownedMemberships.includes('coupang-wow')}
                  onChange={() => toggleOwned('coupang-wow')}
                  className="h-4 w-4 shrink-0 accent-[#3A2415]"
                />
                쿠팡 와우
              </label>
            </div>
          </div>
        </div>
      </FoldSection>
    </section>
  );
}
