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
  { key: 'receipt', num: '04', short: '영수증', title: '절약 영수증 & SNS 카드' },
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
    accentText: 'text-[#1D4ED8]',
    posterBg: 'bg-[#EFF6FF]',
  },
  {
    key: 'routes',
    num: '02',
    tag: 'ROUTE',
    title: '최적 결제 경로',
    shortDesc: '공식 결합 최저가 자동 탐색',
    hoverDesc:
      '유독·T우주·KT구독·네이버 멤버십·연간권 등 63개 공식 경로를 대조해 가장 싼 합법 조합을 찾아줍니다.',
    accentText: 'text-[#059669]',
    posterBg: 'bg-[#ECFDF5]',
  },
  {
    key: 'swap',
    num: '03',
    tag: 'SWAP',
    title: '1클릭 동급 스왑',
    shortDesc: '더 저렴한 동급 대안 갈아타기',
    hoverDesc:
      '동반언급 데이터와 6개 AI 모델 합의 수를 기반으로, 하나만 바꿔도 매달 더 아끼는 동급 대안을 제안합니다.',
    accentText: 'text-[#E11D48]',
    posterBg: 'bg-[#FFF1F2]',
  },
  {
    key: 'receipt',
    num: '04',
    tag: 'RECEIPT',
    title: '절약 영수증 & SNS 카드',
    shortDesc: '3단 영수증과 공유용 결과 카드',
    hoverDesc:
      '월·연간·3년 절약액을 영수증과 PNG 공유 카드로 저장하고, 해지→가입 체크리스트와 캘린더 알림을 챙깁니다.',
    accentText: 'text-[#0F172A]',
    posterBg: 'bg-[#F8FAFC]',
  },
  {
    key: 'budget',
    num: '05',
    tag: 'BUDGET',
    title: '월 예산 맞춤 추천기',
    shortDesc: '예산 안에서 최강 가성비 꿀조합',
    hoverDesc:
      '원하는 월 예산(1만~6만 원)과 분야만 고르면 AI·OTT·음악·독서 최강 조합 3가지를 즉시 추천합니다.',
    accentText: 'text-[#0284C7]',
    posterBg: 'bg-[#E0F2FE]',
  },
  {
    key: 'benefits',
    num: '06',
    tag: 'PERKS',
    title: '숨은 혜택 역추천',
    shortDesc: '놓치고 있는 무료·할인 구독 발굴',
    hoverDesc:
      '이미 가진 통신사·멤버십·대학생 조건과 카드로 공짜 또는 특가로 쓸 수 있는 미선택 구독을 역추천합니다.',
    accentText: 'text-[#0F766E]',
    posterBg: 'bg-[#ECFEFF]',
  },
  {
    key: 'split',
    num: '07',
    tag: 'SPLIT',
    title: '합법적 1/N 공유 정산기',
    shortDesc: '공식 동시접속 기준 1인당 계산',
    hoverDesc:
      '비공식 계정공유 위험을 피하고 공식 동시접속 인원 기준 1인 실부담액과 단톡방 정산 문구를 바로 복사합니다.',
    accentText: 'text-[#E11D48]',
    posterBg: 'bg-[#0F172A]',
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

  // Convert vertical mouse wheel to smooth horizontal scroll on desktop gallery
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 4) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY * 1.15;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Track active card & horizontal progress ratio
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const onScroll = () => {
      const maxScroll = Math.max(1, el.scrollWidth - el.clientWidth);
      const ratio = Math.min(1, Math.max(0, el.scrollLeft / maxScroll));
      setScrollProgress(ratio);
      setActiveIndex(Math.min(CARDS.length - 1, Math.round(ratio * (CARDS.length - 1))));
    };
    onScroll();
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  const scrollByStep = (dir: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(300, Math.round(el.clientWidth * 0.62));
    el.scrollBy({ left: dir * step, behavior: reduced ? 'auto' : 'smooth' });
  };

  const scrollToCard = (idx: number) => {
    const el = trackRef.current;
    if (!el) return;
    const child = el.children.item(idx) as HTMLElement | null;
    if (!child) return;
    el.scrollTo({
      left: Math.max(0, child.offsetLeft - 32),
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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') scrollByStep(1);
    if (e.key === 'ArrowLeft') scrollByStep(-1);
  };

  const renderPoster = (card: GalleryCardDef) => {
    switch (card.key) {
      case 'picker':
        return (
          <div className="flex h-full flex-col justify-between p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[#1D4ED8]">
              <span>{carrierLabel}</span>
              <span className="rounded-full bg-[#1D4ED8] px-2 py-0.5 text-[11px] text-white tabular-nums">
                {result.selectedBrandIds.length}개 선택
              </span>
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap gap-1.5">
                {['AI', 'OTT', '음악', '독서'].map((label) => (
                  <span
                    key={label}
                    className="rounded-md border border-[#BFDBFE] bg-white/90 px-2 py-1 text-[11px] font-bold text-[#0F172A]"
                  >
                    {label}
                  </span>
                ))}
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#DBEAFE]">
                <div className="h-full w-3/4 rounded-full bg-[#1D4ED8]" />
              </div>
            </div>
          </div>
        );
      case 'routes':
        return (
          <div className="flex h-full flex-col justify-between p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[#059669]">
              <span>최저 공식 경로</span>
              <span className="rounded-full bg-[#059669] px-2 py-0.5 text-[11px] text-white tabular-nums">
                {result.chosenOffers.length}건 조합
              </span>
            </div>
            <div className="tabular-nums">
              <p className="text-xs text-[#475569] line-through">
                정가 월 {result.directTotalKrw.toLocaleString('ko-KR')}원
              </p>
              <p className="font-display mt-0.5 text-2xl font-bold text-[#059669]">
                월 {result.optimalTotalKrw.toLocaleString('ko-KR')}원
              </p>
            </div>
          </div>
        );
      case 'swap':
        return (
          <div className="relative h-full overflow-hidden">
            <div className="flex h-full flex-col justify-between p-4 text-[#E11D48]">
              <span className="text-xs font-bold">동급 대안 탐색</span>
              <div>
                {topSwap ? (
                  <>
                    <p className="text-xs font-semibold text-[#0F172A]">
                      {topSwap.fromBrandName} → {topSwap.toBrandName}
                    </p>
                    <p className="font-display mt-0.5 text-xl font-bold text-[#E11D48] tabular-nums">
                      -{topSwap.extraSavingsKrw.toLocaleString('ko-KR')}원/월
                    </p>
                  </>
                ) : (
                  <p className="text-sm font-bold text-[#0F172A]">
                    현재 최저가 구간
                  </p>
                )}
              </div>
            </div>
          </div>
        );
      case 'receipt':
        return (
          <div className="flex h-full flex-col justify-between border border-dashed border-[#CBD5E1] bg-white p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#475569]">
              <span>절약 영수증</span>
              <span className="text-[#1D4ED8]">PNG · SNS</span>
            </div>
            <div className="tabular-nums">
              <div className="mb-2 border-t border-dashed border-[#CBD5E1]" />
              <div className="inline-block -rotate-2 rounded-md border-2 border-[#E11D48] bg-[#FFF1F2] px-2.5 py-1 text-xs font-extrabold text-[#E11D48]">
                월 {Math.max(0, result.savingsVsDirectKrw).toLocaleString('ko-KR')}원 절약
              </div>
              <p className="mt-1.5 text-[11px] font-semibold text-[#475569]">
                3년 누적 {(Math.max(0, result.savingsVsDirectKrw) * 36).toLocaleString('ko-KR')}원
              </p>
            </div>
          </div>
        );
      case 'budget':
        return (
          <div className="flex h-full flex-col justify-between p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[#0284C7]">
              <span>예산 맞춤 조합</span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-[#0284C7] tabular-nums">
                1만~6만
              </span>
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-[#0F172A] tabular-nums">
                월 2.5만 원
              </p>
              <p className="mt-1 text-xs font-semibold text-[#0284C7]">
                AI + OTT 가성비 Top 3 추천
              </p>
            </div>
          </div>
        );
      case 'benefits':
        return (
          <div className="flex h-full flex-col justify-between p-4">
            <div className="flex items-center justify-between text-xs font-bold text-[#0F766E]">
              <span>숨은 혜택 발굴</span>
              <span className="rounded-full bg-[#0F766E] px-2 py-0.5 text-[11px] text-white tabular-nums">
                {hiddenBenefitCount}건 발견
              </span>
            </div>
            <div>
              <p className="text-sm font-extrabold text-[#0F172A]">
                내 조건으로 아끼는 구독
              </p>
              <p className="mt-1 text-xs text-[#475569]">
                멤버십 · 통신사 · 카드 · 대학생
              </p>
            </div>
          </div>
        );
      case 'split':
        return (
          <div className="flex h-full flex-col justify-between p-4 text-[#F8FAFC]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#34D399]">공식 1/N 정산</span>
              <span className="rounded-full bg-[#FB7185]/20 px-2 py-0.5 text-[11px] font-bold text-[#FB7185] tabular-nums">
                비공식 인용 {unofficialCount}건 주의
              </span>
            </div>
            <div>
              <p className="font-display text-2xl font-bold text-[#34D399] tabular-nums">
                2인 동시접속
              </p>
              <p className="mt-1 text-xs text-[#94A3B8]">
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
      className="flex min-h-[calc(100svh-56px)] flex-col justify-center overflow-x-clip px-0 py-6 sm:min-h-[calc(100svh-64px)] sm:py-8 2xl:min-h-[calc(100svh-76px)]"
    >
      {/* Headline & Desktop Controls */}
      <div className="mx-auto flex w-full max-w-[1840px] flex-wrap items-end justify-between gap-4 px-5 sm:px-8 lg:px-10 2xl:px-12">
        <div className="max-w-4xl">
          <h1 className="font-serif-kr text-2xl font-bold tracking-tight text-[#0F172A] break-keep sm:text-3xl lg:text-[38px] lg:leading-[1.18] 2xl:text-[44px]">
            흩어진 구독 혜택, 한눈에 비교하고 골라 담기
          </h1>
          <p className="mt-2 text-xs text-[#475569] break-keep sm:text-sm 2xl:text-[15px]">
            카드를 좌우로 밀어 7가지 도구를 둘러보세요. 마우스를 올리면 설명이 보이고, 누르면 해당 창이 열립니다.
          </p>
        </div>

        <div className="hidden items-center gap-2 sm:flex">
          <button
            type="button"
            onClick={() => scrollByStep(-1)}
            aria-label="이전 카드 보기"
            className="tap-target inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#DCE4EE] bg-white/85 text-base font-bold text-[#0F172A] shadow-sm transition hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => scrollByStep(1)}
            aria-label="다음 카드 보기"
            className="tap-target inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[#DCE4EE] bg-white/85 text-base font-bold text-[#0F172A] shadow-sm transition hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
          >
            →
          </button>
        </div>
      </div>

      {/* Horizontal Scrolling 7-Card Gallery Track */}
      <div
        ref={trackRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
        className="no-scrollbar mt-7 flex w-full cursor-grab snap-x snap-mandatory gap-4 overflow-x-auto px-5 pt-3 pb-10 active:cursor-grabbing sm:gap-5 sm:snap-proximity sm:px-8 lg:px-10 2xl:mt-10 2xl:gap-7 2xl:px-12"
      >
        {CARDS.map((card, idx) => (
          <button
            key={card.key}
            type="button"
            onClick={() => handleCardClick(card.key)}
            data-room-card={card.key}
            className={`gogung-glass-card group relative flex w-[82vw] max-w-[340px] shrink-0 cursor-pointer snap-start flex-col overflow-hidden rounded-2xl p-4 text-left sm:w-[300px] lg:w-[310px] 2xl:w-[360px] 2xl:p-5 ${
              idx % 2 === 1 ? 'md:translate-y-5' : ''
            }`}
          >
            {/* Card Header */}
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="font-mono-label font-bold text-[#64748B]">
                {card.num}
              </span>
              <span className={`font-mono-label text-[11px] font-bold ${card.accentText}`}>
                {card.tag}
              </span>
            </div>

            {/* Live Poster Area */}
            <div
              className={`gogung-visual-inner relative h-[188px] w-full overflow-hidden rounded-xl border border-[#DCE4EE]/80 sm:h-[206px] 2xl:h-[250px] ${card.posterBg}`}
            >
              {renderPoster(card)}

              {/* Desktop Hover Description Overlay */}
              <div
                className={`gallery-hover-overlay absolute inset-0 flex flex-col justify-between p-4 backdrop-blur-md ${
                  card.dark
                    ? 'bg-[#0F172A]/95 text-[#F8FAFC]'
                    : 'bg-white/95 text-[#0F172A]'
                }`}
              >
                <p className="text-[13px] leading-relaxed font-medium break-keep 2xl:text-sm">
                  {card.hoverDesc}
                </p>
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-extrabold ${
                    card.dark ? 'text-[#34D399]' : 'text-[#1D4ED8]'
                  }`}
                >
                  이 창 열기 →
                </span>
              </div>
            </div>

            {/* Card Footer */}
            <div className="mt-4 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-base font-extrabold tracking-tight text-[#0F172A] 2xl:text-lg">
                  {card.title}
                </h2>
                <p className="mt-1 text-xs text-[#475569] break-keep">
                  {card.shortDesc}
                </p>
              </div>
              <span
                aria-hidden="true"
                className="gogung-arrow mt-1 shrink-0 text-sm font-bold text-[#1D4ED8]"
              >
                →
              </span>
            </div>

            {/* Always-visible open hint on touch/mobile */}
            <div className="mt-3 text-xs font-bold text-[#1D4ED8] md:hidden">
              열어보기 →
            </div>
          </button>
        ))}
      </div>

      {/* Bottom Progress Rail & Jump Dots */}
      <div className="mx-auto flex w-full max-w-[1840px] flex-wrap items-center justify-between gap-4 px-5 sm:px-8 lg:px-10 2xl:px-12">
        <div className="flex items-center gap-3">
          <span className="font-mono-label text-xs font-bold text-[#0F172A] tabular-nums">
            {activeIndex + 1} / {CARDS.length}
          </span>
          <div className="relative h-1.5 w-36 overflow-hidden rounded-full bg-[#DCE4EE] sm:w-52">
            <div
              className="absolute inset-y-0 left-0 rounded-full bg-[#1D4ED8] transition-all duration-200"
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
                    ? 'w-5 bg-[#1D4ED8]'
                    : 'w-2 bg-[#CBD5E1] hover:bg-[#64748B]'
                }`}
              />
            ))}
          </div>
        </div>
        <p className="text-xs text-[#64748B]">
          마우스 휠 또는 드래그로 좌우 이동 · 카드 클릭 시 아래로 열림
        </p>
      </div>
    </section>
  );
}
