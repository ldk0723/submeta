import { useEffect, useRef, useState } from 'react';
import { PRESETS } from '../engine/catalog';
import { useSlidingIndicator } from '../hooks/useMotion';
import type { PresetDef, SnapshotData } from '../engine/types';
import { ROOM_ORDER, type RoomKey } from './HorizontalGallery';

interface HeroAuditHeaderProps {
  snapshot: SnapshotData | null;
  fxRate: number;
  sourceLabel?: string;
  activeTab?: 'receipt' | 'audit';
  onTabChange?: (tab: 'receipt' | 'audit') => void;
  rankChangeNotice: string | null;
  onDismissNotice: () => void;
  activeRoom?: RoomKey | null;
  onSelectRoom?: (room: RoomKey | null) => void;
  onOpenProof?: () => void;
  activePresetId?: string | null;
  onApplyPreset?: (preset: PresetDef) => void;
  onReset?: () => void;
}

export function HeroAuditHeader({
  snapshot,
  fxRate,
  activeTab,
  onTabChange,
  rankChangeNotice,
  onDismissNotice,
  activeRoom = null,
  onSelectRoom,
  onOpenProof,
  activePresetId,
  onApplyPreset,
  onReset,
}: HeroAuditHeaderProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);
  const indicator = useSlidingIndicator(navRef, activeRoom ?? 'gallery');

  const weekStart = snapshot?.weekStart ?? '2026-12-27';
  const totalQuestions = snapshot?.totalQuestions;
  const proofLabel = totalQuestions
    ? `AI ${totalQuestions}문항 사각지대`
    : 'AI 검증 근거';

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  const handleSelectRoom = (room: RoomKey | null) => {
    if (onSelectRoom) {
      onSelectRoom(room);
    } else if (onTabChange) {
      onTabChange(room === 'receipt' ? 'receipt' : 'audit');
    }
    setDrawerOpen(false);
  };

  const handleOpenProof = () => {
    if (onOpenProof) {
      onOpenProof();
    } else if (onTabChange) {
      onTabChange('audit');
    }
    setDrawerOpen(false);
  };

  const inRoom = activeRoom !== null || Boolean(activeTab);

  return (
    <>
      <header
        className={`sticky top-0 transition-all duration-300 ${
          drawerOpen ? 'z-[70]' : 'z-30'
        } ${
          inRoom || drawerOpen
            ? 'border-b border-[#DCD5C9] bg-[#EFECE7]/92 text-[#1C1B19] backdrop-blur-md'
            : 'border-b border-[#DCD5C9]/60 bg-[#EFECE7]/72 text-[#1C1B19] backdrop-blur-sm'
        }`}
      >
        <div className="mx-auto flex h-14 max-w-[1840px] items-center justify-between gap-2 px-4 sm:h-16 sm:px-6 lg:px-8 2xl:h-[76px] 2xl:px-10">
          <button
            type="button"
            onClick={() => handleSelectRoom(null)}
            className="flex min-w-0 shrink-0 cursor-pointer items-center gap-2 text-left"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-[#1E1E1E] bg-[#F7F3EC] font-serif-kr text-xs font-bold text-[#1E1E1E]">
              S
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-serif-kr text-[17px] font-bold tracking-tight text-[#1E1E1E] sm:text-[19px]">
                구독메타
              </span>
              <span className="font-en-sub mt-0.5 text-[8px] font-semibold text-[#6E6E6E]">
                SubMeta
              </span>
            </span>
          </button>

          {/* 7-Room Desktop Quick Switcher */}
          <nav
            ref={navRef}
            aria-label="서비스 창 이동"
            className="relative hidden h-full items-stretch gap-3 lg:flex xl:gap-5"
          >
            {ROOM_ORDER.map((room) => {
              const active = activeRoom === room.key;
              return (
                <button
                  key={room.key}
                  type="button"
                  data-tab-key={room.key}
                  onClick={() => handleSelectRoom(room.key)}
                  className={`relative flex cursor-pointer items-center gap-1 text-[13px] font-bold whitespace-nowrap transition-colors ${
                    active
                      ? 'text-[#C43A24]'
                      : 'text-[#59534B] hover:text-[#1C1B19]'
                  }`}
                >
                  <span className="font-mono-label text-[10px] opacity-70">
                    {room.num}
                  </span>
                  <span>{room.short}</span>
                </button>
              );
            })}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 left-0 h-[2.5px] rounded-full bg-[#C43A24] transition-[transform,width,opacity] duration-300"
              style={{
                width: indicator.ready && activeRoom ? `${indicator.width}px` : '0px',
                transform: `translateX(${indicator.left}px)`,
                opacity: indicator.ready && activeRoom ? 1 : 0,
                transitionTimingFunction: 'var(--ease-gogung)',
              }}
            />
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleOpenProof}
              className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-[#E5B0A8] bg-[#FAEAE7] px-3 py-1.5 text-xs font-bold text-[#C43A24] transition hover:bg-[#F3D7D2] sm:inline-flex"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#146B4A]" aria-hidden="true" />
              <span>{proofLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              aria-label={drawerOpen ? '전체 메뉴 닫기' : '전체 메뉴 열기'}
              aria-expanded={drawerOpen}
              aria-controls="sitemap-drawer"
              className={`nav-morph-btn ${drawerOpen ? 'is-open' : ''}`}
            >
              <span className="nav-morph-mid" aria-hidden="true" />
            </button>
          </div>
        </div>

        {rankChangeNotice && (
          <div
            role="status"
            className="border-t border-[#E5B0A8] bg-[#FAEAE7] px-4 py-2 text-center text-xs font-semibold text-[#C43A24]"
          >
            <span>{rankChangeNotice}</span>
            <button
              type="button"
              onClick={onDismissNotice}
              className="ml-3 cursor-pointer underline"
            >
              닫기
            </button>
          </div>
        )}
      </header>

      {/* Slide-out Sitemap Drawer */}
      <div
        id="sitemap-drawer"
        aria-hidden={!drawerOpen}
        className={`sitemap-backdrop ${drawerOpen ? 'is-open' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) setDrawerOpen(false);
        }}
      >
        <div className="sitemap-panel overflow-y-auto p-6">
          <div>
            <div className="flex items-center justify-between border-b border-[#DCD5C9] pb-4">
              <div>
                <p className="text-xs font-bold text-[#C43A24]">전체 메뉴</p>
                <p className="text-lg font-extrabold text-[#1C1B19]">구독메타 7개 도구</p>
              </div>
              <button
                type="button"
                onClick={() => handleSelectRoom(null)}
                className="cursor-pointer rounded-full border border-[#DCD5C9] bg-[#F7F3EC] px-3 py-1.5 text-xs font-bold text-[#1C1B19] hover:border-[#C43A24]"
              >
                갤러리 홈
              </button>
            </div>

            <div className="mt-4 divide-y divide-[#DCD5C9]">
              {ROOM_ORDER.map((room) => (
                <button
                  key={room.key}
                  type="button"
                  onClick={() => handleSelectRoom(room.key)}
                  className="sitemap-link flex w-full cursor-pointer items-center justify-between py-3.5 text-left"
                >
                  <span className="flex items-center gap-3">
                    <span className="font-mono-label text-xs font-bold text-[#C43A24]">
                      {room.num}
                    </span>
                    <span
                      className={`text-sm font-bold ${
                        activeRoom === room.key ? 'text-[#C43A24]' : 'text-[#1C1B19]'
                      }`}
                    >
                      {room.title}
                    </span>
                  </span>
                  <span className="text-xs font-bold text-[#6E6E6E]">열기 →</span>
                </button>
              ))}
            </div>

            <div className="mt-6">
              <button
                type="button"
                onClick={handleOpenProof}
                className="tap-target w-full cursor-pointer rounded-xl border border-[#E5B0A8] bg-[#FAEAE7] px-4 py-2.5 text-xs font-bold text-[#C43A24] hover:bg-[#F3D7D2]"
              >
                {proofLabel} (GenRank 검증 서랍)
              </button>
            </div>

            {onApplyPreset && (
              <div className="mt-6">
                <p className="mb-2 text-xs font-bold text-[#6E6E6E]">빠른 조합 프리셋</p>
                <div className="flex flex-wrap gap-2">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onApplyPreset(preset);
                        setDrawerOpen(false);
                      }}
                      className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-bold ${
                        activePresetId === preset.id
                          ? 'border-[#C43A24] bg-[#C43A24] text-white'
                          : 'border-[#DCD5C9] bg-[#F7F3EC] text-[#1C1B19]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                  {onReset && (
                    <button
                      type="button"
                      onClick={() => {
                        onReset();
                        setDrawerOpen(false);
                      }}
                      className="cursor-pointer rounded-full border border-[#E5B0A8] bg-[#FAEAE7] px-3 py-1.5 text-xs font-bold text-[#C43A24]"
                    >
                      초기화
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 border-t border-[#DCD5C9] pt-4 text-xs text-[#6E6E6E] tabular-nums">
            출처: GenRank.com · {weekStart} · 1$ ≈ {Math.round(fxRate).toLocaleString('ko-KR')}원
          </div>
        </div>
      </div>
    </>
  );
}
