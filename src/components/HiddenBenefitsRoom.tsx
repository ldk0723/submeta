import { useMemo } from 'react';
import { findHiddenBenefits } from '../engine/hiddenBenefits';
import type { Carrier, CatalogLedger, UserConstraints } from '../engine/types';

interface HiddenBenefitsRoomProps {
  selectedBrandIds: string[];
  constraints: UserConstraints;
  ownedCardIds: string[];
  catalog: CatalogLedger;
  onUpdateConstraints: (patch: Partial<UserConstraints>) => void;
  onToggleOwnedCard: (cardId: string) => void;
  onAddBrand: (brandId: string) => void;
}

const CARRIERS: Array<{ key: Carrier; label: string }> = [
  { key: 'MVNO', label: '알뜰폰' },
  { key: 'SKT', label: 'SKT' },
  { key: 'KT', label: 'KT' },
  { key: 'LGU', label: 'LG U+' },
];

export function HiddenBenefitsRoom({
  selectedBrandIds,
  constraints,
  ownedCardIds,
  catalog,
  onUpdateConstraints,
  onToggleOwnedCard,
  onAddBrand,
}: HiddenBenefitsRoomProps) {
  const result = useMemo(
    () =>
      findHiddenBenefits({
        selectedBrandIds,
        constraints,
        ownedCardIds,
        catalog,
      }),
    [selectedBrandIds, constraints, ownedCardIds, catalog],
  );

  const toggleMembership = (id: string) => {
    const exists = constraints.ownedMemberships.includes(id);
    onUpdateConstraints({
      ownedMemberships: exists
        ? constraints.ownedMemberships.filter((m) => m !== id)
        : [...constraints.ownedMemberships, id],
    });
  };

  return (
    <section
      id="hidden-benefits-room"
      aria-label="06 숨은 혜택 역추천"
      className="gogung-panel rounded-2xl p-5 sm:p-7 2xl:p-9"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-[#146B4A]">06 · 숨은 혜택 역추천</p>
          <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-[#1C1B19] sm:text-2xl">
            내 조건으로 바로 아낄 수 있는 구독
          </h2>
          <p className="mt-1 text-xs text-[#59534B] break-keep sm:text-sm">
            이미 보유한 통신사·멤버십·대학생 조건으로 할인되는 미선택 구독을 절약액 순으로 정리했습니다.
          </p>
        </div>
        <span className="rounded-full border border-[#A5D1BE] bg-[#E6F3ED] px-3 py-1 text-xs font-bold text-[#146B4A] tabular-nums">
          {result.opportunities.length}개 혜택 발견
        </span>
      </div>

      {/* Interactive Eligibility Controls */}
      <div className="mt-6 space-y-4 rounded-xl border border-[#DCD5C9] bg-[#F5F1EA]/75 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-bold text-[#1C1B19]">통신사</span>
          {CARRIERS.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => onUpdateConstraints({ carrier: c.key })}
              className={`tap-target cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                constraints.carrier === c.key
                  ? 'border-[#1C1B19] bg-[#1C1B19] text-white'
                  : 'border-[#DCD5C9] bg-white text-[#59534B] hover:border-[#C43A24]'
              }`}
            >
              {c.label}
            </button>
          ))}
          {constraints.carrier === 'LGU' && (
            <button
              type="button"
              onClick={() => onUpdateConstraints({ uplusVip: !constraints.uplusVip })}
              className={`tap-target cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                constraints.uplusVip
                  ? 'border-[#C43A24] bg-[#FAEAE7] text-[#C43A24]'
                  : 'border-[#DCD5C9] bg-white text-[#59534B]'
              }`}
            >
              {constraints.uplusVip ? '✓ U+ VIP콕' : 'U+ VIP콕'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-xs font-bold text-[#1C1B19]">보유 혜택</span>
          <button
            type="button"
            onClick={() => toggleMembership('naver-membership')}
            className={`tap-target cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              constraints.ownedMemberships.includes('naver-membership')
                ? 'border-[#146B4A] bg-[#E6F3ED] text-[#146B4A]'
                : 'border-[#DCD5C9] bg-white text-[#59534B]'
            }`}
          >
            {constraints.ownedMemberships.includes('naver-membership') ? '✓ ' : ''}
            네이버 플러스
          </button>
          <button
            type="button"
            onClick={() => toggleMembership('coupang-wow')}
            className={`tap-target cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              constraints.ownedMemberships.includes('coupang-wow')
                ? 'border-[#146B4A] bg-[#E6F3ED] text-[#146B4A]'
                : 'border-[#DCD5C9] bg-white text-[#59534B]'
            }`}
          >
            {constraints.ownedMemberships.includes('coupang-wow') ? '✓ ' : ''}
            쿠팡 와우
          </button>
          <button
            type="button"
            onClick={() => onUpdateConstraints({ isStudent: !constraints.isStudent })}
            className={`tap-target cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              constraints.isStudent
                ? 'border-[#C43A24] bg-[#FAEAE7] text-[#C43A24]'
                : 'border-[#DCD5C9] bg-white text-[#59534B]'
            }`}
          >
            {constraints.isStudent ? '✓ ' : ''}
            대학생
          </button>
        </div>

        <div>
          <p className="mb-2 text-xs font-bold text-[#1C1B19]">
            보유 카드 선택 (추가 절감 참고용)
          </p>
          <div className="flex flex-wrap gap-2">
            {catalog.advisoryCards.map((card) => {
              const owned = ownedCardIds.includes(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onToggleOwnedCard(card.id)}
                  className={`tap-target cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    owned
                      ? 'border-[#C43A24] bg-[#FAEAE7] text-[#C43A24]'
                      : 'border-[#DCD5C9] bg-white text-[#59534B] hover:border-[#C43A24]'
                  }`}
                >
                  {owned ? '✓ ' : ''}
                  {card.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section 1: Concrete KRW-sorted opportunities */}
      <div className="mt-6">
        <h3 className="text-sm font-extrabold text-[#1C1B19]">
          지금 바로 아낄 수 있는 숨은 구독
        </h3>
        {result.opportunities.length === 0 ? (
          <p className="mt-3 rounded-xl bg-[#F5F1EA] p-4 text-xs text-[#59534B]">
            현재 조건에서 아직 담지 않은 추가 할인 구독이 없습니다. 보유 멤버십이나 통신사 조건을 바꿔 확인해 보세요.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {result.opportunities.map((item) => (
              <div
                key={`${item.brandId}-${item.offer.id}`}
                className="flex flex-col justify-between rounded-xl border border-[#DCD5C9] bg-white p-4 transition hover:border-[#146B4A]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#E6F3ED] px-2.5 py-0.5 text-[11px] font-bold text-[#146B4A]">
                      {item.reasonTag}
                    </span>
                    <span className="text-xs font-bold text-[#C43A24] tabular-nums">
                      -{item.monthlySavingsKrw.toLocaleString('ko-KR')}원/월
                    </span>
                  </div>
                  <h4 className="mt-2 text-base font-extrabold text-[#1C1B19]">
                    {item.brandName}
                  </h4>
                  <p className="mt-0.5 text-xs text-[#59534B] break-keep">
                    {item.offer.hubName} · {item.offer.name}
                  </p>
                  <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                    <span className="text-xs text-[#6E6E6E] line-through">
                      {item.directPriceKrw.toLocaleString('ko-KR')}원
                    </span>
                    <span className="font-display text-xl font-bold text-[#146B4A]">
                      월 {item.effectivePriceKrw.toLocaleString('ko-KR')}원
                    </span>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2">
                  <a
                    href={item.offer.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-semibold text-[#59534B] underline underline-offset-2 hover:text-[#C43A24]"
                  >
                    공식 안내 ↗
                  </a>
                  <button
                    type="button"
                    onClick={() => onAddBrand(item.brandId)}
                    className="tap-target cursor-pointer rounded-xl bg-[#146B4A] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0E4D35]"
                  >
                    내 구독에 담기
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 2: Separate non-numeric reference guides */}
      <div className="mt-8 border-t border-[#DCD5C9] pt-6">
        <h3 className="text-sm font-extrabold text-[#1C1B19]">
          참고 · 추가 절감 가이드 (최적화 총액 별도)
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {result.cardGuides.map((card) => (
            <div
              key={card.id}
              className="rounded-xl border border-[#DCD5C9] bg-[#F7F3EC] p-4 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-[#1C1B19]">{card.name}</span>
                <span className="font-bold text-[#C43A24] tabular-nums">
                  월 최대 {card.monthlyCapKrw.toLocaleString('ko-KR')}원
                </span>
              </div>
              <p className="mt-1.5 text-[#59534B] break-keep">{card.benefitSummary}</p>
              <p className="mt-1 text-[11px] text-[#6E6E6E]">{card.note}</p>
            </div>
          ))}
          {result.mvnoGuides.map((guide) => (
            <div
              key={guide.brandId}
              className="rounded-xl border border-[#A5D1BE] bg-[#E6F3ED]/60 p-4 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-[#1C1B19]">{guide.title}</span>
                <a
                  href={guide.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-bold text-[#146B4A] underline"
                >
                  안내 ↗
                </a>
              </div>
              <p className="mt-1.5 text-[#59534B] break-keep">{guide.summary}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
