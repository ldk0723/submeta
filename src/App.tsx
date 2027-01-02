import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PotatoSprite } from './components/MiniPotato';
import { SiteFooter } from './components/SiteFooter';
import { SiteHeader } from './components/SiteHeader';
import {
  computeAiModelProfiles,
  computeWeeklyReceiptImpact,
  extractCrossDataDiscoveries,
  extractWeeklyMovers,
  getDefaultConsensusBrandIds,
  type AiModelProfile,
} from './engine/aiTax';
import { computeFlexibilityScores } from './engine/flexibility';
import { applyAiPlans, sanitizeAiPlans } from './engine/aiPlans';
import { optimizeBundle } from './engine/optimizer';
import { getDefaultBrandIds } from './engine/presets';
import {
  buildRedPenDiagnosis,
  type SwapBaselineSnapshot,
} from './engine/redPenDiagnosis';
import { buildRotationPlan } from './engine/rotation';
import { parseShareQuery, serializeShareQuery } from './engine/shareState';
import {
  parseBillingStatement,
  type ParsedStatementResult,
} from './engine/statementParser';
import { findSwapSuggestions } from './engine/swap';
import type {
  AiPlanLevel,
  AiPlans,
  CatalogLedger,
  PresetDef,
  SnapshotData,
  SwapSuggestion,
  UiCategory,
  UserConstraints,
} from './engine/types';
import { useEditionData } from './hooks/useEditionData';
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

const STORAGE_SAVED_KEY = 'submeta:saved-combo';
const STORAGE_STEPS_KEY = 'submeta:checked-steps';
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
  iosBrandIds: string[];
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
          naverClub: fromQuery.naverClub,
          ownedMemberships: fromQuery.ownedMemberships,
          uplusVip: fromQuery.uplusVip,
          aiPlans: fromQuery.aiPlans,
        },
        iosBrandIds: sanitizeBrandIds(fromQuery.iosBrandIds ?? [], catalog),
      };
    }
  }

  return {
    brandIds: getDefaultBrandIds(snapshot, catalog),
    constraints: { ...DEFAULT_BASE_CONSTRAINTS },
    iosBrandIds: [],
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

  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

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

  const {
    snapshot,
    catalog,
    fxRate,
    editionSource,
    fetchStatus,
    fetchError,
    rankChangeNotice,
    setRankChangeNotice,
    fetchData,
  } = useEditionData(initialState, showToast);

  const [pathname, setPathname] = useState<string>(initialState.pathname);
  const [search, setSearch] = useState<string>(initialState.search);
  const [route, setRoute] = useState<RouteMatch>(initialState.route);
  const [referenceDate] = useState<string>(initialState.referenceDate);

  const [selectedBrandIds, setSelectedBrandIds] = useState<string[]>(
    initialSelection.brandIds,
  );
  const [constraints, setConstraints] = useState<UserConstraints>(
    initialSelection.constraints,
  );
  const [detectedIosBrandIds, setDetectedIosBrandIds] = useState<string[]>(
    initialSelection.iosBrandIds,
  );
  const [pastedAmountsByBrand, setPastedAmountsByBrand] = useState<
    Record<string, number>
  >({});
  const [lastParseResult, setLastParseResult] =
    useState<ParsedStatementResult | null>(null);
  const [billingDay, setBillingDay] = useState<number>(25);

  const [activeModelId, setActiveModelId] = useState<string | null>(null);
  const [pickerFilter, setPickerFilter] = useState<'all' | UiCategory>('all');
  const [swapAppliedBanner, setSwapAppliedBanner] = useState<string | null>(null);
  const [preSwapBaseline, setPreSwapBaseline] =
    useState<SwapBaselineSnapshot | null>(null);

  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});
  const [ownedCardIds, setOwnedCardIds] = useState<string[]>([]);
  const hasUserInteractedRef = useRef(false);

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
            iosBrandIds?: unknown;
          };
          const validIds = sanitizeBrandIds(saved.brandIds, initialState.catalog);
          if (validIds.length > 0) {
            const sc = saved.constraints ?? {};
            setSelectedBrandIds(validIds);
            setDetectedIosBrandIds(
              sanitizeBrandIds(saved.iosBrandIds ?? [], initialState.catalog),
            );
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
              naverClub: sc.naverClub === true,
              ownedMemberships: Array.isArray(sc.ownedMemberships)
                ? sc.ownedMemberships.filter((m): m is string => typeof m === 'string')
                : [],
              uplusVip: typeof sc.uplusVip === 'boolean' ? sc.uplusVip : false,
              aiPlans: sanitizeAiPlans(sc.aiPlans, initialState.catalog.brands),
            });
          }
        }
      } catch {
        // ignore storage errors
      }
    }

    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
          setDetectedIosBrandIds(
            sanitizeBrandIds(parsed.iosBrandIds ?? [], catalog),
          );
          setConstraints({
            carrier: parsed.carrier,
            allowAds: parsed.allowAds,
            allowContract: parsed.allowContract,
            allowAnnual: parsed.allowAnnual,
            isStudent: parsed.isStudent,
            naverClub: parsed.naverClub,
            ownedMemberships: parsed.ownedMemberships,
            uplusVip: parsed.uplusVip,
            aiPlans: parsed.aiPlans,
          });
        } else {
          hasUserInteractedRef.current = false;
          setSelectedBrandIds(getDefaultBrandIds(snapshot, catalog));
          setDetectedIosBrandIds([]);
          setPastedAmountsByBrand({});
          setLastParseResult(null);
          setConstraints({ ...DEFAULT_BASE_CONSTRAINTS });
          setSwapAppliedBanner(null);
          setPreSwapBaseline(null);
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
      naverClub: constraints.naverClub,
      ownedMemberships: constraints.ownedMemberships,
      uplusVip: Boolean(constraints.uplusVip),
      aiPlans: constraints.aiPlans,
      swapApplied: Boolean(swapAppliedBanner),
      iosBrandIds: detectedIosBrandIds,
    });
    if (window.location.search !== query) {
      const nextUrl = `/${query}${window.location.hash || ''}`;
      window.history.replaceState(null, '', nextUrl);
    }
    setSearch((prev) => (prev === query ? prev : query));
  }, [
    route.kind,
    selectedBrandIds,
    constraints,
    swapAppliedBanner,
    detectedIosBrandIds,
  ]);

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
            setDetectedIosBrandIds(
              sanitizeBrandIds(parsed.iosBrandIds ?? [], catalog),
            );
            setConstraints({
              carrier: parsed.carrier,
              allowAds: parsed.allowAds,
              allowContract: parsed.allowContract,
              allowAnnual: parsed.allowAnnual,
              isStudent: parsed.isStudent,
              naverClub: parsed.naverClub,
              ownedMemberships: parsed.ownedMemberships,
              uplusVip: parsed.uplusVip,
              aiPlans: parsed.aiPlans,
            });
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
      aiPlans: undefined,
      fxRate,
      referenceDate,
    }),
    [constraints, fxRate, referenceDate],
  );

  // 명세서 금액과 내가 고른 AI 요금제는 내 조합 계산에만 쓴다. AI 모델 비교나 구독별 시세에는 섞지 않는다.
  const myConstraints = useMemo<UserConstraints>(
    () => ({
      ...effectiveConstraints,
      aiPlans: constraints.aiPlans,
      currentPaymentsKrw: pastedAmountsByBrand,
    }),
    [effectiveConstraints, constraints.aiPlans, pastedAmountsByBrand],
  );
  const myCatalog = useMemo(
    () => applyAiPlans(catalog, constraints.aiPlans),
    [catalog, constraints.aiPlans],
  );

  const aiModelProfiles = useMemo(
    () => computeAiModelProfiles(snapshot, effectiveConstraints, catalog),
    [snapshot, effectiveConstraints, catalog],
  );

  const crossDiscoveries = useMemo(
    () => extractCrossDataDiscoveries(snapshot, effectiveConstraints, catalog),
    [snapshot, effectiveConstraints, catalog],
  );

  const weeklyMovers = useMemo(
    () => extractWeeklyMovers(snapshot, catalog),
    [snapshot, catalog],
  );

  const result = useMemo(
    () => optimizeBundle(selectedBrandIds, myConstraints, catalog, snapshot),
    [selectedBrandIds, myConstraints, catalog, snapshot],
  );

  const swaps = useMemo(
    () => findSwapSuggestions(selectedBrandIds, myConstraints, snapshot, catalog),
    [selectedBrandIds, myConstraints, snapshot, catalog],
  );

  const diagnosis = useMemo(
    () =>
      buildRedPenDiagnosis({
        result,
        swaps,
        detectedIosBrandIds,
        pastedAmountsByBrand,
        snapshot,
        catalog: myCatalog,
        fxRate,
      }),
    [
      result,
      swaps,
      detectedIosBrandIds,
      pastedAmountsByBrand,
      snapshot,
      myCatalog,
      fxRate,
    ],
  );

  const rotationPlan = useMemo(
    () =>
      buildRotationPlan({
        selectedBrandIds,
        constraints: myConstraints,
        snapshot,
        catalog,
        billingDay,
      }),
    [selectedBrandIds, myConstraints, snapshot, catalog, billingDay],
  );

  const weeklyImpact = useMemo(
    () =>
      computeWeeklyReceiptImpact(
        selectedBrandIds,
        myConstraints,
        snapshot,
        catalog,
      ),
    [selectedBrandIds, myConstraints, snapshot, catalog],
  );

  const flexibilityScores = useMemo(
    () => computeFlexibilityScores(snapshot, effectiveConstraints, catalog),
    [snapshot, effectiveConstraints, catalog],
  );

  const flexMap = useMemo(
    () => new Map(flexibilityScores.map((f) => [f.brandId, f])),
    [flexibilityScores],
  );

  const handleApplyStatementText = (text: string): ParsedStatementResult => {
    const parsed = parseBillingStatement(text, catalog, fxRate);
    setLastParseResult(parsed);
    if (parsed.brandIds.length > 0) {
      hasUserInteractedRef.current = true;
      setSelectedBrandIds(parsed.brandIds);
      setDetectedIosBrandIds(parsed.detectedIosBrandIds);
      setPastedAmountsByBrand(parsed.pastedAmountsByBrand);
      setConstraints((prev) => ({ ...prev, aiPlans: parsed.aiPlans }));
      setSwapAppliedBanner(null);
      setPreSwapBaseline(null);
      showToast(`구독 ${parsed.brandIds.length}개를 찾아 계산했어요.`);
    } else {
      showToast('넣은 내용에서 구독을 찾지 못했어요. 구독 이름을 함께 넣어 주세요.');
    }
    return parsed;
  };

  const handleToggleIosBrand = (brandId: string) => {
    hasUserInteractedRef.current = true;
    setDetectedIosBrandIds((prev) =>
      prev.includes(brandId)
        ? prev.filter((id) => id !== brandId)
        : [...prev, brandId],
    );
  };

  const handleApplyPair = (brandIds: string[]) => {
    hasUserInteractedRef.current = true;
    setSelectedBrandIds(brandIds);
    setDetectedIosBrandIds([]);
    setPastedAmountsByBrand({});
    setConstraints((prev) => ({ ...prev, aiPlans: undefined }));
    setSwapAppliedBanner(null);
    setPreSwapBaseline(null);
    showToast('이 두 구독으로 다시 계산했어요.');
    if (typeof document !== 'undefined') {
      document
        .getElementById('receipt-panel')
        ?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  };

  const handleToggleBrand = (brandId: string) => {
    hasUserInteractedRef.current = true;
    setSwapAppliedBanner(null);
    setPreSwapBaseline(null);
    setSelectedBrandIds((prev) => {
      const next = prev.includes(brandId)
        ? prev.filter((id) => id !== brandId)
        : [...prev, brandId];
      if (!next.includes(brandId)) {
        setDetectedIosBrandIds((iosPrev) => iosPrev.filter((id) => id !== brandId));
        setPastedAmountsByBrand(({ [brandId]: _removed, ...rest }) => rest);
      }
      return next;
    });
  };

  const handleUpdateConstraints = (patch: Partial<UserConstraints>) => {
    hasUserInteractedRef.current = true;
    setConstraints((prev) => ({ ...prev, ...patch }));
  };

  const handleChangeAiPlan = (brandId: string, level: AiPlanLevel | null) => {
    hasUserInteractedRef.current = true;
    setActiveModelId(null);
    setConstraints((prev) => {
      const { [brandId]: _removed, ...rest } = prev.aiPlans ?? {};
      return { ...prev, aiPlans: level ? { ...rest, [brandId]: level } : rest };
    });
    // 붙여넣은 금액은 바꾸기 전 요금제의 것이다.
    setPastedAmountsByBrand(({ [brandId]: _removed, ...rest }) => rest);
    setSwapAppliedBanner(null);
    setPreSwapBaseline(null);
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

  const handleFillAiRank1 = () => {
    hasUserInteractedRef.current = true;
    setSelectedBrandIds(getDefaultConsensusBrandIds(snapshot, catalog));
    setConstraints((prev) => ({ ...prev, aiPlans: undefined }));
    setDetectedIosBrandIds([]);
    setPastedAmountsByBrand({});
    setSwapAppliedBanner(null);
    setPreSwapBaseline(null);
    showToast('AI가 가장 많이 추천한 구독으로 채웠어요.');
  };

  const handleApplyPreset = (preset: PresetDef) => {
    hasUserInteractedRef.current = true;
    setSelectedBrandIds([...preset.brandIds]);
    setDetectedIosBrandIds([]);
    setPastedAmountsByBrand({});
    setLastParseResult(null);
    setConstraints({
      carrier: preset.constraints.carrier ?? 'MVNO',
      allowAds: preset.constraints.allowAds ?? true,
      allowContract: preset.constraints.allowContract ?? false,
      allowAnnual: preset.constraints.allowAnnual ?? false,
      isStudent: preset.constraints.isStudent ?? false,
      naverClub: preset.constraints.naverClub ?? false,
      ownedMemberships: preset.constraints.ownedMemberships ?? [],
      uplusVip: preset.constraints.uplusVip ?? false,
    });
    setSwapAppliedBanner(null);
    setPreSwapBaseline(null);
    showToast(`'${preset.label}' 조합을 캤어요.`);
  };

  const handleReset = () => {
    hasUserInteractedRef.current = true;
    setSelectedBrandIds(getDefaultBrandIds(snapshot, catalog));
    setDetectedIosBrandIds([]);
    setPastedAmountsByBrand({});
    setLastParseResult(null);
    setConstraints({ ...DEFAULT_BASE_CONSTRAINTS });
    setSwapAppliedBanner(null);
    setPreSwapBaseline(null);
    showToast('처음 조합으로 되돌렸어요.');
  };

  const handleApplySwap = (swap: SwapSuggestion) => {
    hasUserInteractedRef.current = true;
    setPreSwapBaseline((prev) =>
      prev
        ? {
            ...prev,
            swapsApplied: [
              ...prev.swapsApplied,
              {
                fromBrandName: swap.fromBrandName,
                toBrandName: swap.toBrandName,
                extraSavingsKrw: swap.extraSavingsKrw,
              },
            ],
          }
        : {
            brandIds: [...selectedBrandIds],
            aiPlans: constraints.aiPlans,
            originalPaidTotalKrw: diagnosis.originalPaidTotalKrw,
            directTotalKrw: result.directTotalKrw,
            optimalBeforeSwapKrw: result.optimalTotalKrw,
            swapsApplied: [
              {
                fromBrandName: swap.fromBrandName,
                toBrandName: swap.toBrandName,
                extraSavingsKrw: swap.extraSavingsKrw,
              },
            ],
          },
    );
    setSelectedBrandIds([...swap.nextBrandIds]);
    setConstraints((prev) => ({ ...prev, aiPlans: swap.nextAiPlans }));
    setSwapAppliedBanner(
      `${swap.fromBrandName} 대신 ${swap.toBrandName} (매달 ${swap.extraSavingsKrw.toLocaleString('ko-KR')}원 더 아껴요)`,
    );
    showToast('구독을 바꿔서 다시 계산했어요.');
  };

  const handleUndoSwap = () => {
    if (!preSwapBaseline) return;
    hasUserInteractedRef.current = true;
    setSelectedBrandIds(preSwapBaseline.brandIds);
    setConstraints((prev) => ({ ...prev, aiPlans: preSwapBaseline.aiPlans }));
    setPreSwapBaseline(null);
    setSwapAppliedBanner(null);
    showToast('바꾸기 전 조합으로 되돌렸어요.');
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
        JSON.stringify({
          brandIds: selectedBrandIds,
          constraints,
          iosBrandIds: detectedIosBrandIds,
        }),
      );
      showToast('이 기기에 조합을 저장했어요.');
    } catch {
      showToast('저장하지 못했어요. 브라우저의 저장 공간 설정을 확인해 주세요.');
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('링크를 복사했어요.');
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
    setSwapAppliedBanner(null);
    setPreSwapBaseline(null);
    const query = serializeShareQuery({
      brandIds: nextIds,
      carrier: constraints.carrier,
      allowAds: constraints.allowAds,
      allowContract: constraints.allowContract,
      allowAnnual: constraints.allowAnnual,
      isStudent: constraints.isStudent,
      naverClub: constraints.naverClub,
      ownedMemberships: constraints.ownedMemberships,
      uplusVip: Boolean(constraints.uplusVip),
      aiPlans: constraints.aiPlans,
      swapApplied: false,
      iosBrandIds: detectedIosBrandIds,
    });
    const brandName = catalog.brands.find((b) => b.id === brandId)?.name ?? brandId;
    showToast(`내 구독에 담았어요: ${brandName}`);
    navigate(`/${query}#receipt-panel`);
  };

  const handleApplyBudgetCombo = (brandIds: string[], aiPlans?: AiPlans) => {
    hasUserInteractedRef.current = true;
    setSelectedBrandIds(brandIds);
    setPastedAmountsByBrand({});
    setConstraints((prev) => ({ ...prev, aiPlans }));
    setSwapAppliedBanner(null);
    setPreSwapBaseline(null);
    const query = serializeShareQuery({
      brandIds,
      carrier: constraints.carrier,
      allowAds: constraints.allowAds,
      allowContract: constraints.allowContract,
      allowAnnual: constraints.allowAnnual,
      isStudent: constraints.isStudent,
      naverClub: constraints.naverClub,
      ownedMemberships: constraints.ownedMemberships,
      uplusVip: Boolean(constraints.uplusVip),
      aiPlans,
      swapApplied: false,
      iosBrandIds: detectedIosBrandIds,
    });
    showToast('이 조합으로 영수증을 만들었어요.');
    navigate(`/${query}#receipt-panel`);
  };

  const handleSelectModelPotato = (profile: AiModelProfile) => {
    hasUserInteractedRef.current = true;
    setActiveModelId(profile.id);
    setSelectedBrandIds([...profile.brandIds]);
    setConstraints((prev) => ({ ...prev, aiPlans: undefined }));
    setDetectedIosBrandIds([]);
    setPastedAmountsByBrand({});
    setSwapAppliedBanner(null);
    setPreSwapBaseline(null);
    showToast(`${profile.label} 추천 조합을 깎았어요.`);
    if (typeof document !== 'undefined') {
      document
        .getElementById('potato-board')
        ?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    }
  };

  const isRefreshing = fetchStatus === 'loading' || fetchStatus === 'slow';

  return (
    <div className="min-h-screen bg-[#FCF5E3] text-[#3A2415]">
      <PotatoSprite />
      <SiteHeader
        currentPath={pathname}
        weekStart={snapshot.weekStart}
        onNavigate={navigate}
        onRefresh={() => {
          void fetchData(true);
        }}
        refreshing={isRefreshing}
      />

      <main className="shell py-3.5 sm:py-5">
        {rankChangeNotice && (
          <div
            role="status"
            className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#CDB48F] bg-[#F1E2C3] px-4 py-2.5 text-[13px] font-bold text-[#3A2415]"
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
            rankChangeNotice={rankChangeNotice}
            onRetry={() => {
              void fetchData(true);
            }}
            aiModelProfiles={aiModelProfiles}
            activeModelId={activeModelId}
            onSelectModelPotato={handleSelectModelPotato}
            onResetToDefault={() => {
              setActiveModelId(null);
              handleReset();
            }}
            movers={weeklyMovers}
            weeklyImpact={weeklyImpact}
            diagnosis={diagnosis}
            onApplyStatementText={(text) => {
              setActiveModelId(null);
              return handleApplyStatementText(text);
            }}
            lastParseResult={lastParseResult}
            detectedIosBrandIds={detectedIosBrandIds}
            onToggleIosBrand={handleToggleIosBrand}
            rotationPlan={rotationPlan}
            billingDay={billingDay}
            onBillingDayChange={setBillingDay}
            crossDiscoveries={crossDiscoveries}
            onApplyPair={(ids) => {
              setActiveModelId(null);
              handleApplyPair(ids);
            }}
            selectedBrandIds={selectedBrandIds}
            onToggleBrand={(id) => {
              setActiveModelId(null);
              handleToggleBrand(id);
            }}
            constraints={constraints}
            onUpdateConstraints={handleUpdateConstraints}
            onChangeAiPlan={handleChangeAiPlan}
            flexMap={flexMap}
            onApplyPreset={(preset) => {
              setActiveModelId(null);
              handleApplyPreset(preset);
            }}
            onApplyDefaultPreset={() => {
              setActiveModelId(null);
              handleReset();
            }}
            onFillAiRank1={() => {
              setActiveModelId('consensus');
              handleFillAiRank1();
            }}
            pickerFilter={pickerFilter}
            onPickerFilterChange={setPickerFilter}
            result={result}
            swaps={swaps}
            onApplySwap={handleApplySwap}
            swapAppliedBanner={swapAppliedBanner}
            preSwapBaseline={preSwapBaseline}
            onUndoSwap={preSwapBaseline ? handleUndoSwap : null}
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
            className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#3A2415] px-5 py-2.5 text-[13px] font-bold text-[#FCF5E3] shadow-xl"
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
