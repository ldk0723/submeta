import { CARRIER_LABELS } from '../engine/catalog';
import { FoldSection } from './FoldSection';
import type { Carrier, UserConstraints } from '../engine/types';

export interface DiscountConditionsProps {
  constraints: UserConstraints;
  onUpdateConstraints: (patch: Partial<UserConstraints>) => void;
}

const CARRIERS: Carrier[] = ['MVNO', 'SKT', 'KT', 'LGU'];

interface CheckOption {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}

function CheckGroup({ legend, options }: { legend: string; options: CheckOption[] }) {
  return (
    <fieldset>
      <legend className="text-[15px] font-semibold">{legend}</legend>
      <div className="mt-1 grid gap-x-6 sm:grid-cols-2">
        {options.map((option) => (
          <label
            key={option.label}
            className="tap-target flex cursor-pointer items-center gap-2.5 text-base break-keep"
          >
            <input
              type="checkbox"
              checked={option.checked}
              onChange={(e) => option.onChange(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-[#3A2415]"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** 통신사와 할인 조건을 고르는 칸. 홈과 숨은 혜택 찾기가 함께 쓴다. */
export function ConditionFields({ constraints, onUpdateConstraints }: DiscountConditionsProps) {
  const setOwned = (id: string, on: boolean) => {
    const others = constraints.ownedMemberships.filter((m) => m !== id);
    onUpdateConstraints({ ownedMemberships: on ? [...others, id] : others });
  };

  return (
    <div className="space-y-6">
      <div role="group" aria-labelledby="carrier-label">
        <p id="carrier-label" className="text-[15px] font-semibold">
          통신사
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {CARRIERS.map((carrier) => (
            <button
              key={carrier}
              type="button"
              aria-pressed={constraints.carrier === carrier}
              onClick={() =>
                onUpdateConstraints({
                  carrier,
                  uplusVip: carrier === 'LGU' ? constraints.uplusVip : false,
                })
              }
              className="chip"
            >
              {CARRIER_LABELS[carrier]}
            </button>
          ))}
        </div>
      </div>
      <CheckGroup
        legend="이런 결제도 괜찮아요"
        options={[
          {
            label: '광고 있는 요금제',
            checked: constraints.allowAds,
            onChange: (allowAds) => onUpdateConstraints({ allowAds }),
          },
          {
            label: '12개월 약정',
            checked: constraints.allowContract,
            onChange: (allowContract) => onUpdateConstraints({ allowContract }),
          },
          {
            label: '1년치 한 번에 결제',
            checked: constraints.allowAnnual,
            onChange: (allowAnnual) => onUpdateConstraints({ allowAnnual }),
          },
        ]}
      />
      <CheckGroup
        legend="나에게 해당해요"
        options={[
          {
            label: '대학생이에요',
            checked: constraints.isStudent,
            onChange: (isStudent) => onUpdateConstraints({ isStudent }),
          },
          {
            label: '네이버 멤버십을 이미 써요',
            checked: constraints.ownedMemberships.includes('naver-membership'),
            onChange: (on) => setOwned('naver-membership', on),
          },
          {
            label: '쿠팡 와우를 이미 써요',
            checked: constraints.ownedMemberships.includes('coupang-wow'),
            onChange: (on) => setOwned('coupang-wow', on),
          },
          {
            label: '2004~2008년생 (네이버 1년 무료)',
            checked: Boolean(constraints.naverClub),
            onChange: (naverClub) => onUpdateConstraints({ naverClub }),
          },
          ...(constraints.carrier === 'LGU'
            ? [
                {
                  label: 'U+ VIP콕 (4,000원 할인)',
                  checked: Boolean(constraints.uplusVip),
                  onChange: (uplusVip: boolean) => onUpdateConstraints({ uplusVip }),
                },
              ]
            : []),
        ]}
      />
    </div>
  );
}

export function DiscountConditions({ constraints, onUpdateConstraints }: DiscountConditionsProps) {
  const summary = [
    CARRIER_LABELS[constraints.carrier],
    constraints.allowAds ? '광고 있는 요금제도 괜찮아요' : '광고 없는 요금제만',
    constraints.allowContract && '12개월 약정',
    constraints.allowAnnual && '1년치 결제',
    constraints.isStudent && '대학생',
    constraints.naverClub && '네이버 1년 무료',
    constraints.ownedMemberships.length > 0 &&
      `쓰는 멤버십 ${constraints.ownedMemberships.length}개`,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <section id="discount-conditions" className="section-rule scroll-mt-32">
      <FoldSection title="내 할인 조건" summary={summary}>
        <ConditionFields constraints={constraints} onUpdateConstraints={onUpdateConstraints} />
      </FoldSection>
    </section>
  );
}
