import { useEffect, useMemo, useState } from 'react';
import { BudgetRoom } from './components/BudgetRoom';
import { GenRankProofDrawer } from './components/GenRankProofDrawer';
import { HeroAuditHeader } from './components/HeroAuditHeader';
import { HiddenBenefitsRoom } from './components/HiddenBenefitsRoom';
import {
  HorizontalGallery,
  ROOM_ORDER,
  type RoomKey,
} from './components/HorizontalGallery';
import { ReceiptSidebar } from './components/ReceiptSidebar';
import { RouteAndSwapPanel } from './components/RouteAndSwapPanel';
import { SplitRoom } from './components/SplitRoom';
import { SubscriptionPicker } from './components/SubscriptionPicker';
import {
  BRAND_BY_ID,
  DEFAULT_CATALOG,
  DEFAULT_FX_RATE,
  GENRANK_DISCLAIMER,
  PRESETS,
} from './engine/catalog';
import { validateCatalogLedger } from './engine/catalogSchema';
import { computeFlexibilityScores } from './engine/flexibility';
import { findHiddenBenefits } from './engine/hiddenBenefits';
import { optimizeBundle } from './engine/optimizer';
import { parseShareQuery, serializeShareQuery } from './engine/shareState';
import { findSwapSuggestions } from './engine/swap';
import { usePrefersReducedMotion } from './hooks/useMotion';
import type {
  CatalogLedger,
  PresetDef,
  SnapshotData,
  SwapSuggestion,
  UiCategory,
  UserConstraints,
} from './engine/types';

interface EditionResponse extends SnapshotData {
  fxRate?: number;
  source?: 'snapshot' | 'live' | 'fallback';
}

const STORAGE_SAVED_KEY = 'submeta:saved-combo';
const STORAGE_STEPS_KEY = 'submeta:checked-steps';
const STORAGE_RANKS_KEY = 'submeta:last-ranks';
const STORAGE_CARDS_KEY = 'submeta:owned-cards';

const VALID_ROOMS = new Set<RoomKey>(ROOM_ORDER.map((r) => r.key));

function readRoomFromUrl(): RoomKey | null {
  const params = new URLSearchParams(window.location.search);
  const v = params.get('view') as RoomKey | null;
  return v && VALID_ROOMS.has(v) ? v : null;
}

function loadInitialState(): {
  brandIds: string[];
  constraints: UserConstraints;
  presetId: string | null;
} {
  const fromUrl = parseShareQuery(window.location.search);
  if (fromUrl) {
    return {
      brandIds: fromUrl.brandIds,
      constraints: {
        carrier: fromUrl.carrier,
        allowAds: fromUrl.allowAds,
        allowContract: fromUrl.allowContract,
        allowAnnual: fromUrl.allowAnnual,
        isStudent: fromUrl.isStudent,
        ownedMemberships: fromUrl.ownedMemberships,
        uplusVip: fromUrl.uplusVip,
      },
      presetId: null,
    };
  }

  try {
    const savedRaw = localStorage.getItem(STORAGE_SAVED_KEY);
    if (savedRaw) {
      const saved = JSON.parse(savedRaw) as {
        brandIds?: unknown;
        constraints?: Partial<UserConstraints>;
      };
      const validIds = Array.isArray(saved.brandIds)
        ? saved.brandIds.filter(
            (id): id is string => typeof id === 'string' && Boolean(BRAND_BY_ID[id]),
          )
        : [];
      if (validIds.length > 0) {
        const sc = saved.constraints ?? {};
        return {
          brandIds: Array.from(new Set(validIds)),
          constraints: {
            carrier:
              sc.carrier === 'SKT' ||
              sc.carrier === 'KT' ||
              sc.carrier === 'LGU' ||
              sc.carrier === 'MVNO'
                ? sc.carrier
                : 'MVNO',
            allowAds: typeof sc.allowAds === 'boolean' ? sc.allowAds : true,
            allowContract:
              typeof sc.allowContract === 'boolean' ? sc.allowContract : false,
            allowAnnual:
              typeof sc.allowAnnual === 'boolean' ? sc.allowAnnual : false,
            isStudent: typeof sc.isStudent === 'boolean' ? sc.isStudent : false,
            ownedMemberships: Array.isArray(sc.ownedMemberships)
              ? sc.ownedMemberships.filter((m): m is string => typeof m === 'string')
              : [],
            uplusVip: typeof sc.uplusVip === 'boolean' ? sc.uplusVip : false,
          },
          presetId: null,
        };
      }
    }
  } catch {
    // ignore storage read errors
  }

  const def = PRESETS[0];
  return {
    brandIds: [...def.brandIds],
    constraints: {
      carrier: def.constraints.carrier ?? 'MVNO',
      allowAds: def.constraints.allowAds ?? true,
      allowContract: def.constraints.allowContract ?? false,
      allowAnnual: def.constraints.allowAnnual ?? false,
      isStudent: def.constraints.isStudent ?? false,
      ownedMemberships: def.constraints.ownedMemberships ?? [],
      uplusVip: def.constraints.uplusVip ?? false,
    },
    presetId: def.id,
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);
  const reducedMotion = usePrefersReducedMotion();
  const [veilReady, setVeilReady] = useState(false);
  const [activeRoom, setActiveRoom] = useState<RoomKey | null>(() => readRoomFromUrl());
  const [proofOpen, setProofOpen] = useState(false);
  const [pickerFilter, setPickerFilter] = useState<'all' | UiCategory>('all');
  const [selectedBrandIds, setSelectedBrandIds] = useState<string[]>(initial.brandIds);
  const [constraints, setConstraints] = useState<UserConstraints>(initial.constraints);
  const [activePresetId, setActivePresetId] = useState<string | null>(initial.presetId);
  const [snapshot, setSnapshot] = useState<SnapshotData | null>(null);
  const [catalog, setCatalog] = useState<CatalogLedger>(DEFAULT_CATALOG);
  const [fxRate, setFxRate] = useState<number>(DEFAULT_FX_RATE);
  const [swapAppliedBanner, setSwapAppliedBanner] = useState<string | null>(null);
  const [preSwapBrands, setPreSwapBrands] = useState<string[] | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [rankChangeNotice, setRankChangeNotice] = useState<string | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_STEPS_KEY);
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });
  const [ownedCardIds, setOwnedCardIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_CARDS_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // Non-blocking mount veil fade-out
  useEffect(() => {
    if (reducedMotion) {
      setVeilReady(true);
      return;
    }
    const raf = window.requestAnimationFrame(() => setVeilReady(true));
    return () => window.cancelAnimationFrame(raf);
  }, [reducedMotion]);

  // Browser back/forward sync for ?view=
  useEffect(() => {
    const onPopState = () => setActiveRoom(readRoomFromUrl());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Fetch /api/edition once on mount
  useEffect(() => {
    let active = true;
    fetch('/api/edition')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('load'))))
      .then((data: EditionResponse) => {
        if (!active) return;
        setSnapshot(data);
        if (typeof data.fxRate === 'number' && data.fxRate > 0) {
          setFxRate(data.fxRate);
        }
        try {
          const prevRaw = localStorage.getItem(STORAGE_RANKS_KEY);
          const currentMap: Record<string, number> = {};
          for (const cat of Object.values(data.categories)) {
            for (const r of cat.rankings.slice(0, 5)) {
              currentMap[`${cat.key}:${r.slug}`] = r.rank;
            }
          }
          if (prevRaw) {
            const prevMap = JSON.parse(prevRaw) as Record<string, number>;
            const changedCount = Object.entries(currentMap).filter(
              ([k, v]) => prevMap[k] !== undefined && prevMap[k] !== v,
            ).length;
            if (changedCount > 0) {
              setRankChangeNotice(
                `지난 방문 이후 주요 AI 추천 순위 ${changedCount}건이 변동되었습니다.`,
              );
            }
          }
          localStorage.setItem(STORAGE_RANKS_KEY, JSON.stringify(currentMap));
        } catch {
          // ignore storage errors
        }
      })
      .catch(() => {
        // fallback snapshot stays active
      });
    return () => {
      active = false;
    };
  }, []);

  // Fetch /api/catalog once on mount (fast SWR zero-redeploy sync)
  useEffect(() => {
    let active = true;
    fetch('/api/catalog')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('load'))))
      .then((data: { ledger?: unknown }) => {
        if (!active || !data?.ledger) return;
        const checked = validateCatalogLedger(data.ledger);
        if (checked.ok) {
          setCatalog(checked.ledger);
        }
      })
      .catch(() => {
        // bundled DEFAULT_CATALOG stays active
      });
    return () => {
      active = false;
    };
  }, []);

  // Keep share query parameters synchronized while preserving ?view=
  useEffect(() => {
    const query = serializeShareQuery({
      brandIds: selectedBrandIds,
      carrier: constraints.carrier,
      allowAds: constraints.allowAds,
      allowContract: constraints.allowContract,
      allowAnnual: constraints.allowAnnual,
      isStudent: constraints.isStudent,
      ownedMemberships: constraints.ownedMemberships,
      uplusVip: Boolean(constraints.uplusVip),
      swapApplied: Boolean(swapAppliedBanner),
    });
    const params = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query);
    if (activeRoom) {
      params.set('view', activeRoom);
    }
    window.history.replaceState(null, '', `${window.location.pathname}?${params.toString()}`);
  }, [selectedBrandIds, constraints, swapAppliedBanner, activeRoom]);

  const navigateRoom = (room: RoomKey | null) => {
    const params = new URLSearchParams(window.location.search);
    if (room) params.set('view', room);
    else params.delete('view');
    const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
    window.history.pushState(null, '', nextUrl);
    setActiveRoom(room);
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const effectiveConstraints = useMemo<UserConstraints>(
    () => ({
      ...constraints,
      fxRate,
      referenceDate: new Date(Date.now() + 9 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10),
    }),
    [constraints, fxRate],
  );

  const result = useMemo(
    () => optimizeBundle(selectedBrandIds, effectiveConstraints, catalog),
    [selectedBrandIds, effectiveConstraints, catalog],
  );

  const swaps = useMemo(
    () =>
      snapshot
        ? findSwapSuggestions(selectedBrandIds, effectiveConstraints, snapshot, catalog)
        : [],
    [selectedBrandIds, effectiveConstraints, snapshot, catalog],
  );

  const flexibilityScores = useMemo(
    () =>
      snapshot
        ? computeFlexibilityScores(snapshot, effectiveConstraints, catalog)
        : [],
    [snapshot, effectiveConstraints, catalog],
  );

  const hiddenBenefits = useMemo(
    () =>
      findHiddenBenefits({
        selectedBrandIds,
        constraints: effectiveConstraints,
        ownedCardIds,
        catalog,
      }),
    [selectedBrandIds, effectiveConstraints, ownedCardIds, catalog],
  );

  const flexMap = useMemo(
    () => new Map(flexibilityScores.map((f) => [f.brandId, f])),
    [flexibilityScores],
  );

  const showToast = (msg: string) => {
    setActionMessage(msg);
    setTimeout(() => {
      setActionMessage((cur) => (cur === msg ? null : cur));
    }, 2800);
  };

  const handleToggleBrand = (brandId: string) => {
    setActivePresetId(null);
    setSwapAppliedBanner(null);
    setPreSwapBrands(null);
    setSelectedBrandIds((prev) =>
      prev.includes(brandId)
        ? prev.filter((id) => id !== brandId)
        : [...prev, brandId],
    );
  };

  const handleUpdateConstraints = (patch: Partial<UserConstraints>) => {
    setActivePresetId(null);
    setConstraints((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleOwnedCard = (cardId: string) => {
    setOwnedCardIds((prev) => {
      const next = prev.includes(cardId)
        ? prev.filter((id) => id !== cardId)
        : [...prev, cardId];
      try {
        localStorage.setItem(STORAGE_CARDS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleApplyPreset = (preset: PresetDef) => {
    setActivePresetId(preset.id);
    setSelectedBrandIds([...preset.brandIds]);
    setConstraints({
      carrier: preset.constraints.carrier ?? 'MVNO',
      allowAds: preset.constraints.allowAds ?? true,
      allowContract: preset.constraints.allowContract ?? false,
      allowAnnual: preset.constraints.allowAnnual ?? false,
      isStudent: preset.constraints.isStudent ?? false,
      ownedMemberships: preset.constraints.ownedMemberships ?? [],
      uplusVip: preset.constraints.uplusVip ?? false,
    });
    setSwapAppliedBanner(null);
    setPreSwapBrands(null);
    showToast(`'${preset.label}' 조합을 적용했습니다.`);
  };

  const handleReset = () => {
    const def = PRESETS[0];
    setActivePresetId(def.id);
    setSelectedBrandIds([...def.brandIds]);
    setConstraints({
      carrier: def.constraints.carrier ?? 'MVNO',
      allowAds: def.constraints.allowAds ?? true,
      allowContract: def.constraints.allowContract ?? false,
      allowAnnual: def.constraints.allowAnnual ?? false,
      isStudent: def.constraints.isStudent ?? false,
      ownedMemberships: def.constraints.ownedMemberships ?? [],
      uplusVip: def.constraints.uplusVip ?? false,
    });
    setSwapAppliedBanner(null);
    setPreSwapBrands(null);
    showToast('기본 조합으로 초기화했습니다.');
  };

  const handleApplySwap = (swap: SwapSuggestion) => {
    setPreSwapBrands([...selectedBrandIds]);
    setSelectedBrandIds([...swap.nextBrandIds]);
    setActivePresetId(null);
    setSwapAppliedBanner(
      `${swap.fromBrandName} → ${swap.toBrandName} 적용 (월 ${swap.extraSavingsKrw.toLocaleString('ko-KR')}원 추가 절감)`,
    );
    showToast('동급 대안을 영수증에 적용했습니다.');
  };

  const handleUndoSwap = () => {
    if (!preSwapBrands) return;
    setSelectedBrandIds(preSwapBrands);
    setPreSwapBrands(null);
    setSwapAppliedBanner(null);
    showToast('이전 조합으로 되돌렸습니다.');
  };

  const handleToggleStep = (stepKey: string) => {
    setCheckedSteps((prev) => {
      const next = { ...prev, [stepKey]: !prev[stepKey] };
      try {
        localStorage.setItem(STORAGE_STEPS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleSaveCombo = () => {
    try {
      localStorage.setItem(
        STORAGE_SAVED_KEY,
        JSON.stringify({ brandIds: selectedBrandIds, constraints }),
      );
      showToast('브라우저에 현재 조합을 저장했습니다.');
    } catch {
      showToast('저장에 실패했습니다.');
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('공유 링크를 복사했습니다.');
    } catch {
      showToast('주소창 링크를 직접 복사해 주세요.');
    }
  };

  const handleAddBrandAndOpenReceipt = (brandId: string) => {
    if (!selectedBrandIds.includes(brandId)) {
      setSelectedBrandIds((prev) => [...prev, brandId]);
      setActivePresetId(null);
    }
    setProofOpen(false);
    navigateRoom('receipt');
    showToast(`${BRAND_BY_ID[brandId]?.name ?? brandId}을(를) 영수증에 담았습니다.`);
  };

  const handleApplyBudgetCombo = (brandIds: string[]) => {
    setSelectedBrandIds(brandIds);
    setActivePresetId(null);
    setSwapAppliedBanner(null);
    setPreSwapBrands(null);
    navigateRoom('receipt');
    showToast('예산 맞춤 추천 조합을 적용했습니다.');
  };

  const weekStart = snapshot?.weekStart ?? '2026-12-27';
  const methodologyVersion = snapshot?.methodologyVersion ?? '7.3';
  const carrierLabel =
    constraints.carrier === 'LGU'
      ? 'LG U+'
      : constraints.carrier === 'MVNO'
        ? '알뜰폰'
        : constraints.carrier;

  const currentRoomIdx = activeRoom
    ? ROOM_ORDER.findIndex((r) => r.key === activeRoom)
    : -1;
  const currentRoomMeta = currentRoomIdx >= 0 ? ROOM_ORDER[currentRoomIdx] : null;
  const prevRoom =
    currentRoomIdx > 0 ? ROOM_ORDER[currentRoomIdx - 1] : null;
  const nextRoom =
    currentRoomIdx >= 0 && currentRoomIdx < ROOM_ORDER.length - 1
      ? ROOM_ORDER[currentRoomIdx + 1]
      : null;

  return (
    <div className="min-h-screen text-[var(--ink-primary)]">
      {/* Non-blocking mount veil */}
      <div
        aria-hidden="true"
        className={`curatorial-veil ${veilReady ? 'is-ready' : ''}`}
      >
        <div className="curatorial-veil-ring" />
      </div>

      <HeroAuditHeader
        snapshot={snapshot}
        fxRate={fxRate}
        activeRoom={activeRoom}
        onSelectRoom={navigateRoom}
        onOpenProof={() => setProofOpen(true)}
        rankChangeNotice={rankChangeNotice}
        onDismissNotice={() => setRankChangeNotice(null)}
        activePresetId={activePresetId}
        onApplyPreset={handleApplyPreset}
        onReset={handleReset}
      />

      {activeRoom === null ? (
        <div className="flex h-[calc(100svh-56px)] flex-col overflow-hidden sm:h-[calc(100svh-64px)] 2xl:h-[calc(100svh-76px)]">
          <HorizontalGallery
            result={result}
            swaps={swaps}
            hiddenBenefitCount={hiddenBenefits.opportunities.length}
            carrierLabel={carrierLabel}
            unofficialCount={snapshot?.globalAudit.unofficialCitationCount ?? 0}
            onSelectRoom={navigateRoom}
          />
          <footer className="shrink-0 border-t border-[#1E1E1E]/10 bg-[#E6E0D6]/75 px-5 py-2.5 text-[11px] text-[#59534B] sm:px-8">
            <div className="mx-auto flex max-w-[1840px] flex-wrap items-center justify-between gap-2">
              <span className="tabular-nums">
                <strong className="text-[#1E1E1E]">출처: GenRank.com</strong> ({weekStart} · v{methodologyVersion}) · 요금 기준일: {catalog.catalogCheckedAt}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setProofOpen(true)}
                  className="cursor-pointer font-bold text-[#C43A24] underline underline-offset-2"
                >
                  AI 검증 근거 보기
                </button>
              </div>
            </div>
          </footer>
        </div>
      ) : (
        <>
          <main
            key={activeRoom}
            className="animate-room-drop mx-auto max-w-[1240px] space-y-6 px-4 pt-6 pb-16 sm:px-6 lg:px-8 xl:max-w-[1360px] 2xl:max-w-[1520px]"
          >
            {/* Room Navigation Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCD5C9] bg-white/80 px-4 py-3 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigateRoom(null)}
                  className="tap-target inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#DCD5C9] bg-[#F7F3EC] px-3.5 py-2 text-xs font-bold text-[#1C1B19] transition hover:border-[#C43A24] hover:text-[#C43A24]"
                >
                  ↑ 갤러리로
                </button>
                {currentRoomMeta && (
                  <div className="text-xs sm:text-sm">
                    <span className="font-mono-label mr-1.5 font-bold text-[#C43A24]">
                      {currentRoomMeta.num}
                    </span>
                    <span className="font-serif-kr font-bold text-[#1C1B19]">
                      {currentRoomMeta.title}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigateRoom('receipt')}
                  className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-[#A5D1BE] bg-[#E6F3ED] px-3 py-1.5 text-xs font-bold text-[#146B4A] tabular-nums sm:inline-flex"
                >
                  최적 월 {result.optimalTotalKrw.toLocaleString('ko-KR')}원
                </button>
                {prevRoom && (
                  <button
                    type="button"
                    onClick={() => navigateRoom(prevRoom.key)}
                    className="tap-target cursor-pointer rounded-xl border border-[#DCD5C9] bg-white px-3 py-2 text-xs font-bold text-[#59534B] hover:border-[#C43A24] hover:text-[#C43A24]"
                  >
                    ← {prevRoom.num}
                  </button>
                )}
                {nextRoom && (
                  <button
                    type="button"
                    onClick={() => navigateRoom(nextRoom.key)}
                    className="tap-target cursor-pointer rounded-xl border border-[#DCD5C9] bg-white px-3 py-2 text-xs font-bold text-[#59534B] hover:border-[#C43A24] hover:text-[#C43A24]"
                  >
                    {nextRoom.num} →
                  </button>
                )}
              </div>
            </div>

            {activeRoom === 'picker' && (
              <SubscriptionPicker
                selectedBrandIds={selectedBrandIds}
                onToggleBrand={handleToggleBrand}
                constraints={constraints}
                onUpdateConstraints={handleUpdateConstraints}
                flexMap={flexMap}
                activePresetId={activePresetId}
                onApplyPreset={handleApplyPreset}
                onReset={handleReset}
                filter={pickerFilter}
                onFilterChange={setPickerFilter}
                brands={catalog.brands}
                presets={catalog.presets}
              />
            )}

            {activeRoom === 'routes' && (
              <RouteAndSwapPanel
                mode="routes"
                result={result}
                swaps={swaps}
                onApplySwap={handleApplySwap}
                swapAppliedBanner={swapAppliedBanner}
                onUndoSwap={preSwapBrands ? handleUndoSwap : null}
              />
            )}

            {activeRoom === 'swap' && (
              <RouteAndSwapPanel
                mode="swap"
                result={result}
                swaps={swaps}
                onApplySwap={handleApplySwap}
                swapAppliedBanner={swapAppliedBanner}
                onUndoSwap={preSwapBrands ? handleUndoSwap : null}
              />
            )}

            {activeRoom === 'receipt' && (
              <ReceiptSidebar
                result={result}
                constraints={constraints}
                weekStart={weekStart}
                methodologyVersion={methodologyVersion}
                catalogCheckedAt={catalog.catalogCheckedAt}
                fxRate={fxRate}
                checkedSteps={checkedSteps}
                onToggleStep={handleToggleStep}
                onSaveCombo={handleSaveCombo}
                onCopyLink={handleCopyLink}
                actionMessage={actionMessage}
                onOpenProof={() => setProofOpen(true)}
              />
            )}

            {activeRoom === 'budget' && (
              <BudgetRoom
                constraints={effectiveConstraints}
                snapshot={snapshot}
                catalog={catalog}
                onApplyCombo={handleApplyBudgetCombo}
              />
            )}

            {activeRoom === 'benefits' && (
              <HiddenBenefitsRoom
                selectedBrandIds={selectedBrandIds}
                constraints={effectiveConstraints}
                ownedCardIds={ownedCardIds}
                catalog={catalog}
                onUpdateConstraints={handleUpdateConstraints}
                onToggleOwnedCard={handleToggleOwnedCard}
                onAddBrand={handleAddBrandAndOpenReceipt}
              />
            )}

            {activeRoom === 'split' && (
              <SplitRoom
                selectedBrandIds={selectedBrandIds}
                constraints={effectiveConstraints}
                snapshot={snapshot}
                catalog={catalog}
                onNotify={showToast}
              />
            )}

            {actionMessage && activeRoom !== 'receipt' && (
              <div
                role="status"
                className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#1C1B19] px-5 py-2.5 text-xs font-bold text-[#F7F3EC] shadow-xl"
              >
                {actionMessage}
              </div>
            )}
          </main>

          {/* Museum-Paper Editorial Footer (room pages) */}
          <footer className="border-t border-[#1E1E1E]/12 bg-[#E6E0D6]/85 text-[#59534B]">
            <div className="mx-auto flex max-w-[1520px] flex-col gap-3 px-5 py-6 text-xs sm:flex-row sm:items-center sm:justify-between sm:px-8">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <strong className="font-serif-kr text-[#1E1E1E]">구독메타 (SubMeta)</strong>
                  <span>·</span>
                  <span className="tabular-nums">
                    <strong className="text-[#1E1E1E]">출처: GenRank.com</strong> ({weekStart} · v{methodologyVersion}) · 요금 기준일: {catalog.catalogCheckedAt}
                  </span>
                  <button
                    type="button"
                    onClick={() => setProofOpen(true)}
                    className="cursor-pointer font-bold text-[#C43A24] underline underline-offset-2"
                  >
                    AI 검증 근거 보기
                  </button>
                </div>
                <p className="text-[11px] text-[#6E6E6E] break-keep">
                  {GENRANK_DISCLAIMER}
                </p>
              </div>
            </div>
          </footer>
        </>
      )}

      <GenRankProofDrawer
        open={proofOpen}
        onClose={() => setProofOpen(false)}
        snapshot={snapshot}
        flexibilityScores={flexibilityScores}
        selectedBrandIds={selectedBrandIds}
        onAddBrandToReceipt={handleAddBrandAndOpenReceipt}
      />
    </div>
  );
}
