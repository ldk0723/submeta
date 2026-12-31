import { useMemo, type MouseEvent } from 'react';
import { findHiddenBenefits } from '../engine/hiddenBenefits';
import type { Carrier, CatalogLedger, UserConstraints } from '../engine/types';
import { buildBrandPath } from '../router';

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

const CARRIERS: Array<{ key: Carrier; label: string }> = [
  { key: 'MVNO', label: '알뜰폰' },
  { key: 'SKT', label: 'SKT' },
  { key: 'KT', label: 'KT' },
  { key: 'LGU', label: 'LG U+' },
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
      aria-label="숨은 혜택 찾기"
      className="gogung-panel rounded-2xl p-5 sm:p-7 2xl:p-9"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono-label text-[10px] font-bold text-[#146B4A]">
            TOOL 02 / HIDDEN BENEFITS
          </p>
          <h2 className="font-serif-kr mt-1 text-xl font-bold tracking-tight text-[#191715] sm:text-2xl">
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
      <div className="mt-6 space-y-4 rounded-xl border border-[#DCD5C9] bg-[#EFECE7] p-4 sm:p-5">
        <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar sm:gap-2">
          <span className="mr-1 shrink-0 whitespace-nowrap text-xs font-bold text-[#191715]">
            통신사
          </span>
          {CARRIERS.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={constraints.carrier === c.key}
              onClick={() => onUpdateConstraints({ carrier: c.key })}
              className={`tap-target shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                constraints.carrier === c.key
                  ? 'border-[#191715] bg-[#191715] text-[#F7F3EC]'
                  : 'border-[#DCD5C9] bg-white text-[#59534B] hover:border-[#191715] hover:text-[#191715]'
              }`}
            >
              {c.label}
            </button>
          ))}
          {constraints.carrier === 'LGU' && (
            <button
              type="button"
              aria-pressed={Boolean(constraints.uplusVip)}
              onClick={() => onUpdateConstraints({ uplusVip: !constraints.uplusVip })}
              className={`tap-target shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                constraints.uplusVip
                  ? 'border-[#C43A24] bg-[#FAEAE7] text-[#8C2818]'
                  : 'border-[#DCD5C9] bg-white text-[#59534B]'
              }`}
            >
              {constraints.uplusVip ? '선택 · U+ VIP콕' : 'U+ VIP콕'}
            </button>
          )}
        </div>

        <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar sm:gap-2">
          <span className="mr-1 shrink-0 whitespace-nowrap text-xs font-bold text-[#191715]">
            보유 혜택
          </span>
          <button
            type="button"
            aria-pressed={constraints.ownedMemberships.includes('naver-membership')}
            onClick={() => toggleMembership('naver-membership')}
            className={`tap-target shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              constraints.ownedMemberships.includes('naver-membership')
                ? 'border-[#146B4A] bg-[#E6F3ED] text-[#0E4D35]'
                : 'border-[#DCD5C9] bg-white text-[#59534B]'
            }`}
          >
            {constraints.ownedMemberships.includes('naver-membership') ? '선택 · ' : ''}
            네이버 플러스
          </button>
          <button
            type="button"
            aria-pressed={constraints.ownedMemberships.includes('coupang-wow')}
            onClick={() => toggleMembership('coupang-wow')}
            className={`tap-target shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              constraints.ownedMemberships.includes('coupang-wow')
                ? 'border-[#146B4A] bg-[#E6F3ED] text-[#0E4D35]'
                : 'border-[#DCD5C9] bg-white text-[#59534B]'
            }`}
          >
            {constraints.ownedMemberships.includes('coupang-wow') ? '선택 · ' : ''}
            쿠팡 와우
          </button>
          <button
            type="button"
            aria-pressed={constraints.isStudent}
            onClick={() => onUpdateConstraints({ isStudent: !constraints.isStudent })}
            className={`tap-target shrink-0 cursor-pointer whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
              constraints.isStudent
                ? 'border-[#C43A24] bg-[#FAEAE7] text-[#8C2818]'
                : 'border-[#DCD5C9] bg-white text-[#59534B]'
            }`}
          >
            {constraints.isStudent ? '선택 · ' : ''}
            대학생
          </button>
        </div>

        <div>
          <p className="mb-2 text-xs font-bold text-[#191715]">
            보유 카드 선택 (추가 절감 참고용)
          </p>
          <div className="flex min-w-0 max-w-full flex-nowrap gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:gap-2">
            {catalog.advisoryCards.map((card) => {
              const owned = ownedCardIds.includes(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  aria-pressed={owned}
                  onClick={() => onToggleOwnedCard(card.id)}
                  className={`tap-target shrink-0 cursor-pointer whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    owned
                      ? 'border-[#C43A24] bg-[#FAEAE7] text-[#8C2818]'
                      : 'border-[#DCD5C9] bg-white text-[#59534B] hover:border-[#191715] hover:text-[#191715]'
                  }`}
                >
                  {owned ? '선택 · ' : ''}
                  {card.name}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section 1: Concrete KRW-sorted opportunities */}
      <div className="mt-6">
        <h3 className="text-sm font-extrabold text-[#191715]">
          지금 바로 아낄 수 있는 숨은 구독
        </h3>
        {result.opportunities.length === 0 ? (
          <p className="mt-3 rounded-xl border border-[#DCD5C9] bg-[#EFECE7] p-4 text-xs text-[#59534B]">
            현재 조건에서 아직 담지 않은 추가 할인 구독이 없습니다. 보유 멤버십이나 통신사 조건을 바꿔 확인해 보세요.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
            {result.opportunities.map((item) => {
              const brandHref = buildBrandPath(item.brandId);
              return (
                <div
                  key={`${item.brandId}-${item.offer.id}`}
                  className="flex flex-col justify-between rounded-xl border border-[#DCD5C9] bg-white p-4 transition hover:border-[#146B4A]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#E6F3ED] px-2.5 py-0.5 text-[11px] font-bold text-[#0E4D35]">
                        {item.reasonTag}
                      </span>
                      <span className="text-xs font-bold text-[#A9311D] tabular-nums">
                        -{item.monthlySavingsKrw.toLocaleString('ko-KR')}원/월
                      </span>
                    </div>
                    <h4 className="mt-2 text-base font-extrabold text-[#191715]">
                      <a
                        href={brandHref}
                        onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                        className="hover:text-[#A9311D] hover:underline hover:underline-offset-4"
                      >
                        {item.brandName}
                      </a>
                    </h4>
                    <p className="mt-0.5 text-xs text-[#59534B] break-keep">
                      {item.offer.hubName} · {item.offer.name}
                    </p>
                    <div className="mt-2 flex items-baseline gap-2 tabular-nums">
                      <span className="text-xs text-[#59534B] line-through">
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
                      className="text-xs font-semibold text-[#59534B] underline underline-offset-2 hover:text-[#A9311D]"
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
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Separate non-numeric reference guides */}
      <div className="mt-8 border-t border-[#DCD5C9] pt-6">
        <h3 className="text-sm font-extrabold text-[#191715]">
          참고 · 추가 절감 가이드 (최적화 총액 별도)
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {result.cardGuides.map((card) => (
            <div
              key={card.id}
              className="rounded-xl border border-[#DCD5C9] bg-[#F7F3EC] p-4 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-[#191715]">{card.name}</span>
                <span className="font-bold text-[#A9311D] tabular-nums">
                  월 최대 {card.monthlyCapKrw.toLocaleString('ko-KR')}원
                </span>
              </div>
              <p className="mt-1.5 text-[#59534B] break-keep">{card.benefitSummary}</p>
              <p className="mt-1 text-[11px] text-[#59534B]">{card.note}</p>
            </div>
          ))}
          {result.mvnoGuides.map((guide) => {
            const brandHref = buildBrandPath(guide.brandId);
            return (
              <div
                key={guide.brandId}
                className="rounded-xl border border-[#A5D1BE] bg-[#E6F3ED] p-4 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <a
                    href={brandHref}
                    onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                    className="font-extrabold text-[#191715] hover:text-[#146B4A] hover:underline hover:underline-offset-2"
                  >
                    {guide.title}
                  </a>
                  <a
                    href={guide.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 font-bold text-[#0E4D35] underline"
                  >
                    안내 ↗
                  </a>
                </div>
                <p className="mt-1.5 text-[#59534B] break-keep">{guide.summary}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
