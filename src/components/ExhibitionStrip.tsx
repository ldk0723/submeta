import { useEffect, useState } from 'react';
import { usePrefersReducedMotion } from '../hooks/useMotion';
import type {
  OptimizeResult,
  SnapshotData,
  SwapSuggestion,
  UiCategory,
} from '../engine/types';

interface ExhibitionStripProps {
  snapshot: SnapshotData | null;
  result: OptimizeResult;
  swaps: SwapSuggestion[];
  activeFilter: 'all' | UiCategory;
  onSelectFilter: (cat: 'all' | UiCategory) => void;
  onOpenAuditTab: () => void;
  onScrollToSection: (id: string) => void;
}

const AMBIENT_WASHES = [
  'rgba(220, 212, 198, 0.24)',
  'rgba(202, 182, 178, 0.26)',
  'rgba(184, 212, 200, 0.24)',
  'rgba(186, 206, 216, 0.24)',
  'rgba(218, 194, 180, 0.26)',
  'rgba(188, 212, 196, 0.26)',
];

function ArrowIcon() {
  return (
    <svg
      viewBox="0 0 22 12"
      fill="none"
      aria-hidden="true"
      className="gogung-arrow h-3 w-5 shrink-0 text-[#1E1E1E]"
    >
      <path
        d="M1 6h19M15 1l5 5-5 5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ExhibitionStrip({
  snapshot,
  result,
  swaps,
  activeFilter,
  onSelectFilter,
  onOpenAuditTab,
  onScrollToSection,
}: ExhibitionStripProps) {
  const reduced = usePrefersReducedMotion();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [auditSlideIdx, setAuditSlideIdx] = useState(0);
  const [swapPhase, setSwapPhase] = useState<0 | 1>(0);

  const audit = snapshot?.globalAudit;
  const auditSlides = [
    {
      label: '공식 결합 언급',
      value: `${audit?.officialRouteRatePct ?? 0}%`,
      note: `인앱 경고 ${audit?.inAppWarningRatePct ?? 0}%`,
      accent: 'text-[var(--stamp-red)]',
    },
    {
      label: '허브 TOP 25',
      value: `${audit?.hubInMembershipTop25 ?? 0}건`,
      note: '유독·T우주 누락',
      accent: 'text-[var(--stamp-red)]',
    },
    {
      label: '비공식 인용',
      value: `${audit?.unofficialCitationCount ?? 0}건`,
      note: audit?.unofficialDomains?.[0] ?? '공식 경로 검증',
      accent: 'text-[#1E1E1E]',
    },
  ];

  // Auto-playing 4000ms carousel on Card 2 (pauses on hover or reduced motion)
  useEffect(() => {
    if (reduced || hoveredIdx === 1) return;
    const timer = window.setInterval(() => {
      setAuditSlideIdx((prev) => (prev + 1) % auditSlides.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [reduced, hoveredIdx, auditSlides.length]);

  // Ambient cross-fade on Card 5 (4500ms interval, pauses on hover or reduced motion)
  const topSwap = swaps[0] ?? null;
  useEffect(() => {
    if (reduced || hoveredIdx === 4 || !topSwap) return;
    const timer = window.setInterval(() => {
      setSwapPhase((prev) => (prev === 0 ? 1 : 0));
    }, 4500);
    return () => window.clearInterval(timer);
  }, [reduced, hoveredIdx, topSwap]);

  const handleCardClick = (idx: number) => {
    if (idx === 0) {
      onSelectFilter('all');
      onScrollToSection('subscription-picker');
    } else if (idx === 1) {
      onOpenAuditTab();
    } else if (idx === 2) {
      onSelectFilter('ott');
      onScrollToSection('subscription-picker');
    } else if (idx === 3) {
      onSelectFilter('ai');
      onScrollToSection('subscription-picker');
    } else if (idx === 4) {
      onScrollToSection('smart-swap-panel');
    } else {
      onScrollToSection('receipt-panel');
    }
  };

  const cards = [
    {
      ko: '전체 구독',
      en: 'All Catalog',
      active: activeFilter === 'all',
      visual: (
        <div className="flex h-full w-full flex-col justify-between bg-[#F6F2EA] p-2.5 text-[#1E1E1E]">
          <span className="font-mono-label text-[8.5px] font-bold text-[#6E6E6E]">
            CURATED
          </span>
          <div>
            <div className="font-display text-lg leading-none font-bold tabular-nums">
              21종
            </div>
            <div className="mt-1 text-[10px] font-semibold text-[var(--save-emerald)] tabular-nums">
              현재 {result.selectedBrandIds.length}종 선택
            </div>
          </div>
        </div>
      ),
    },
    {
      ko: 'AI 사각지대',
      en: 'Blind-Spot Audit',
      active: false,
      visual: (
        <div className="relative h-full w-full overflow-hidden bg-[#1C1B19] text-[#F5F2EC]">
          {auditSlides.map((slide, sIdx) => {
            const isCurrent = sIdx === auditSlideIdx;
            return (
              <div
                key={slide.label}
                aria-hidden={!isCurrent}
                className={`absolute inset-0 flex flex-col justify-between p-2.5 transition-all duration-500 ${
                  isCurrent
                    ? 'translate-y-0 opacity-100'
                    : 'pointer-events-none translate-y-2.5 opacity-0'
                }`}
                style={{ transitionTimingFunction: 'var(--ease-gogung)' }}
              >
                <span className="font-mono-label text-[8px] font-bold text-[#B5AEA3]">
                  {slide.label}
                </span>
                <div>
                  <div
                    className={`font-display text-xl leading-none font-bold tabular-nums ${
                      sIdx < 2 ? 'text-[#FF8F7A]' : 'text-[#F5F2EC]'
                    }`}
                  >
                    {slide.value}
                  </div>
                  <div className="mt-1 truncate text-[9.5px] text-[#C8C2B8]">
                    {slide.note}
                  </div>
                </div>
              </div>
            );
          })}
          <div className="absolute right-2 bottom-2 flex items-center gap-1" aria-hidden="true">
            {auditSlides.map((slide, sIdx) => (
              <span
                key={slide.label}
                className={`h-1 rounded-full transition-all duration-300 ${
                  sIdx === auditSlideIdx ? 'w-3 bg-[#F26449]' : 'w-1 bg-white/30'
                }`}
              />
            ))}
          </div>
        </div>
      ),
    },
    {
      ko: 'OTT · 영상',
      en: 'Streaming Routes',
      active: activeFilter === 'ott',
      visual: (
        <div className="flex h-full w-full flex-col justify-between bg-[#E9F2EE] p-2.5 text-[#0E4D35]">
          <span className="font-mono-label text-[8.5px] font-bold text-[#146B4A]">
            S GRADE
          </span>
          <div>
            <div className="font-display text-base leading-tight font-bold tabular-nums">
              월 5,500원~
            </div>
            <div className="mt-0.5 text-[10px] font-medium text-[#146B4A]/85">
              광고형·멤버십 결합
            </div>
          </div>
        </div>
      ),
    },
    {
      ko: 'AI 어시스턴트',
      en: 'AI Assistants',
      active: activeFilter === 'ai',
      visual: (
        <div className="flex h-full w-full flex-col justify-between bg-[#EAF1F4] p-2.5 text-[#14536E]">
          <span className="font-mono-label text-[8.5px] font-bold text-[#14536E]/80">
            INVERSION
          </span>
          <div>
            <div className="font-display text-base leading-tight font-bold tabular-nums">
              Gemini S·91
            </div>
            <div className="mt-0.5 text-[10px] font-medium text-[#14536E]/85">
              공식 결합 역전 추천
            </div>
          </div>
        </div>
      ),
    },
    {
      ko: '1클릭 스왑',
      en: 'Smart Swap',
      active: false,
      visual: (
        <div className="relative h-full w-full overflow-hidden bg-[#F8EAE7] text-[#8C2818]">
          {topSwap ? (
            <>
              <div
                className={`absolute inset-0 flex flex-col justify-between p-2.5 transition-opacity duration-400 ${
                  swapPhase === 0 ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <span className="font-mono-label text-[8.5px] font-bold text-[var(--stamp-red)]">
                  SWAP READY
                </span>
                <div>
                  <div className="truncate text-[11.5px] font-extrabold text-[#1E1E1E]">
                    {topSwap.fromBrandName} → {topSwap.toBrandName}
                  </div>
                  <div className="mt-0.5 font-display text-sm font-bold text-[var(--stamp-red)] tabular-nums">
                    -{topSwap.extraSavingsKrw.toLocaleString('ko-KR')}원/월
                  </div>
                </div>
              </div>
              <div
                className={`absolute inset-0 flex flex-col justify-between bg-[#1C1B19] p-2.5 text-[#F5F2EC] transition-opacity duration-400 ${
                  swapPhase === 1 ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <span className="font-mono-label text-[8.5px] font-bold text-[#34D399]">
                  AFTER SWAP
                </span>
                <div>
                  <div className="font-display text-lg leading-none font-bold tabular-nums">
                    월 {topSwap.afterTotalKrw.toLocaleString('ko-KR')}원
                  </div>
                  <div className="mt-1 truncate text-[9.5px] text-[#C8C2B8]">
                    동반언급 {topSwap.coMentionAnswers}건 근거
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex h-full w-full flex-col justify-between p-2.5">
              <span className="font-mono-label text-[8.5px] font-bold text-[var(--save-emerald)]">
                OPTIMAL
              </span>
              <div className="text-[11px] font-bold text-[#1E1E1E] break-keep">
                현재 선택 최저가 구간
              </div>
            </div>
          )}
        </div>
      ),
    },
    {
      ko: '절약 영수증',
      en: 'Live Receipt',
      active: false,
      visual: (
        <div className="flex h-full w-full flex-col justify-between bg-[#F7F3EC] p-2.5 text-[#191715]">
          <span className="font-mono-label text-[8.5px] font-bold text-[#59534B]">
            MONTHLY BEST
          </span>
          <div>
            <div className="font-display text-[17px] leading-none font-bold text-[var(--save-emerald)] tabular-nums">
              {result.optimalTotalKrw.toLocaleString('ko-KR')}원
            </div>
            <div className="mt-1 text-[10px] font-bold text-[var(--stamp-red)] tabular-nums">
              {result.savingsVsDirectKrw > 0
                ? `-${result.savingsVsDirectKrw.toLocaleString('ko-KR')}원 절약`
                : `${result.chosenOffers.length}개 경로 조합`}
            </div>
          </div>
        </div>
      ),
    },
  ];

  return (
    <section
      aria-label="큐레이션 빠른 전시 스트립"
      className="relative mb-5"
      onMouseLeave={() => setHoveredIdx(null)}
    >
      {/* Ambient hover wash mirroring Gogung .main_bg mood transition */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-4 -inset-y-2 -z-10 rounded-3xl transition-colors duration-500"
        style={{
          backgroundColor:
            hoveredIdx !== null ? AMBIENT_WASHES[hoveredIdx] : 'transparent',
        }}
      />

      <div className="flex snap-x snap-mandatory gap-2.5 overflow-x-auto no-scrollbar pb-1 md:grid md:grid-cols-3 md:overflow-visible md:pb-0 lg:grid-cols-6 lg:gap-2">
        {cards.map((card, idx) => {
          const isEven = idx % 2 === 1;
          const isHovered = hoveredIdx === idx;
          const isDimmed = hoveredIdx !== null && hoveredIdx !== idx;
          return (
            <button
              key={card.ko}
              type="button"
              data-gallery-card={idx}
              onClick={() => handleCardClick(idx)}
              onMouseEnter={() => setHoveredIdx(idx)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              className={`gogung-glass-card flex h-[132px] w-[158px] shrink-0 snap-start cursor-pointer flex-col justify-between p-2.5 text-left md:h-[144px] md:w-auto lg:h-[168px] ${
                isEven ? 'lg:flex-col-reverse' : 'lg:flex-col'
              } ${isHovered || card.active ? 'is-active' : ''} ${
                isDimmed ? 'is-dimmed' : ''
              }`}
            >
              <div className="flex w-full items-start justify-between gap-1">
                <div className="min-w-0">
                  <div className="truncate text-[12.5px] font-bold tracking-tight text-[#1E1E1E] sm:text-[13px]">
                    {card.ko}
                  </div>
                  <div className="font-en-sub mt-0.5 truncate text-[8.5px] font-medium text-[#7E7E7E]">
                    {card.en}
                  </div>
                </div>
                <ArrowIcon />
              </div>

              <div className="mt-2 h-[72px] w-full overflow-hidden border border-black/8 md:h-[78px] lg:mt-0 lg:h-[94px]">
                <div className="gogung-visual-inner h-full w-full">
                  {card.visual}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
