import { useEffect, useMemo, useState } from 'react';
import { ExhibitionStrip } from './components/ExhibitionStrip';
import { FlexibilityAuditTab } from './components/FlexibilityAuditTab';
import { HeroAuditHeader } from './components/HeroAuditHeader';
import { ReceiptSidebar } from './components/ReceiptSidebar';
import { RouteAndSwapPanel } from './components/RouteAndSwapPanel';
import { SubscriptionPicker } from './components/SubscriptionPicker';
import {
  BRAND_BY_ID,
  CATALOG_CHECKED_AT,
  DEFAULT_FX_RATE,
  GENRANK_DISCLAIMER,
  PRESETS,
} from './engine/catalog';
import { computeFlexibilityScores } from './engine/flexibility';
import { optimizeBundle } from './engine/optimizer';
import { parseShareQuery, serializeShareQuery } from './engine/shareState';
import { findSwapSuggestions } from './engine/swap';
import { usePrefersReducedMotion, useScrollBottom } from './hooks/useMotion';
import type {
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

  const def = PRESETS[0]; // office-ai-yt (3초 첫 화면 가치 전달)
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
  const isAtBottom = useScrollBottom(48);
  const [veilReady, setVeilReady] = useState(false);
  const [activeTab, setActiveTab] = useState<'receipt' | 'audit'>('receipt');
  const [pickerFilter, setPickerFilter] = useState<'all' | UiCategory>('all');
  const [selectedBrandIds, setSelectedBrandIds] = useState<string[]>(
    initial.brandIds,
  );
  const [constraints, setConstraints] = useState<UserConstraints>(
    initial.constraints,
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(
    initial.presetId,
  );
  const [snapshot, setSnapshot] = useState<SnapshotData | null>(null);
  const [fxRate, setFxRate] = useState<number>(DEFAULT_FX_RATE);
  const [sourceLabel, setSourceLabel] = useState<string>('스냅샷');
  const [swapAppliedBanner, setSwapAppliedBanner] = useState<string | null>(
    null,
  );
  const [preSwapBrands, setPreSwapBrands] = useState<string[] | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [rankChangeNotice, setRankChangeNotice] = useState<string | null>(null);
  const [isReceiptVisible, setIsReceiptVisible] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>(
    () => {
      try {
        const raw = localStorage.getItem(STORAGE_STEPS_KEY);
        return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
      } catch {
        return {};
      }
    },
  );

  // Non-blocking Gogung curatorial mount veil fade-out
  useEffect(() => {
    if (reducedMotion) {
      setVeilReady(true);
      return;
    }
    const raf = window.requestAnimationFrame(() => setVeilReady(true));
    return () => window.cancelAnimationFrame(raf);
  }, [reducedMotion]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  // Fetch /api/edition once on mount (always fast SWR response)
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
        setSourceLabel(
          data.source === 'live'
            ? '실시간 동기화'
            : data.source === 'fallback'
              ? '보관 스냅샷'
              : '최신 스냅샷',
        );

        // Compare returning-visit AI rank snapshot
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
          // ignore storage quota errors
        }
      })
      .catch(() => {
        if (active) setSourceLabel('오프라인 기준');
      });
    return () => {
      active = false;
    };
  }, []);

  // Hide mobile sticky bottom bar once user scrolls into the receipt itself
  useEffect(() => {
    if (activeTab !== 'receipt' || typeof IntersectionObserver === 'undefined') {
      setIsReceiptVisible(false);
      return;
    }
    const target = document.getElementById('receipt-panel');
    if (!target) return;
    const observer = new IntersectionObserver(
      (entries) => {
        setIsReceiptVisible(entries.some((e) => e.isIntersecting));
      },
      { threshold: 0.15 },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [activeTab]);

  // Keep URL query synchronized for instant sharing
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
    window.history.replaceState(null, '', `${window.location.pathname}${query}`);
  }, [selectedBrandIds, constraints, swapAppliedBanner]);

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
    () => optimizeBundle(selectedBrandIds, effectiveConstraints),
    [selectedBrandIds, effectiveConstraints],
  );

  const swaps = useMemo(
    () =>
      snapshot
        ? findSwapSuggestions(selectedBrandIds, effectiveConstraints, snapshot)
        : [],
    [selectedBrandIds, effectiveConstraints, snapshot],
  );

  const flexibilityScores = useMemo(
    () =>
      snapshot
        ? computeFlexibilityScores(snapshot, effectiveConstraints)
        : [],
    [snapshot, effectiveConstraints],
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
    setActiveTab('receipt');
  };

  const handleReset = () => {
    setActivePresetId(null);
    setSelectedBrandIds([]);
    setSwapAppliedBanner(null);
    setPreSwapBrands(null);
    setConstraints({
      carrier: 'MVNO',
      allowAds: true,
      allowContract: false,
      allowAnnual: false,
      isStudent: false,
      ownedMemberships: [],
      uplusVip: false,
    });
  };

  const handleApplySwap = (swap: SwapSuggestion) => {
    setPreSwapBrands(selectedBrandIds);
    setSelectedBrandIds(swap.nextBrandIds);
    setActivePresetId(null);
    setSwapAppliedBanner(
      `${swap.fromBrandName} → ${swap.toBrandName} 대안 적용 (월 ${swap.extraSavingsKrw.toLocaleString('ko-KR')}원 추가 절약)`,
    );
  };

  const handleUndoSwap = () => {
    if (!preSwapBrands) return;
    setSelectedBrandIds(preSwapBrands);
    setPreSwapBrands(null);
    setSwapAppliedBanner(null);
  };

  const handleToggleStep = (key: string) => {
    setCheckedSteps((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(STORAGE_STEPS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSaveCombo = () => {
    try {
      localStorage.setItem(
        STORAGE_SAVED_KEY,
        JSON.stringify({
          brandIds: selectedBrandIds,
          constraints,
          savedAt: new Date().toISOString(),
        }),
      );
      showToast('이 브라우저에 현재 조합을 저장했습니다.');
    } catch {
      showToast('저장 공간이 부족해 보관하지 못했습니다.');
    }
  };

  const handleCopyLink = async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('공유 링크를 복사했습니다.');
    } catch {
      showToast('주소창 URL을 복사해 공유할 수 있습니다.');
    }
  };

  const handleAddBrandFromTab2 = (brandId: string) => {
    if (!selectedBrandIds.includes(brandId) && BRAND_BY_ID[brandId]) {
      setSelectedBrandIds((prev) => [...prev, brandId]);
      setActivePresetId(null);
    }
    setActiveTab('receipt');
  };

  const weekStart = snapshot?.weekStart ?? '2026-12-27';
  const methodologyVersion = snapshot?.methodologyVersion ?? '7.3';

  const showMobileDock = activeTab === 'receipt' && !isReceiptVisible;

  return (
    <div className="min-h-screen text-[var(--ink-primary)]">
      {/* Non-blocking curatorial mount veil (Gogung #loader motif) */}
      <div
        aria-hidden="true"
        className={`curatorial-veil ${veilReady ? 'is-ready' : ''}`}
      >
        <span className="curatorial-veil-ring" />
      </div>

      <HeroAuditHeader
        snapshot={snapshot}
        fxRate={fxRate}
        sourceLabel={sourceLabel}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        rankChangeNotice={rankChangeNotice}
        onDismissNotice={() => setRankChangeNotice(null)}
        activePresetId={activePresetId}
        onApplyPreset={handleApplyPreset}
        onReset={handleReset}
      />

      <main className="mx-auto max-w-[1280px] px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
        <div key={activeTab} className="animate-gallery-fade">
          {activeTab === 'receipt' ? (
            <>
              <ExhibitionStrip
                snapshot={snapshot}
                result={result}
                swaps={swaps}
                activeFilter={pickerFilter}
                onSelectFilter={setPickerFilter}
                onOpenAuditTab={() => setActiveTab('audit')}
                onScrollToSection={scrollToSection}
              />

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
                <div className="space-y-5">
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
                  />
                  <RouteAndSwapPanel
                    result={result}
                    swaps={swaps}
                    onApplySwap={handleApplySwap}
                    swapAppliedBanner={swapAppliedBanner}
                    onUndoSwap={preSwapBrands ? handleUndoSwap : null}
                  />
                </div>

                <ReceiptSidebar
                  result={result}
                  constraints={constraints}
                  weekStart={weekStart}
                  methodologyVersion={methodologyVersion}
                  fxRate={fxRate}
                  checkedSteps={checkedSteps}
                  onToggleStep={handleToggleStep}
                  onSaveCombo={handleSaveCombo}
                  onCopyLink={handleCopyLink}
                  actionMessage={actionMessage}
                />
              </div>
            </>
          ) : (
            <FlexibilityAuditTab
              snapshot={snapshot}
              flexibilityScores={flexibilityScores}
              selectedBrandIds={selectedBrandIds}
              onAddBrandToReceipt={handleAddBrandFromTab2}
            />
          )}
        </div>
      </main>

      {/* Gogung soft bottom scroll-end veil (hidden on mobile while sticky dock is visible) */}
      <div
        aria-hidden="true"
        className={`scr-end-veil ${isAtBottom ? 'is-end' : ''} ${
          showMobileDock ? 'hidden lg:block' : ''
        }`}
      />

      {/* Mobile sticky savings dock (auto-hides when already reading receipt) */}
      {showMobileDock && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-white/12 bg-[#1C1B19]/94 px-4 py-3 text-[#F5F2EC] shadow-[0_-10px_28px_rgba(28,27,25,0.28)] backdrop-blur-md lg:hidden">
          <div className="min-w-0 tabular-nums">
            <div className="font-mono-label text-[9px] font-bold text-[var(--studio-muted)]">
              OPTIMAL MONTHLY
            </div>
            <div className="flex items-baseline gap-1.5 truncate">
              <span className="font-display text-lg font-bold text-[var(--save-emerald-bright)]">
                월 {result.optimalTotalKrw.toLocaleString('ko-KR')}원
              </span>
              {result.savingsVsDirectKrw > 0 && (
                <span className="text-[11px] font-bold text-[#FF8F7A]">
                  -{result.savingsVsDirectKrw.toLocaleString('ko-KR')}원
                </span>
              )}
            </div>
          </div>
          <a
            href="#receipt-panel"
            className="tap-target inline-flex shrink-0 items-center rounded-xl bg-[#F7F3EC] px-4 py-2 text-xs font-extrabold text-[#1E1E1E]"
          >
            영수증 보기 ↓
          </a>
        </div>
      )}

      {/* Museum-Paper Editorial Footer */}
      <footer className="mt-10 border-t border-[#1E1E1E]/12 bg-[#E6E0D6]/85 text-[#59534B]">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 py-7 text-xs sm:flex-row sm:items-end sm:justify-between sm:px-6 lg:px-8">
          <div>
            <div className="font-serif-kr text-sm font-bold text-[#1E1E1E]">
              구독메타 · <span className="font-en-sub text-[11px] font-semibold">SUBMETA</span>
            </div>
            <div className="mt-1 tabular-nums">
              <strong className="text-[#1E1E1E]">출처: GenRank.com</strong> ({weekStart} · methodology v
              {methodologyVersion}) · 공식 요금 확인 기준일: {CATALOG_CHECKED_AT}
            </div>
          </div>
          <p className="max-w-lg text-[11px] leading-relaxed break-keep">
            {GENRANK_DISCLAIMER}
          </p>
        </div>
      </footer>
    </div>
  );
}
