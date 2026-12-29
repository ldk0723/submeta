import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../hooks/useMotion';
import type { OptimizeResult, SwapSuggestion } from '../engine/types';

export type RoomKey =
  | 'picker'
  | 'routes'
  | 'swap'
  | 'receipt'
  | 'budget'
  | 'benefits'
  | 'split';

export const ROOM_ORDER: Array<{
  key: RoomKey;
  num: string;
  short: string;
  title: string;
}> = [
  { key: 'picker', num: '01', short: '고르기', title: '구독 고르기' },
  { key: 'routes', num: '02', short: '경로', title: '최적 결제 경로' },
  { key: 'swap', num: '03', short: '스왑', title: '1클릭 동급 스왑' },
  { key: 'receipt', num: '04', short: '영수증', title: '실시간 절약 영수증' },
  { key: 'budget', num: '05', short: '예산', title: '월 예산 맞춤 추천기' },
  { key: 'benefits', num: '06', short: '혜택', title: '숨은 혜택 역추천' },
  { key: 'split', num: '07', short: '정산', title: '합법적 1/N 공유 정산기' },
];

interface HorizontalGalleryProps {
  result: OptimizeResult;
  swaps: SwapSuggestion[];
  hiddenBenefitCount: number;
  carrierLabel: string;
  unofficialCount: number;
  onSelectRoom: (room: RoomKey) => void;
}

interface GalleryCardDef {
  key: RoomKey;
  num: string;
  tag: string;
  title: string;
  shortDesc: string;
  hoverDesc: string;
  accentText: string;
  posterBg: string;
  dark?: boolean;
}

const CARDS: GalleryCardDef[] = [
  {
    key: 'picker',
    num: '01',
    tag: 'PICK',
    title: '구독 고르기',
    shortDesc: '21개 서비스와 내 조건 선택',
    hoverDesc:
      'OTT·AI·음악·독서 21개 브랜드와 통신사·광고·약정·대학생 조건을 한 번에 설정해 나만의 기준을 만듭니다.',
    accentText: 'text-[#1E1E1E]',
    posterBg: 'bg-[#F7F3EB]',
  },
  {
    key: 'routes',
    num: '02',
    tag: 'ROUTE',
    title: '최적 결제 경로',
    shortDesc: '공식 결합 최저가 자동 탐색',
    hoverDesc:
      '유독·T우주·KT구독·네이버 멤버십·연간권 등 63개 공식 경로를 대조해 가장 싼 합법 조합을 찾아줍니다.',
    accentText: 'text-[#146B4A]',
    posterBg: 'bg-[#E7F2EC]',
  },
  {
    key: 'swap',
    num: '03',
    tag: 'SWAP',
    title: '1클릭 동급 스왑',
    shortDesc: '더 저렴한 동급 대안 갈아타기',
    hoverDesc:
      '동반언급 데이터와 6개 AI 모델 합의 수를 기반으로, 하나만 바꿔도 매달 더 아끼는 동급 대안을 제안합니다.',
    accentText: 'text-[#C43A24]',
    posterBg: 'bg-[#F8EAE7]',
  },
  {
    key: 'receipt',
    num: '04',
    tag: 'RECEIPT',
    title: '실시간 절약 영수증',
    shortDesc: '3단 영수증과 실행 체크리스트',
    hoverDesc:
      '월·연간 절약액을 실물 영수증으로 정리해 PNG/SVG 저장하고, 해지→가입 체크리스트와 캘린더 알림을 챙깁니다.',
    accentText: 'text-[#C43A24]',
    posterBg: 'bg-[#F7F3EC]',
  },
  {
    key: 'budget',
    num: '05',
    tag: 'BUDGET',
    title: '월 예산 맞춤 추천기',
    shortDesc: '예산 안에서 최강 가성비 꿀조합',
    hoverDesc:
      '원하는 월 예산(1만~6만 원)과 분야만 고르면 AI·OTT·음악·독서 최강 조합 3가지를 즉시 추천합니다.',
    accentText: 'text-[#14536E]',
    posterBg: 'bg-[#EAF1F4]',
  },
  {
    key: 'benefits',
    num: '06',
    tag: 'PERKS',
    title: '숨은 혜택 역추천',
    shortDesc: '놓치고 있는 무료·할인 구독 발굴',
    hoverDesc:
      '이미 가진 통신사·멤버십·대학생 조건과 카드로 공짜 또는 특가로 쓸 수 있는 미선택 구독을 역추천합니다.',
    accentText: 'text-[#146B4A]',
    posterBg: 'bg-[#E7F2EC]',
  },
  {
    key: 'split',
    num: '07',
    tag: 'SPLIT',
    title: '합법적 1/N 공유 정산기',
    shortDesc: '공식 동시접속 기준 1인당 계산',
    hoverDesc:
      '비공식 계정공유 위험을 피하고 공식 동시접속 인원 기준 1인 실부담액과 단톡방 정산 문구를 바로 복사합니다.',
    accentText: 'text-[#C43A24]',
    posterBg: 'bg-[#1C1B19]',
    dark: true,
  },
];

export function HorizontalGallery({
  result,
  swaps,
  hiddenBenefitCount,
  carrierLabel,
  unofficialCount,
  onSelectRoom,
}: HorizontalGalleryProps) {
  const reduced = usePrefersReducedMotion();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const dragState = useRef<{
    active: boolean;
    startX: number;
    startLeft: number;
    moved: boolean;
  }>({ active: false, startX: 0, startLeft: 0, moved: false });

  const topSwap = swaps[0] ?? null;

  // Convert vertical mouse wheel anywhere in the gallery viewport into smooth horizontal scroll
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (
        document.querySelector('#genrank-proof-drawer') ||
        document.querySelector('#sitemap-drawer.is-open')
      ) {
        return;
      }
      const el = trackRef.current;
      if (!el) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 4) return;
      const normalized = e.deltaMode === 1 ? e.deltaY * 36 : e.deltaY;
      e.preventDefault();
      el.scrollLeft += normalized * 1.2;
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => window.removeEventListener('wheel', onWheel);
  }, []);

  // Track active card & horizontal progress ratio
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onScroll = () => {
      const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
      const ratio = Math.min(1, Math.max(0, el.scrollLeft / maxScroll));
      setScrollProgress(ratio);
      setActiveIndex(
        Math.min(CARDS.length - 1, Math.round(ratio * (CARDS.length - 1))),
      );
    };
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  const scrollByStep = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(360, Math.round(el.clientWidth * 0.6));
    el.scrollBy({ left: dir * step, behavior: reduced ? 'auto' : 'smooth' });
  };

  const scrollToCard = (idx: number) => {
    const el = trackRef.current;
    if (!el) return;
    const child = el.children.item(idx) as HTMLElement | null;
    if (!child) return;
    el.scrollTo({
      left: Math.max(0, child.offsetLeft - 36),
      behavior: reduced ? 'auto' : 'smooth',
    });
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = trackRef.current;
    if (!el) return;
    dragState.current = {
      active: true,
      startX: e.clientX,
      startLeft: el.scrollLeft,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active || !trackRef.current) return;
    const dx = e.clientX - dragState.current.startX;
    if (Math.abs(dx) > 6) dragState.current.moved = true;
    if (dragState.current.moved) {
      trackRef.current.scrollLeft = dragState.current.startLeft - dx;
    }
  };

  const endDrag = () => {
    dragState.current.active = false;
    window.setTimeout(() => {
      dragState.current.moved = false;
    }, 0);
  };

  const handleCardClick = (room: RoomKey) => {
    if (dragState.current.moved) return;
    onSelectRoom(room);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') scrollByStep(1);
    if (e.key === 'ArrowLeft') scrollByStep(-1);
  };

  const renderPoster = (card: GalleryCardDef) => {
    switch (card.key) {
      case 'picker':
        return (
          <div className="flex h-full flex-col justify-between p-5 2xl:p-7">
            <div className="flex items-center justify-between text-xs font-bold text-[#1E1E1E] 2xl:text-sm">
              <span>{carrierLabel}</span>
              <span className="rounded-full bg-[#1E1E1E] px-2.5 py-0.5 text-[11px] text-[#F7F3EC] tabular-nums">
                {result.selectedBrandIds.length}개 선택
              </span>
            </div>
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2">
                {['AI', 'OTT', '음악', '독서'].map((label) => (
                  <span
                    key={label}
                    className="rounded-md border border-[#D4CAB8] bg-white/90 px-2.5 py-1.5 text-xs font-bold text-[#191715]"
                  >
                    {label}
                  </span>
                ))}
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DCD5C9]">
                <div className="h-full w-3/4 rounded-full bg-[#191715]" />
              </div>
            </div>
          </div>
        );
      case 'routes':
        return (
          <div className="flex h-full flex-col justify-between p-5 2xl:p-7">
            <div className="flex items-center justify-between text-xs font-bold text-[#146B4A] 2xl:text-sm">
              <span>최저 공식 경로</span>
              <span className="rounded-full bg-[#146B4A] px-2.5 py-0.5 text-[11px] text-white tabular-nums">
                {result.chosenOffers.length}건 조합
              </span>
            </div>
            <div className="tabular-nums">
              <p className="text-xs text-[#59534B] line-through 2xl:text-sm">
                정가 월 {result.directTotalKrw.toLocaleString('ko-KR')}원
              </p>
              <p className="font-display mt-1 text-3xl font-bold text-[#146B4A] 2xl:text-4xl">
                월 {result.optimalTotalKrw.toLocaleString('ko-KR')}원
              </p>
            </div>
          </div>
        );
      case 'swap':
        return (
          <div className="flex h-full flex-col justify-between p-5 text-[#C43A24] 2xl:p-7">
            <span className="text-xs font-bold 2xl:text-sm">동급 대안 탐색</span>
            <div>
              {topSwap ? (
                <>
                  <p className="text-sm font-bold text-[#191715] 2xl:text-base">
                    {topSwap.fromBrandName} → {topSwap.toBrandName}
                  </p>
                  <p className="font-display mt-1 text-3xl font-bold text-[#C43A24] tabular-nums 2xl:text-4xl">
                    -{topSwap.extraSavingsKrw.toLocaleString('ko-KR')}원/월
                  </p>
                </>
              ) : (
                <p className="text-lg font-bold text-[#191715]">
                  현재 최저가 구간
                </p>
              )}
            </div>
          </div>
        );
      case 'receipt':
        return (
          <div className="flex h-full flex-col justify-between border border-dashed border-[#C9BEAC] bg-[#F7F3EC] p-5 2xl:p-7">
            <div className="flex items-center justify-between text-xs font-semibold text-[#59534B]">
              <span>실물 영수증</span>
              <span className="text-[#C43A24]">PNG · SVG</span>
            </div>
            <div className="tabular-nums">
              <div className="mb-3 border-t border-dashed border-[#C9BEAC]" />
              <div className="inline-block -rotate-2 rounded-sm border-2 border-[#C43A24] bg-[#FAEAE7] px-3 py-1.5 text-sm font-extrabold text-[#C43A24] 2xl:text-base">
                월 {Math.max(0, result.savingsVsDirectKrw).toLocaleString('ko-KR')}원 절약
              </div>
              <p className="mt-2 text-xs font-semibold text-[#59534B] 2xl:text-sm">
                연간 {Math.max(0, result.annualSavingsKrw).toLocaleString('ko-KR')}원 절감 예상
              </p>
            </div>
          </div>
        );
      case 'budget':
        return (
          <div className="flex h-full flex-col justify-between p-5 2xl:p-7">
            <div className="flex items-center justify-between text-xs font-bold text-[#14536E] 2xl:text-sm">
              <span>예산 맞춤 조합</span>
              <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] text-[#14536E] tabular-nums">
                1만~6만
              </span>
            </div>
            <div>
              <p className="font-display text-3xl font-bold text-[#191715] tabular-nums 2xl:text-4xl">
                월 2.5만 원
              </p>
              <p className="mt-1 text-xs font-bold text-[#14536E] 2xl:text-sm">
                AI + OTT 가성비 Top 3 추천
              </p>
            </div>
          </div>
        );
      case 'benefits':
        return (
          <div className="flex h-full flex-col justify-between p-5 2xl:p-7">
            <div className="flex items-center justify-between text-xs font-bold text-[#146B4A] 2xl:text-sm">
              <span>숨은 혜택 발굴</span>
              <span className="rounded-full bg-[#146B4A] px-2.5 py-0.5 text-[11px] text-white tabular-nums">
                {hiddenBenefitCount}건 발견
              </span>
            </div>
            <div>
              <p className="font-serif-kr text-xl font-bold text-[#191715] 2xl:text-2xl">
                내 조건으로 아끼는 구독
              </p>
              <p className="mt-1.5 text-xs text-[#59534B] 2xl:text-sm">
                멤버십 · 통신사 · 카드 · 대학생
              </p>
            </div>
          </div>
        );
      case 'split':
        return (
          <div className="flex h-full flex-col justify-between p-5 text-[#F5F2EC] 2xl:p-7">
            <div className="flex items-center justify-between text-xs 2xl:text-sm">
              <span className="font-bold text-[#34D399]">공식 1/N 정산</span>
              <span className="rounded-full bg-[#F26449]/20 px-2.5 py-0.5 text-[11px] font-bold text-[#FF8F7A] tabular-nums">
                비공식 인용 {unofficialCount}건 주의
              </span>
            </div>
            <div>
              <p className="font-display text-3xl font-bold text-[#34D399] tabular-nums 2xl:text-4xl">
                2인 동시접속
              </p>
              <p className="mt-1.5 text-xs text-[#B5AEA3] 2xl:text-sm">
                1인 전용 구분 · 정산 문구 복사
              </p>
            </div>
          </div>
        );
    }
  };

  return (
    <section
      id="sec-gallery"
      aria-label="구독메타 7개 기능 가로 갤러리"
      onKeyDown={handleKeyDown}
      className="flex min-h-0 flex-1 flex-col justify-center overflow-hidden py-4 sm:py-6"
    >
      {/* Larger Horizontal 7-Card Gallery Track (wheel-safe: snap off on md+) */}
      <div
        ref={trackRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        className="no-scrollbar flex w-full cursor-grab snap-x snap-mandatory items-center gap-5 overflow-x-auto px-5 pt-4 pb-10 active:cursor-grabbing sm:gap-6 sm:px-8 md:snap-none lg:gap-7 lg:px-10 2xl:gap-8 2xl:px-14"
      >
        {CARDS.map((card, idx) => (
          <button
            key={card.key}
            type="button"
            onClick={() => handleCardClick(card.key)}
            data-room-card={card.key}
            className={`gogung-glass-card group relative flex w-[84vw] max-w-[360px] shrink-0 cursor-pointer snap-start flex-col overflow-hidden p-5 text-left sm:w-[340px] sm:max-w-none lg:w-[360px] 2xl:w-[430px] 2xl:p-6 ${
              idx % 2 === 1 ? 'md:translate-y-6' : ''
            }`}
          >
            {/* Card Header */}
            <div className="mb-3.5 flex items-center justify-between text-xs 2xl:text-sm">
              <span className="font-mono-label font-bold text-[#6E6E6E]">
                {card.num}
              </span>
              <span className={`font-mono-label text-[11px] font-bold ${card.accentText}`}>
                {card.tag}
              </span>
            </div>

            {/* Enlarged Live Poster Area */}
            <div
              className={`gogung-visual-inner relative h-[250px] w-full overflow-hidden border border-[#1E1E1E]/8 sm:h-[260px] lg:h-[290px] 2xl:h-[360px] ${card.posterBg}`}
            >
              {renderPoster(card)}

              {/* Desktop Hover Description Overlay */}
              <div
                className={`gallery-hover-overlay absolute inset-0 flex flex-col justify-between p-6 backdrop-blur-md ${
                  card.dark
                    ? 'bg-[#1C1B19]/95 text-[#F5F2EC]'
                    : 'bg-[#F7F3EC]/96 text-[#1E1E1E]'
                }`}
              >
                <p className="text-sm leading-relaxed font-medium break-keep 2xl:text-base">
                  {card.hoverDesc}
                </p>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-extrabold 2xl:text-sm ${
                    card.dark ? 'text-[#34D399]' : 'text-[#C43A24]'
                  }`}
                >
                  이 창 열기 →
                </span>
              </div>
            </div>

            {/* Card Footer */}
            <div className="mt-4 flex items-start justify-between gap-2 2xl:mt-5">
              <div className="min-w-0">
                <h2 className="font-serif-kr text-lg font-bold tracking-tight text-[#1E1E1E] 2xl:text-[22px]">
                  {card.title}
                </h2>
                <p className="mt-1 text-xs text-[#59534B] break-keep 2xl:text-sm">
                  {card.shortDesc}
                </p>
              </div>
              <span
                aria-hidden="true"
                className="gogung-arrow mt-1.5 shrink-0 text-sm font-bold text-[#C43A24]"
              >
                →
              </span>
            </div>

            <div className="mt-3 text-xs font-bold text-[#C43A24] md:hidden">
              열어보기 →
            </div>
          </button>
        ))}
      </div>

      {/* Bottom Progress Rail & Arrow Controls */}
      <div className="mx-auto mt-2 flex w-full max-w-[1840px] flex-wrap items-center justify-between gap-3 px-5 sm:px-8 lg:px-10 2xl:px-14">
        <div className="flex items-center gap-3">
          <span className="font-mono-label text-xs font-bold text-[#1E1E1E] tabular-nums">
            {activeIndex + 1} / {CARDS.length}
          </span>
          <div className="relative h-1.5 w-36 overflow-hidden rounded-full bg-[#DCD5C9] sm:w-52">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-[#C43A24] transition-all duration-200"
              style={{ width: `${Math.max(14, scrollProgress * 100)}%` }}
            />
          </div>
          <div className="hidden items-center gap-1.5 md:flex">
            {CARDS.map((c, idx) => (
              <button
                key={c.key}
                type="button"
                aria-label={`${c.title} 카드로 이동`}
                onClick={() => scrollToCard(idx)}
                className={`h-2 cursor-pointer rounded-full transition-all ${
                  idx === activeIndex
                    ? 'w-5 bg-[#C43A24]'
                    : 'w-2 bg-[#C9BEAC] hover:bg-[#59534B]'
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <p className="hidden text-xs text-[#6E6E6E] sm:block">
            마우스 휠·드래그로 좌우 탐색 · 클릭 시 열기
          </p>
          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollByStep(-1)}
              aria-label="이전 카드 보기"
              className="tap-target inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#DCD5C9] bg-white/80 text-sm font-bold text-[#1E1E1E] transition hover:border-[#C43A24] hover:text-[#C43A24]"
            >
              ←
            </button>
            <button
              type="button"
              onClick={() => scrollByStep(1)}
              aria-label="다음 카드 보기"
              className="tap-target inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#DCD5C9] bg-white/80 text-sm font-bold text-[#1E1E1E] transition hover:border-[#C43A24] hover:text-[#C43A24]"
            >
              →
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
