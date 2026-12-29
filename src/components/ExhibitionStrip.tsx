import { useEffect, useState } from 'react';
import { usePrefersReducedMotion } from '../hooks/useMotion';
import type {
  OptimizeResult,
  SnapshotData,
  SwapSuggestion,
} from '../engine/types';

interface ExhibitionStripProps {
  snapshot: SnapshotData | null;
  result: OptimizeResult;
  swaps: SwapSuggestion[];
  fxRate: number;
  carrierLabel?: string;
  allowAds?: boolean;
  onSelectSection: (sectionId: string) => void;
}

const AMBIENT_WASHES = [
  'rgba(220, 212, 198, 0.28)',
  'rgba(184, 212, 200, 0.28)',
  'rgba(218, 194, 180, 0.30)',
  'rgba(214, 206, 190, 0.30)',
  'rgba(202, 182, 178, 0.30)',
  'rgba(186, 206, 216, 0.28)',
];

const PREVIEW_CHIPS = [
  { id: 'netflix', label: '넷플릭스' },
  { id: 'youtube-premium', label: '유튜브' },
  { id: 'chatgpt', label: 'ChatGPT' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'naver-membership', label: '네이버' },
  { id: 'coupang-wow', label: '쿠팡와우' },
];

const FLEX_PREVIEW_BARS = [
  { name: 'ChatGPT', grade: 'C·48', pct: 24, tone: 'bg-[#C43A24]' },
  { name: 'Claude', grade: 'C·46', pct: 20, tone: 'bg-[#C43A24]' },
  { name: 'Gemini', grade: 'S·91', pct: 100, tone: 'bg-[#146B4A]' },
  { name: 'Netflix', grade: 'S', pct: 86, tone: 'bg-[#146B4A]' },
];

function ArrowIcon() {
  return (
    <svg
      viewBox="0 0 22 12"
      fill="none"
      aria-hidden="true"
      className="gogung-arrow h-3 w-5 shrink-0 text-[#1E1E1E] 2xl:h-3.5 2xl:w-6"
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
  fxRate,
  carrierLabel = '알뜰폰',
  allowAds = true,
  onSelectSection,
}: ExhibitionStripProps) {
  const reduced = usePrefersReducedMotion();
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [auditSlideIdx, setAuditSlideIdx] = useState(0);
  const [swapPhase, setSwapPhase] = useState<0 | 1>(0);

  const weekStart = snapshot?.weekStart ?? '2026-12-27';
  const methodVer = snapshot?.methodologyVersion ?? '7.3';
  const totalQuestions = snapshot?.totalQuestions ?? 36;
  const audit = snapshot?.globalAudit;
  const selectedSet = new Set(result.selectedBrandIds);

  const auditSlides = [
    {
      label: '공식 결합 언급',
      value: `${audit?.officialRouteRatePct ?? 0}%`,
      note: `인앱 경고 ${audit?.inAppWarningRatePct ?? 0}%`,
      valueClass: 'text-[#FF8F7A]',
    },
    {
      label: '허브 TOP 25',
      value: `${audit?.hubInMembershipTop25 ?? 0}건`,
      note: '유독·T우주 누락',
      valueClass: 'text-[#FF8F7A]',
    },
    {
      label: '비공식 인용',
      value: `${audit?.unofficialCitationCount ?? 0}건`,
      note: audit?.unofficialDomains?.[0] ?? '공식 경로 검증',
      valueClass: 'text-[#F5F2EC]',
    },
  ];

  // Auto-playing 4000ms carousel on Card 5 (AI 36문항 사각지대)
  useEffect(() => {
    if (reduced || hoveredIdx === 4) return;
    const timer = window.setInterval(() => {
      setAuditSlideIdx((prev) => (prev + 1) % auditSlides.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [reduced, hoveredIdx, auditSlides.length]);

  // Ambient cross-fade on Card 3 (1클릭 동급 스왑)
  const topSwap = swaps[0] ?? null;
  useEffect(() => {
    if (reduced || hoveredIdx === 2 || !topSwap) return;
    const timer = window.setInterval(() => {
      setSwapPhase((prev) => (prev === 0 ? 1 : 0));
    }, 4500);
    return () => window.clearInterval(timer);
  }, [reduced, hoveredIdx, topSwap]);

  const cards = [
    {
      targetId: 'sec-picker',
      num: '01',
      ko: '구독 고르기',
      en: 'Subscription Picker',
      visual: (
        <div className="flex h-full w-full flex-col justify-between bg-[#F7F3EB] p-2.5 text-[#1E1E1E] lg:p-3 2xl:p-5">
          <div className="flex items-center justify-between gap-1">
            <span className="font-mono-label text-[8px] font-bold text-[#6E6E6E] lg:text-[8.5px] 2xl:text-[10px]">
              21 BRANDS
            </span>
            <span className="rounded bg-[#1E1E1E] px-1.5 py-0.5 text-[8.5px] font-bold text-[#F7F3EC] tabular-nums lg:text-[9px] 2xl:px-2 2xl:py-1 2xl:text-[11px]">
              {result.selectedBrandIds.length}종 선택
            </span>
          </div>

          <div className="my-auto grid grid-cols-2 gap-1 py-1.5 lg:gap-1.5 lg:py-2 2xl:gap-2.5 2xl:py-4">
            {PREVIEW_CHIPS.map((chip) => {
              const on = selectedSet.has(chip.id);
              return (
                <div
                  key={chip.id}
                  className={`truncate rounded border px-1 py-1 text-center text-[8.5px] font-bold lg:px-1.5 lg:py-1.5 lg:text-left lg:text-[9.5px] 2xl:rounded-md 2xl:px-2.5 2xl:py-2.5 2xl:text-[12px] ${
                    on
                      ? 'border-[#1E1E1E] bg-[#1E1E1E] text-[#F7F3EC]'
                      : 'border-[#D8D0C3] bg-white/85 text-[#59534B]'
                  }`}
                >
                  <span className="hidden lg:inline">{on ? '✓ ' : ''}</span>
                  {chip.label}
                </div>
              );
            })}
          </div>

          <div className="hidden space-y-1.5 lg:block">
            <div className="hidden rounded border border-[#E0D8CB] bg-white/75 px-2.5 py-1.5 text-[10.5px] font-semibold text-[#1E1E1E] 2xl:block">
              {carrierLabel} · {allowAds ? '광고형 허용' : '광고 제외'}
            </div>
            <div className="text-[10px] font-medium text-[#59534B] 2xl:text-[11.5px]">
              통신사·약정·광고형 조건 반영
            </div>
          </div>
        </div>
      ),
    },
    {
      targetId: 'sec-routes',
      num: '02',
      ko: '최적 결제 경로',
      en: 'Optimal Routes',
      visual: (
        <div className="flex h-full w-full flex-col justify-between bg-[#E7F2EC] p-2.5 text-[#0E4D35] lg:p-3 2xl:p-5">
          <span className="font-mono-label text-[8px] font-bold text-[#146B4A] lg:text-[8.5px] 2xl:text-[10px]">
            {result.chosenOffers.length} ROUTES
          </span>

          <div className="my-auto space-y-1.5 py-1 lg:py-2 2xl:space-y-3 2xl:py-4">
            {result.chosenOffers.slice(0, 3).map((item, idx) => (
              <div
                key={item.offer.id}
                className={`rounded border border-[#B2D7C5] bg-white/90 px-2 py-1.5 lg:py-2 2xl:rounded-md 2xl:px-3.5 2xl:py-3 ${
                  idx === 1 ? 'hidden lg:block' : idx === 2 ? 'hidden 2xl:block' : ''
                }`}
              >
                <div className="truncate text-[8.5px] font-bold text-[#146B4A] lg:text-[9px] 2xl:text-[10.5px]">
                  {item.offer.hubName}
                </div>
                <div className="mt-0.5 truncate text-[9.5px] font-extrabold text-[#1E1E1E] lg:text-[10px] 2xl:text-[13px]">
                  {item.offer.name}
                </div>
                <div className="font-display mt-0.5 text-[11px] font-bold text-[#146B4A] tabular-nums 2xl:mt-1 2xl:text-[16px]">
                  월 {item.effectivePriceKrw.toLocaleString('ko-KR')}원
                </div>
              </div>
            ))}
            {result.chosenOffers.length > 1 && (
              <div className="text-[9px] font-bold text-[#146B4A] lg:hidden">
                외 {result.chosenOffers.length - 1}개 공식 경로
              </div>
            )}
            {result.chosenOffers.length === 0 && (
              <div className="rounded border border-[#B2D7C5] bg-white/80 p-2 text-[10px] font-semibold text-[#146B4A] 2xl:p-3 2xl:text-xs">
                구독 선택 시 자동 조합
              </div>
            )}
          </div>

          <div className="hidden text-[10px] font-medium text-[#0E4D35]/80 lg:block 2xl:text-[11.5px]">
            공식 결합·할인 최저가 탐색
          </div>
        </div>
      ),
    },
    {
      targetId: 'sec-swap',
      num: '03',
      ko: '1클릭 동급 스왑',
      en: 'Smart Swap',
      visual: (
        <div className="relative h-full w-full overflow-hidden bg-[#F8EAE7] text-[#8C2818]">
          {topSwap ? (
            <>
              <div
                className={`absolute inset-0 flex flex-col justify-between p-3 transition-opacity duration-400 2xl:p-5 ${
                  swapPhase === 0 ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <span className="font-mono-label text-[8.5px] font-bold text-[var(--stamp-red)] 2xl:text-[10px]">
                  SWAP READY
                </span>
                <div className="my-auto py-2 2xl:py-4">
                  <div className="text-[11px] font-semibold text-[#59534B] 2xl:text-sm">
                    {topSwap.fromBrandName} →
                  </div>
                  <div className="mt-0.5 text-sm font-extrabold text-[#1E1E1E] lg:text-base 2xl:mt-1.5 2xl:text-2xl">
                    {topSwap.toBrandName}
                  </div>
                  <div className="font-display mt-1.5 inline-block rounded bg-[#C43A24] px-2 py-0.5 text-xs font-bold text-white tabular-nums 2xl:mt-3 2xl:px-3 2xl:py-1.5 2xl:text-sm">
                    -{topSwap.extraSavingsKrw.toLocaleString('ko-KR')}원/월
                  </div>
                </div>
                <div className="hidden text-[10px] font-medium text-[#8C2818]/85 lg:block 2xl:text-[11.5px]">
                  동반언급 {topSwap.coMentionAnswers}건 근거
                </div>
              </div>

              <div
                className={`absolute inset-0 flex flex-col justify-between bg-[#1C1B19] p-3 text-[#F5F2EC] transition-opacity duration-400 2xl:p-5 ${
                  swapPhase === 1 ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <span className="font-mono-label text-[8.5px] font-bold text-[#34D399] 2xl:text-[10px]">
                  AFTER SWAP
                </span>
                <div className="my-auto py-2 2xl:py-4">
                  <div className="text-[10px] text-[#B5AEA3] line-through tabular-nums 2xl:text-sm">
                    월 {topSwap.beforeTotalKrw.toLocaleString('ko-KR')}원
                  </div>
                  <div className="font-display mt-0.5 text-xl font-bold text-[#F5F2EC] tabular-nums lg:text-2xl 2xl:mt-1.5 2xl:text-4xl">
                    {topSwap.afterTotalKrw.toLocaleString('ko-KR')}원
                  </div>
                  <div className="mt-1 truncate text-[10px] text-[#34D399] 2xl:mt-2 2xl:text-xs">
                    {topSwap.unlockedOfferName}
                  </div>
                </div>
                <div className="hidden text-[10px] text-[#B5AEA3] lg:block 2xl:text-[11.5px]">
                  1클릭 적용 · 되돌리기 지원
                </div>
              </div>
            </>
          ) : (
            <div className="flex h-full w-full flex-col justify-between p-3 2xl:p-5">
              <span className="font-mono-label text-[8.5px] font-bold text-[var(--save-emerald)] 2xl:text-[10px]">
                OPTIMAL
              </span>
              <div className="my-auto text-xs font-bold text-[#1E1E1E] break-keep 2xl:text-base">
                현재 선택 조합이 최저가 구간입니다
              </div>
            </div>
          )}
        </div>
      ),
    },
    {
      targetId: 'sec-receipt',
      num: '04',
      ko: '실시간 절약 영수증',
      en: 'Savings Receipt',
      visual: (
        <div className="flex h-full w-full flex-col justify-between bg-[#F7F3EC] p-2.5 text-[#191715] lg:p-3 2xl:p-5">
          <div className="border-b border-dashed border-[#191715]/40 pb-1 2xl:pb-2.5">
            <span className="font-mono-label text-[8px] font-bold text-[var(--stamp-red)] 2xl:text-[10px]">
              NO.{weekStart.replace(/-/g, '')}
            </span>
            <div className="mt-0.5 text-[10.5px] font-extrabold 2xl:text-sm">
              절약 영수증
            </div>
          </div>

          <div className="my-auto space-y-1 py-1.5 tabular-nums lg:space-y-1.5 lg:py-2 2xl:space-y-2.5 2xl:py-4">
            <div className="flex justify-between text-[9.5px] text-[#59534B] 2xl:text-xs">
              <span>직구독 합계</span>
              <span>{result.directTotalKrw.toLocaleString('ko-KR')}원</span>
            </div>
            <div className="hidden justify-between text-xs text-[#59534B] 2xl:flex">
              <span>AI 1위 정가</span>
              <span>{result.aiRank1TotalKrw.toLocaleString('ko-KR')}원</span>
            </div>
            <div className="font-display text-lg leading-none font-bold text-[var(--save-emerald)] lg:text-xl 2xl:pt-1 2xl:text-[32px]">
              {result.optimalTotalKrw.toLocaleString('ko-KR')}원
            </div>
            <div className="mt-1 rounded border border-[var(--stamp-red)] bg-[#FAEAE7]/80 px-1.5 py-0.5 text-center text-[10px] font-extrabold text-[var(--stamp-red)] -rotate-1 lg:mt-1.5 lg:py-1 2xl:mt-3 2xl:py-2 2xl:text-sm">
              {result.savingsVsDirectKrw > 0
                ? `-${result.savingsRatePct}% 절약`
                : '최저가 확인'}
            </div>
            <div className="hidden space-y-1 border-t border-dashed border-[#C9BEAC] pt-3 text-[11px] text-[#59534B] 2xl:block">
              <div>✓ 기존 직결제 자동결제 해지</div>
              <div>✓ 공식 할인 경유지 신규 가입</div>
            </div>
          </div>

          <div className="hidden border-t border-dashed border-[#C9BEAC] pt-1.5 text-[9.5px] font-semibold text-[#59534B] lg:block 2xl:pt-2.5 2xl:text-[11px]">
            PNG · SVG · .ics 체크리스트
          </div>
        </div>
      ),
    },
    {
      targetId: 'sec-audit',
      num: '05',
      ko: `AI ${totalQuestions}문항 사각지대`,
      en: 'AI Blind-Spot Audit',
      visual: (
        <div className="relative h-full w-full overflow-hidden bg-[#1C1B19] text-[#F5F2EC]">
          {auditSlides.map((slide, sIdx) => {
            const isCurrent = sIdx === auditSlideIdx;
            return (
              <div
                key={slide.label}
                aria-hidden={!isCurrent}
                className={`absolute inset-0 flex flex-col justify-between p-3 transition-all duration-500 2xl:p-5 ${
                  isCurrent
                    ? 'translate-y-0 opacity-100'
                    : 'pointer-events-none translate-y-3 opacity-0'
                }`}
                style={{ transitionTimingFunction: 'var(--ease-gogung)' }}
              >
                <span className="font-mono-label text-[8.5px] font-bold text-[#B5AEA3] 2xl:text-[10px]">
                  GENRANK AUDIT
                </span>
                <div className="my-auto py-2 2xl:py-4">
                  <div className="text-[10.5px] font-semibold text-[#C8C2B8] 2xl:text-sm">
                    {slide.label}
                  </div>
                  <div
                    className={`font-display mt-1 text-3xl leading-none font-bold tabular-nums lg:text-4xl 2xl:mt-2 2xl:text-[62px] ${slide.valueClass}`}
                  >
                    {slide.value}
                  </div>
                  <div className="mt-1.5 truncate text-[10px] text-[#B5AEA3] 2xl:mt-3 2xl:text-xs">
                    {slide.note}
                  </div>
                </div>
                <div className="hidden text-[9.5px] text-[#B5AEA3] lg:block 2xl:text-[11.5px]">
                  실측 {totalQuestions}문항 원문 발췌
                </div>
              </div>
            );
          })}
          <div
            className="absolute right-3 bottom-2.5 flex items-center gap-1 2xl:right-5 2xl:bottom-5 2xl:gap-1.5"
            aria-hidden="true"
          >
            {auditSlides.map((slide, sIdx) => (
              <span
                key={slide.label}
                className={`h-1 rounded-full transition-all duration-300 2xl:h-1.5 ${
                  sIdx === auditSlideIdx
                    ? 'w-3.5 bg-[#F26449] 2xl:w-5'
                    : 'w-1 bg-white/30 2xl:w-1.5'
                }`}
              />
            ))}
          </div>
        </div>
      ),
    },
    {
      targetId: 'sec-flexibility',
      num: '06',
      ko: '구독 유연성 도감',
      en: 'Flexibility Index',
      visual: (
        <div className="flex h-full w-full flex-col justify-between bg-[#EAF1F4] p-3 text-[#14536E] 2xl:p-5">
          <span className="font-mono-label text-[8.5px] font-bold text-[#14536E]/80 2xl:text-[10px]">
            S ~ D INDEX
          </span>

          <div className="my-auto space-y-2 py-2 2xl:space-y-4 2xl:py-4">
            {FLEX_PREVIEW_BARS.map((bar) => (
              <div key={bar.name}>
                <div className="flex items-center justify-between text-[9.5px] font-bold 2xl:text-xs">
                  <span className="truncate text-[#1E1E1E]">{bar.name}</span>
                  <span className="tabular-nums text-[#14536E]">{bar.grade}</span>
                </div>
                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-white/80 2xl:mt-1.5 2xl:h-2.5">
                  <div
                    className={`h-full rounded-full ${bar.tone}`}
                    style={{ width: `${bar.pct}%` }}
                  />
                </div>
              </div>
            ))}
            <div className="hidden rounded-md border border-[#A5D1BE] bg-[#E6F3ED] px-2.5 py-1.5 text-[11px] font-bold text-[#146B4A] 2xl:block">
              INVERSION · Gemini 역전 추천
            </div>
          </div>

          <div className="hidden text-[10px] font-medium text-[#14536E]/85 lg:block 2xl:text-[11.5px]">
            공식 경유 개방성 역전 비교
          </div>
        </div>
      ),
    },
  ];

  return (
    <section
      id="sec-gallery"
      aria-label="구독메타 전체 서비스 안내"
      className="relative flex min-h-[calc(100svh-56px)] flex-col justify-between px-4 pt-3 pb-5 sm:min-h-[calc(100svh-64px)] sm:px-6 lg:px-8 lg:pt-4 lg:pb-6 2xl:min-h-[calc(100svh-76px)] 2xl:px-10 2xl:pt-6 2xl:pb-8"
      onMouseLeave={() => setHoveredIdx(null)}
    >
      {/* Ambient background wash mirroring Gogung .main_bg mood transition */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 transition-colors duration-500"
        style={{
          backgroundColor:
            hoveredIdx !== null ? AMBIENT_WASHES[hoveredIdx] : 'transparent',
        }}
      />

      {/* 6 Tall Alternating Frosted-Glass Cards (1920px: ~280×740 monoliths) */}
      <div className="mx-auto grid w-full max-w-[1840px] flex-1 grid-cols-2 items-center gap-3 py-2 md:grid-cols-3 md:gap-3.5 lg:grid-cols-6 lg:gap-2.5 lg:py-0 2xl:gap-4">
        {cards.map((card, idx) => {
          const isEven = idx % 2 === 1;
          const isHovered = hoveredIdx === idx;
          const isDimmed = hoveredIdx !== null && hoveredIdx !== idx;
          return (
            <button
              key={card.targetId}
              type="button"
              data-gallery-card={idx}
              onClick={() => onSelectSection(card.targetId)}
              onMouseEnter={() => setHoveredIdx(idx)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              className={`gogung-glass-card flex h-[222px] w-full cursor-pointer flex-col justify-between p-2.5 text-left sm:h-[268px] sm:p-3 md:h-[310px] lg:h-[min(68vh,520px)] lg:p-3.5 xl:h-[min(70vh,620px)] 2xl:h-[min(72vh,740px)] 2xl:p-5 ${
                isEven ? 'lg:flex-col-reverse' : 'lg:flex-col'
              } ${isHovered ? 'is-active' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
            >
              <div
                className={`flex w-full items-start justify-between gap-1 ${
                  isEven ? 'lg:pt-3 2xl:pt-5' : 'lg:pb-3 2xl:pb-5'
                } pb-2 lg:pb-0`}
              >
                <div className="min-w-0">
                  <div className="font-mono-label text-[9px] font-bold text-[#6E6E6E] 2xl:text-[10.5px]">
                    {card.num}
                  </div>
                  <div className="mt-0.5 truncate text-[13.5px] font-bold tracking-tight text-[#1E1E1E] sm:text-[14.5px] 2xl:mt-1 2xl:text-[19px]">
                    {card.ko}
                  </div>
                  <div className="font-en-sub mt-0.5 truncate text-[8.5px] font-medium text-[#7E7E7E] 2xl:text-[10px]">
                    {card.en}
                  </div>
                </div>
                <ArrowIcon />
              </div>

              <div className="min-h-0 w-full flex-1 overflow-hidden border border-black/8">
                <div className="gogung-visual-inner h-full w-full">
                  {card.visual}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Minimal Gallery Footer & Scroll Cue */}
      <div className="mx-auto mt-3 flex w-full max-w-[1840px] flex-col items-center justify-center gap-1.5 text-center text-[11px] text-[#6E6E6E] lg:mt-2 2xl:gap-2 2xl:text-xs">
        <button
          type="button"
          onClick={() => onSelectSection('sec-picker')}
          className="group inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 font-semibold text-[#1E1E1E] transition-colors hover:bg-black/5"
        >
          <span>스크롤하여 서비스 이용하기</span>
          <span
            aria-hidden="true"
            className="animate-gentle-bounce inline-block text-xs"
          >
            ↓
          </span>
        </button>
        <p className="font-en-sub text-[9.5px] tracking-[0.12em] text-[#6E6E6E] tabular-nums 2xl:text-[10.5px]">
          ©2026 SUBMETA · 출처: GENRANK.COM ({weekStart} · v{methodVer}) · 1$ ≈{' '}
          {Math.round(fxRate).toLocaleString('ko-KR')}원
        </p>
      </div>
    </section>
  );
}
