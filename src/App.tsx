import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FetchStatus } from './components/DataStatusBanner';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader } from './components/SiteHeader';
import {
  computeAiModelProfiles,
  extractGenRankDiscoveries,
  extractWeeklyMovers,
  getDefaultConsensusBrandIds,
  type AiModelProfile,
} from './engine/aiTax';
import { validateCatalogLedger } from './engine/catalogSchema';
import { computeFlexibilityScores } from './engine/flexibility';
import { optimizeBundle } from './engine/optimizer';
import { parseShareQuery, serializeShareQuery } from './engine/shareState';
import { findSwapSuggestions } from './engine/swap';
import type {
  CatalogLedger,
  PresetDef,
  SnapshotData,
  SwapSuggestion,
  UiCategory,
  UserConstraints,
} from './engine/types';
import { usePrefersReducedMotion } from './hooks/useMotion';
import { BrandDetailPage } from './pages/BrandDetailPage';
import { BrandsPage } from './pages/BrandsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { CategoryDetailPage } from './pages/CategoryDetailPage';
import { HomePage } from './pages/HomePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { QuestionDetailPage } from './pages/QuestionDetailPage';
import { QuestionsPage } from './pages/QuestionsPage';
import { ToolPage } from './pages/ToolPage';
import { parseRoute, resolveRedirect, type RouteMatch } from './router';
import type { InitialSsrState } from './types/ssr';

export interface AppProps {
  initialState: InitialSsrState;
}

interface EditionApiResponse extends SnapshotData {
  fxRate?: number;
  source?: 'snapshot' | 'live' | 'fallback';
  stale?: boolean;
  lastRefreshedAt?: string | null;
}

interface CatalogApiResponse {
  ledger?: unknown;
  source?: 'local' | 'remote';
  stale?: boolean;
  lastRefreshedAt?: string | null;
}

const STORAGE_SAVED_KEY = 'submeta:saved-combo';
const STORAGE_STEPS_KEY = 'submeta:checked-steps';
const STORAGE_RANKS_KEY = 'submeta:last-ranks';
const STORAGE_CARDS_KEY = 'submeta:owned-cards';

const DEFAULT_BASE_CONSTRAINTS: UserConstraints = {
  carrier: 'MVNO',
  allowAds: true,
  allowContract: false,
  allowAnnual: false,
  isStudent: false,
  ownedMemberships: [],
  uplusVip: false,
};

function sanitizeBrandIds(ids: unknown, catalog: CatalogLedger): string[] {
  if (!Array.isArray(ids)) return [];
  const validSet = new Set(catalog.brands.map((b) => b.id));
  return Array.from(
    new Set(
      ids.filter((id): id is string => typeof id === 'string' && validSet.has(id)),
    ),
  );
}

function buildInitialSelection(
  search: string,
  snapshot: SnapshotData,
  catalog: CatalogLedger,
): {
  brandIds: string[];
  constraints: UserConstraints;
  modelId: string;
} {
  const fromQuery = parseShareQuery(search);
  if (fromQuery) {
    const validBrandIds = sanitizeBrandIds(fromQuery.brandIds, catalog);
    if (validBrandIds.length > 0) {
      return {
        brandIds: validBrandIds,
        constraints: {
          carrier: fromQuery.carrier,
          allowAds: fromQuery.allowAds,
          allowContract: fromQuery.allowContract,
          allowAnnual: fromQuery.allowAnnual,
          isStudent: fromQuery.isStudent,
          ownedMemberships: fromQuery.ownedMemberships,
          uplusVip: fromQuery.uplusVip,
        },
        modelId: fromQuery.modelId ?? 'consensus',
      };
    }
  }

  return {
    brandIds: getDefaultConsensusBrandIds(snapshot, catalog),
    constraints: { ...DEFAULT_BASE_CONSTRAINTS },
    modelId: 'consensus',
  };
}

function splitHref(href: string): {
  pathname: string;
  search: string;
  hash: string;
} {
  const hashIdx = href.indexOf('#');
  const hash = hashIdx >= 0 ? href.slice(hashIdx) : '';
  const withoutHash = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
  const queryIdx = withoutHash.indexOf('?');
  const pathname = (queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash) || '/';
  const search = queryIdx >= 0 ? withoutHash.slice(queryIdx) : '';
  return { pathname, search, hash };
}

function buildRankMap(data: SnapshotData): Record<string, number> {
  const currentMap: Record<string, number> = {};
  for (const cat of Object.values(data.categories)) {
    for (const r of cat.rankings.slice(0, 5)) {
      currentMap[`${cat.key}:${r.slug}`] = r.rank;
    }
  }
  return currentMap;
}

export default function App({ initialState }: AppProps) {
  const reducedMotion = usePrefersReducedMotion();

  const initialSelection = useMemo(
    () =>
      buildInitialSelection(
        initialState.search,
        initialState.snapshot,
        initialState.catalog,
      ),
    [initialState.search, initialState.snapshot, initialState.catalog],
  );

  const [pathname, setPathname] = useState<string>(initialState.pathname);
  const [search, setSearch] = useState<string>(initialState.search);
  const [route, setRoute] = useState<RouteMatch>(initialState.route);

  const [snapshot, setSnapshot] = useState<SnapshotData>(initialState.snapshot);
  const [catalog, setCatalog] = useState<CatalogLedger>(initialState.catalog);
  const [fxRate, setFxRate] = useState<number>(initialState.fxRate);
  const [referenceDate] = useState<string>(initialState.referenceDate);
  const [editionSource, setEditionSource] = useState<'snapshot' | 'live' | 'fallback'>(
    initialState.editionSource,
  );
  const [, setCatalogSource] = useState<'local' | 'remote'>(
    initialState.catalogSource,
  );
  const [, setEditionStale] = useState<boolean>(initialState.editionStale);
  const [, setCatalogStale] = useState<boolean>(initialState.catalogStale);
  const [, setLastRefreshedAt] = useState<string | null>(
    initialState.lastRefreshedAt,
  );

  const [fetchStatus, setFetchStatus] = useState<FetchStatus>(
    initialState.editionSource === 'fallback' ? 'fallback' : 'ready',
  );
  const [fetchError, setFetchError] = useState<string | null>(
    initialState.editionSource === 'fallback'
      ? '실시간 응답을 받지 못해 서버 저장 측정본을 표시합니다.'
      : null,
  );

  const [selectedBrandIds, setSelectedBrandIds] = useState<string[]>(
    initialSelection.brandIds,
  );
  const [constraints, setConstraints] = useState<UserConstraints>(
    initialSelection.constraints,
  );
  const [activeModelId, setActiveModelId] = useState<string>(
    initialSelection.modelId,
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [pickerFilter, setPickerFilter] = useState<'all' | UiCategory>('all');
  const [swapAppliedBanner, setSwapAppliedBanner] = useState<string | null>(null);
  const [preSwapBrands, setPreSwapBrands] = useState<string[] | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [rankChangeNotice, setRankChangeNotice] = useState<string | null>(null);

  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [ownedCardIds, setOwnedCardIds] = useState<string[]>([]);

  const hasUserInteractedRef = useRef(false);
  const toastTimerRef = useRef<number | null>(null);
  const slowTimerRef = useRef<number | null>(null);
  const reqIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const showToast = useCallback((msg: string) => {
    setActionMessage(msg);
    if (toastTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(toastTimerRef.current);
    }
    if (typeof window !== 'undefined') {
      toastTimerRef.current = window.setTimeout(() => {
        setActionMessage((cur) => (cur === msg ? null : cur));
      }, 2800);
    }
  }, []);

  // Client-only localStorage restoration after hydration
  useEffect(() => {
    try {
      const stepsRaw = window.localStorage.getItem(STORAGE_STEPS_KEY);
      if (stepsRaw) {
        const parsed = JSON.parse(stepsRaw) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          setCheckedSteps(parsed as Record<string, boolean>);
        }
      }
    } catch {
      // ignore storage errors
    }

    try {
      const cardsRaw = window.localStorage.getItem(STORAGE_CARDS_KEY);
      if (cardsRaw) {
        const parsed = JSON.parse(cardsRaw) as unknown;
        if (Array.isArray(parsed)) {
          setOwnedCardIds(parsed.filter((id): id is string => typeof id === 'string'));
        }
      }
    } catch {
      // ignore storage errors
    }

    if (initialState.route.kind === 'home' && !parseShareQuery(initialState.search)) {
      try {
        const savedRaw = window.localStorage.getItem(STORAGE_SAVED_KEY);
        if (savedRaw) {
          const saved = JSON.parse(savedRaw) as {
            brandIds?: unknown;
            constraints?: Partial<UserConstraints>;
          };
          const validIds = sanitizeBrandIds(saved.brandIds, initialState.catalog);
          if (validIds.length > 0) {
            const sc = saved.constraints ?? {};
            setSelectedBrandIds(validIds);
            setConstraints({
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
            });
          }
        }
      } catch {
        // ignore storage errors
      }
    }

    try {
      const prevRaw = window.localStorage.getItem(STORAGE_RANKS_KEY);
      const currentMap = buildRankMap(initialState.snapshot);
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
      window.localStorage.setItem(STORAGE_RANKS_KEY, JSON.stringify(currentMap));
    } catch {
      // ignore storage errors
    }

    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (slowTimerRef.current !== null) {
        window.clearTimeout(slowTimerRef.current);
      }
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Client-side fetchData with 800ms slow timer and no-store caching
  const fetchData = useCallback(
    async (isRetry = false) => {
      const reqId = reqIdRef.current + 1;
      reqIdRef.current = reqId;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (slowTimerRef.current !== null) {
        window.clearTimeout(slowTimerRef.current);
        slowTimerRef.current = null;
      }

      setFetchError(null);
      setFetchStatus('loading');

      if (typeof window !== 'undefined') {
        slowTimerRef.current = window.setTimeout(() => {
          if (reqIdRef.current === reqId) {
            setFetchStatus('slow');
          }
        }, 800);
      }

      try {
        const [editionRes, catalogRes] = await Promise.all([
          fetch('/api/edition', { cache: 'no-store', signal: controller.signal }),
          fetch('/api/catalog', { cache: 'no-store', signal: controller.signal }),
        ]);

        if (reqIdRef.current !== reqId) return;

        if (!editionRes.ok) {
          throw new Error(`측정 데이터 응답 오류 (HTTP ${editionRes.status})`);
        }
        if (!catalogRes.ok) {
          throw new Error(`요금 원장 응답 오류 (HTTP ${catalogRes.status})`);
        }

        const editionData = (await editionRes.json()) as EditionApiResponse;
        const catalogData = (await catalogRes.json()) as CatalogApiResponse;

        if (reqIdRef.current !== reqId) return;

        if (!editionData || !editionData.categories || !editionData.weekStart) {
          throw new Error('측정 데이터 형식이 올바르지 않습니다.');
        }

        setSnapshot(editionData);
        if (typeof editionData.fxRate === 'number' && editionData.fxRate > 0) {
          setFxRate(editionData.fxRate);
        }
        const nextEditionSource = editionData.source ?? 'snapshot';
        setEditionSource(nextEditionSource);
        setEditionStale(Boolean(editionData.stale));
        setLastRefreshedAt(editionData.lastRefreshedAt ?? null);

        if (catalogData?.ledger) {
          const validated = validateCatalogLedger(catalogData.ledger);
          if (validated.ok) {
            setCatalog(validated.ledger);
            setCatalogSource(catalogData.source ?? 'local');
            setCatalogStale(Boolean(catalogData.stale));
          }
        }

        try {
          const prevRaw = window.localStorage.getItem(STORAGE_RANKS_KEY);
          const currentMap = buildRankMap(editionData);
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
          window.localStorage.setItem(STORAGE_RANKS_KEY, JSON.stringify(currentMap));
        } catch {
          // ignore storage errors
        }

        if (slowTimerRef.current !== null) {
          window.clearTimeout(slowTimerRef.current);
          slowTimerRef.current = null;
        }

        if (nextEditionSource === 'fallback') {
          setFetchStatus('fallback');
          setFetchError('실시간 응답을 받지 못해 서버 저장 측정본을 표시합니다.');
        } else {
          // Normal stale: true with source 'snapshot' | 'live' stays 'ready' (no error alert)
          setFetchStatus('ready');
          setFetchError(null);
        }

        if (isRetry) {
          showToast('최신 측정 데이터를 다시 확인했습니다.');
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        if (reqIdRef.current !== reqId) return;

        if (slowTimerRef.current !== null) {
          window.clearTimeout(slowTimerRef.current);
          slowTimerRef.current = null;
        }

        const detail =
          err instanceof Error && err.message
            ? err.message
            : '네트워크 연결 상태를 확인한 뒤 다시 시도해 주세요.';
        setFetchStatus('error');
        setFetchError(detail);
      }
    },
    [showToast],
  );

  // History popstate sync
  useEffect(() => {
    const onPopState = () => {
      const nextRawPath = window.location.pathname || '/';
      const nextRawSearch = window.location.search || '';
      const redirect = resolveRedirect(nextRawPath, nextRawSearch, catalog);

      const currentHash = window.location.hash || '';
      const resolved = redirect
        ? { ...splitHref(redirect.location), hash: currentHash }
        : {
            pathname: nextRawPath,
            search: nextRawSearch,
            hash: currentHash,
          };

      if (redirect) {
        window.history.replaceState(null, '', `${redirect.location}${currentHash}`);
      }

      setPathname(resolved.pathname);
      setSearch(resolved.search);
      const nextRoute = parseRoute(resolved.pathname, snapshot, catalog);
      setRoute(nextRoute);

      if (nextRoute.kind === 'home') {
        const parsed = parseShareQuery(resolved.search);
        const validIds = parsed ? sanitizeBrandIds(parsed.brandIds, catalog) : [];
        if (parsed && validIds.length > 0) {
          setSelectedBrandIds(validIds);
          setConstraints({
            carrier: parsed.carrier,
            allowAds: parsed.allowAds,
            allowContract: parsed.allowContract,
            allowAnnual: parsed.allowAnnual,
            isStudent: parsed.isStudent,
            ownedMemberships: parsed.ownedMemberships,
            uplusVip: parsed.uplusVip,
          });
          setActiveModelId(parsed.modelId ?? 'consensus');
        } else {
          hasUserInteractedRef.current = false;
          setSelectedBrandIds(getDefaultConsensusBrandIds(snapshot, catalog));
          setConstraints({ ...DEFAULT_BASE_CONSTRAINTS });
          setActiveModelId('consensus');
          setActivePresetId(null);
          setSwapAppliedBanner(null);
          setPreSwapBrands(null);
        }
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [snapshot, catalog]);

  // Synchronize share query params on Home route after user interaction
  useEffect(() => {
    if (route.kind !== 'home' || !hasUserInteractedRef.current) return;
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
      modelId: activeModelId !== 'consensus' ? activeModelId : undefined,
    });
    if (window.location.search !== query) {
      const nextUrl = `/${query}${window.location.hash || ''}`;
      window.history.replaceState(null, '', nextUrl);
    }
    setSearch((prev) => (prev === query ? prev : query));
  }, [route.kind, selectedBrandIds, constraints, swapAppliedBanner, activeModelId]);

  const navigate = useCallback(
    (href: string) => {
      if (typeof window === 'undefined') return;
      const parts = splitHref(href);
      const redirect = resolveRedirect(parts.pathname, parts.search, catalog);
      const target = redirect
        ? { ...splitHref(redirect.location), hash: parts.hash }
        : parts;
      const targetUrl = `${target.pathname}${target.search}${target.hash}`;

      if (
        target.pathname === pathname &&
        target.search === search &&
        target.hash
      ) {
        const el = document.querySelector(target.hash);
        el?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
        return;
      }

      window.history.pushState(null, '', targetUrl);
      setPathname(target.pathname);
      setSearch(target.search);
      const nextRoute = parseRoute(target.pathname, snapshot, catalog);
      if (nextRoute.kind === 'home' && !target.search) {
        hasUserInteractedRef.current = false;
      }
      setRoute(nextRoute);

      if (nextRoute.kind === 'home' && target.search) {
        const parsed = parseShareQuery(target.search);
        if (parsed) {
          const validIds = sanitizeBrandIds(parsed.brandIds, catalog);
          if (validIds.length > 0) {
            setSelectedBrandIds(validIds);
            setConstraints({
              carrier: parsed.carrier,
              allowAds: parsed.allowAds,
              allowContract: parsed.allowContract,
              allowAnnual: parsed.allowAnnual,
              isStudent: parsed.isStudent,
              ownedMemberships: parsed.ownedMemberships,
              uplusVip: parsed.uplusVip,
            });
            setActiveModelId(parsed.modelId ?? 'consensus');
          }
        }
      }

      if (target.hash) {
        window.requestAnimationFrame(() => {
          const el = document.querySelector(target.hash);
          if (el) {
            el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
          } else {
            window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
          }
        });
      } else {
        window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    },
    [catalog, snapshot, pathname, search, reducedMotion],
  );

  const effectiveConstraints = useMemo<UserConstraints>(
    () => ({
      ...constraints,
      fxRate,
      referenceDate,
    }),
    [constraints, fxRate, referenceDate],
  );

  const modelProfiles = useMemo(
    () => computeAiModelProfiles(snapshot, effectiveConstraints, catalog),
    [snapshot, effectiveConstraints, catalog],
  );

  const discoveries = useMemo(
    () => extractGenRankDiscoveries(snapshot, effectiveConstraints, catalog),
    [snapshot, effectiveConstraints, catalog],
  );

  const weeklyMovers = useMemo(
    () => extractWeeklyMovers(snapshot, catalog),
    [snapshot, catalog],
  );

  const result = useMemo(
    () => optimizeBundle(selectedBrandIds, effectiveConstraints, catalog, snapshot),
    [selectedBrandIds, effectiveConstraints, catalog, snapshot],
  );

  const swaps = useMemo(
    () => findSwapSuggestions(selectedBrandIds, effectiveConstraints, snapshot, catalog),
    [selectedBrandIds, effectiveConstraints, snapshot, catalog],
  );

  const flexibilityScores = useMemo(
    () => computeFlexibilityScores(snapshot, effectiveConstraints, catalog),
    [snapshot, effectiveConstraints, catalog],
  );

  const flexMap = useMemo(
    () => new Map(flexibilityScores.map((f) => [f.brandId, f])),
    [flexibilityScores],
  );

  const handleToggleBrand = (brandId: string) => {
    hasUserInteractedRef.current = true;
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
    hasUserInteractedRef.current = true;
    setActivePresetId(null);
    setConstraints((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleOwnedCard = (cardId: string) => {
    setOwnedCardIds((prev) => {
      const next = prev.includes(cardId)
        ? prev.filter((id) => id !== cardId)
        : [...prev, cardId];
      try {
        window.localStorage.setItem(STORAGE_CARDS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleSelectProfile = (profileId: string) => {
    hasUserInteractedRef.current = true;
    setActiveModelId(profileId);
  };

  const handleApplyProfile = (profile: AiModelProfile) => {
    hasUserInteractedRef.current = true;
    setActiveModelId(profile.id);
    setActivePresetId(null);
    setSelectedBrandIds([...profile.brandIds]);
    setSwapAppliedBanner(null);
    setPreSwapBrands(null);
    showToast(`${profile.label} 조합을 계산기에 적용했습니다.`);
    if (typeof document !== 'undefined') {
      const el =
        document.getElementById('diagnostic-workspace') ??
        document.getElementById('calculator-workspace');
      el?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  };

  const handleFillAiRank1 = () => {
    hasUserInteractedRef.current = true;
    const consensusIds = getDefaultConsensusBrandIds(snapshot, catalog);
    setSelectedBrandIds(consensusIds);
    setActiveModelId('consensus');
    setActivePresetId(null);
    setSwapAppliedBanner(null);
    setPreSwapBrands(null);
    showToast('AI 통합 1위 조합을 채웠습니다.');
  };

  const handleApplyPreset = (preset: PresetDef) => {
    hasUserInteractedRef.current = true;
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

  const handleApplyDefaultPreset = () => {
    const def = catalog.presets[0];
    if (def) handleApplyPreset(def);
  };

  const handleReset = () => {
    hasUserInteractedRef.current = true;
    setSelectedBrandIds(getDefaultConsensusBrandIds(snapshot, catalog));
    setConstraints({ ...DEFAULT_BASE_CONSTRAINTS });
    setActiveModelId('consensus');
    setActivePresetId(null);
    setSwapAppliedBanner(null);
    setPreSwapBrands(null);
    showToast('AI 통합 1위 기본 조합으로 초기화했습니다.');
  };

  const handleApplySwap = (swap: SwapSuggestion) => {
    hasUserInteractedRef.current = true;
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
    hasUserInteractedRef.current = true;
    setSelectedBrandIds(preSwapBrands);
    setPreSwapBrands(null);
    setSwapAppliedBanner(null);
    showToast('이전 조합으로 되돌렸습니다.');
  };

  const handleToggleStep = (stepKey: string) => {
    setCheckedSteps((prev) => {
      const next = { ...prev, [stepKey]: !prev[stepKey] };
      try {
        window.localStorage.setItem(STORAGE_STEPS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleSaveCombo = () => {
    try {
      window.localStorage.setItem(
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

  const handleAddBrandAndGoHome = (brandId: string) => {
    hasUserInteractedRef.current = true;
    const nextIds = selectedBrandIds.includes(brandId)
      ? selectedBrandIds
      : [...selectedBrandIds, brandId];
    setSelectedBrandIds(nextIds);
    setActivePresetId(null);
    setSwapAppliedBanner(null);
    setPreSwapBrands(null);
    const query = serializeShareQuery({
      brandIds: nextIds,
      carrier: constraints.carrier,
      allowAds: constraints.allowAds,
      allowContract: constraints.allowContract,
      allowAnnual: constraints.allowAnnual,
      isStudent: constraints.isStudent,
      ownedMemberships: constraints.ownedMemberships,
      uplusVip: Boolean(constraints.uplusVip),
      swapApplied: false,
      modelId: activeModelId !== 'consensus' ? activeModelId : undefined,
    });
    const brandName = catalog.brands.find((b) => b.id === brandId)?.name ?? brandId;
    showToast(`${brandName}을(를) 영수증에 담았습니다.`);
    navigate(`/${query}#receipt-panel`);
  };

  const handleApplyBudgetCombo = (brandIds: string[]) => {
    hasUserInteractedRef.current = true;
    setSelectedBrandIds(brandIds);
    setActivePresetId(null);
    setSwapAppliedBanner(null);
    setPreSwapBrands(null);
    const query = serializeShareQuery({
      brandIds,
      carrier: constraints.carrier,
      allowAds: constraints.allowAds,
      allowContract: constraints.allowContract,
      allowAnnual: constraints.allowAnnual,
      isStudent: constraints.isStudent,
      ownedMemberships: constraints.ownedMemberships,
      uplusVip: Boolean(constraints.uplusVip),
      swapApplied: false,
      modelId: activeModelId !== 'consensus' ? activeModelId : undefined,
    });
    showToast('예산 맞춤 추천 조합을 적용했습니다.');
    navigate(`/${query}#receipt-panel`);
  };

  const isRefreshing = fetchStatus === 'loading' || fetchStatus === 'slow';

  return (
    <div className="min-h-screen bg-[#EFECE7] text-[#191715]">
      <SiteHeader
        currentPath={pathname}
        weekStart={snapshot.weekStart}
        onNavigate={navigate}
        onRefresh={() => {
          void fetchData(true);
        }}
        refreshing={isRefreshing}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
        {rankChangeNotice && (
          <div
            role="status"
            className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#A5D1BE] bg-[#E6F3ED] px-4 py-2.5 text-xs font-bold text-[#0E4D35]"
          >
            <span>{rankChangeNotice}</span>
            <button
              type="button"
              onClick={() => setRankChangeNotice(null)}
              className="tap-target inline-flex shrink-0 cursor-pointer items-center justify-center rounded-lg px-3 py-2 underline underline-offset-2"
            >
              닫기
            </button>
          </div>
        )}

        {route.kind === 'home' && (
          <HomePage
            snapshot={snapshot}
            catalog={catalog}
            fxRate={fxRate}
            fetchStatus={fetchStatus}
            fetchError={fetchError}
            editionSource={editionSource}
            onRetry={() => {
              void fetchData(true);
            }}
            movers={weeklyMovers}
            profiles={modelProfiles}
            activeProfileId={activeModelId}
            onSelectProfile={handleSelectProfile}
            onApplyProfile={handleApplyProfile}
            discoveries={discoveries}
            selectedBrandIds={selectedBrandIds}
            onToggleBrand={handleToggleBrand}
            constraints={constraints}
            onUpdateConstraints={handleUpdateConstraints}
            flexMap={flexMap}
            activePresetId={activePresetId}
            onApplyPreset={handleApplyPreset}
            onApplyDefaultPreset={handleApplyDefaultPreset}
            onFillAiRank1={handleFillAiRank1}
            onReset={handleReset}
            pickerFilter={pickerFilter}
            onPickerFilterChange={setPickerFilter}
            result={result}
            swaps={swaps}
            onApplySwap={handleApplySwap}
            swapAppliedBanner={swapAppliedBanner}
            onUndoSwap={preSwapBrands ? handleUndoSwap : null}
            checkedSteps={checkedSteps}
            onToggleStep={handleToggleStep}
            onSaveCombo={handleSaveCombo}
            onCopyLink={handleCopyLink}
            actionMessage={actionMessage}
            onNavigate={navigate}
          />
        )}

        {route.kind === 'categories' && (
          <CategoriesPage
            snapshot={snapshot}
            catalog={catalog}
            onNavigate={navigate}
          />
        )}

        {route.kind === 'category' && (
          <CategoryDetailPage
            categoryKey={route.categoryKey}
            snapshot={snapshot}
            catalog={catalog}
            flexibilityScores={flexibilityScores}
            onNavigate={navigate}
          />
        )}

        {route.kind === 'brands' && (
          <BrandsPage
            snapshot={snapshot}
            catalog={catalog}
            flexibilityScores={flexibilityScores}
            onNavigate={navigate}
          />
        )}

        {route.kind === 'brand' && (
          <BrandDetailPage
            brandId={route.brandId}
            snapshot={snapshot}
            catalog={catalog}
            constraints={effectiveConstraints}
            fxRate={fxRate}
            flexibilityScore={flexMap.get(route.brandId)}
            onAddBrandAndGoHome={handleAddBrandAndGoHome}
            onNavigate={navigate}
          />
        )}

        {route.kind === 'questions' && (
          <QuestionsPage snapshot={snapshot} onNavigate={navigate} />
        )}

        {route.kind === 'question' && (
          <QuestionDetailPage
            slug={route.slug}
            snapshot={snapshot}
            catalog={catalog}
            flexibilityScores={flexibilityScores}
            onNavigate={navigate}
          />
        )}

        {route.kind === 'tool' && (
          <ToolPage
            tool={route.tool}
            snapshot={snapshot}
            catalog={catalog}
            selectedBrandIds={selectedBrandIds}
            constraints={effectiveConstraints}
            ownedCardIds={ownedCardIds}
            onApplyBudgetCombo={handleApplyBudgetCombo}
            onUpdateConstraints={handleUpdateConstraints}
            onToggleOwnedCard={handleToggleOwnedCard}
            onAddBrandAndGoHome={handleAddBrandAndGoHome}
            onNotify={showToast}
            onNavigate={navigate}
          />
        )}

        {route.kind === 'not-found' && (
          <NotFoundPage
            pathname={route.pathname}
            snapshot={snapshot}
            onNavigate={navigate}
          />
        )}

        {actionMessage && route.kind !== 'home' && (
          <div
            role="status"
            className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2 rounded-full bg-[#191715] px-5 py-2.5 text-xs font-bold text-[#F7F3EC] shadow-xl"
          >
            {actionMessage}
          </div>
        )}
      </main>

      <SiteFooter
        weekStart={snapshot.weekStart}
        methodologyVersion={snapshot.methodologyVersion}
        catalogCheckedAt={catalog.catalogCheckedAt}
      />
    </div>
  );
}
