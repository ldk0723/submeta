import { useMemo } from 'react';
import { findHiddenBenefits } from '../engine/hiddenBenefits';
import type { CatalogLedger, UserConstraints } from '../engine/types';
import { buildBrandPath } from '../router';
import { ConditionFields } from './DiscountConditions';
import { MiniPotato } from './MiniPotato';
import { handleNavClick } from './navClick';

interface HiddenBenefitsRoomProps {
  selectedBrandIds: string[];
  constraints: UserConstraints;
  ownedCardIds: string[];
  catalog: CatalogLedger;
  onUpdateConstraints: (patch: Partial<UserConstraints>) => void;
  onToggleOwnedCard: (cardId: string) => void;
  onAddBrand: (brandId: string) => void;
  onNavigate?: (href: string) => void;
}

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

export function HiddenBenefitsRoom({
  selectedBrandIds,
  constraints,
  ownedCardIds,
  catalog,
  onUpdateConstraints,
  onToggleOwnedCard,
  onAddBrand,
  onNavigate,
}: HiddenBenefitsRoomProps) {
  const { opportunities, cardGuides, mvnoGuides } = useMemo(
    () => findHiddenBenefits({ selectedBrandIds, constraints, ownedCardIds, catalog }),
    [selectedBrandIds, constraints, ownedCardIds, catalog],
  );

  return (
    <section id="hidden-benefits-room" aria-label="숨은 혜택 찾기" className="space-y-10 text-base">
      <div className="section-rule">
        <ConditionFields constraints={constraints} onUpdateConstraints={onUpdateConstraints} />
      </div>

      <div className="section-rule">
        <h2 className="font-serif-kr text-2xl break-keep">
          {opportunities.length > 0
            ? `아직 안 담은 구독 ${opportunities.length}개가 더 싸져요`
            : '지금 조건으로 더 싸지는 구독은 없어요'}
        </h2>
        {opportunities.length === 0 ? (
          <p className="mt-2">위에서 통신사나 쓰는 멤버십을 바꿔 보세요.</p>
        ) : (
          <ul className="mt-2 divide-y divide-[#E6D6B8]">
            {opportunities.map((item) => {
              const href = buildBrandPath(item.brandId);
              return (
                <li
                  key={`${item.brandId}-${item.offer.id}`}
                  className="flex flex-wrap items-center gap-x-5 gap-y-2 py-4"
                >
                  <MiniPotato
                    peeledPct={(item.monthlySavingsKrw / Math.max(1, item.directPriceKrw)) * 100}
                    className="w-14 shrink-0 sm:w-20"
                  />
                  <div className="min-w-0 flex-1 basis-[13rem] break-keep">
                    <h3 className="font-semibold">
                      <a
                        href={href}
                        onClick={(e) => handleNavClick(e, href, onNavigate)}
                        className="hover:underline hover:underline-offset-4"
                      >
                        {item.brandName}
                      </a>
                    </h3>
                    <p className="text-[15px]">
                      {item.offer.name}{' '}
                      <a
                        href={item.offer.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`${item.offer.name} 공식 안내`}
                        className="text-link ml-1 text-sm whitespace-nowrap"
                      >
                        공식 안내
                      </a>
                    </p>
                    <p className="text-[15px] text-[#6B4B2E]">
                      {item.reasonTag}
                      {item.lowerTierLabel && `, ${item.lowerTierLabel} 요금제로 바뀌어요`}
                    </p>
                  </div>
                  <p className="shrink-0 tabular-nums sm:text-right">
                    <s className="mr-2 text-sm text-[#80603F] sm:mr-0 sm:block">
                      월 {won(item.directPriceKrw)}
                    </s>
                    <span className="font-jua text-xl">월 {won(item.effectivePriceKrw)}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => onAddBrand(item.brandId)}
                    aria-label={`${item.brandName} 담기`}
                    className="chip ml-auto sm:ml-0"
                  >
                    담기
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="section-rule">
        <h2 className="font-serif-kr text-2xl">카드 할인은 따로 확인하세요</h2>
        <p className="mt-2 max-w-[46em] leading-relaxed break-keep">
          카드 할인은 지난달에 쓴 금액에 따라 달라서 위 계산에 넣지 않았어요. 쓰는 카드를 고르면 그
          카드만 보여 줘요. 조건은 바뀔 수 있으니 신청 전에 카드사에서
          확인하세요.
        </p>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="쓰는 카드">
          {catalog.advisoryCards.map((card) => (
            <button
              key={card.id}
              type="button"
              aria-pressed={ownedCardIds.includes(card.id)}
              onClick={() => onToggleOwnedCard(card.id)}
              className="chip"
            >
              {card.name}
            </button>
          ))}
        </div>
        <ul className="mt-4 divide-y divide-[#E6D6B8]">
          {cardGuides.map((card) => (
            <li key={card.id} className="flex items-baseline justify-between gap-5 py-3">
              <span className="min-w-0 break-keep">
                <b className="font-semibold">{card.name}</b>
                <span className="block text-[15px]">{card.benefitSummary}</span>
                <span className="block text-sm text-[#6B4B2E]">{card.note}</span>
              </span>
              <span className="shrink-0 text-[15px] tabular-nums">
                월 최대 {won(card.monthlyCapKrw)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {mvnoGuides.length > 0 && (
        <div className="section-rule">
          <h2 className="font-serif-kr text-2xl">구독이 들어 있는 알뜰폰 요금제</h2>
          <ul className="mt-2 divide-y divide-[#E6D6B8]">
            {mvnoGuides.map((guide) => (
              <li key={guide.brandId} className="py-3.5 leading-relaxed break-keep">
                <b className="font-semibold">{guide.title}</b>{' '}
                <span className="text-[15px]">{guide.summary}</span>{' '}
                <a
                  href={guide.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`${guide.brandName} 알뜰폰 요금제 공식 안내`}
                  className="text-link text-sm whitespace-nowrap"
                >
                  공식 안내
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
