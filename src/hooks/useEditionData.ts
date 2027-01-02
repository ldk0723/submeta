import { useCallback, useEffect, useRef, useState } from 'react';
import type { FetchStatus } from '../components/DataStatusBanner';
import { validateCatalogLedger } from '../engine/catalogSchema';
import type { CatalogLedger, SnapshotData } from '../engine/types';
import type { InitialSsrState } from '../types/ssr';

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

const STORAGE_RANKS_KEY = 'submeta:last-ranks';

function buildRankMap(data: SnapshotData): Record<string, number> {
  const currentMap: Record<string, number> = {};
  for (const cat of Object.values(data.categories)) {
    for (const r of cat.rankings.slice(0, 5)) {
      currentMap[`${cat.key}:${r.slug}`] = r.rank;
    }
  }
  return currentMap;
}

/**
 * 실시간 측정 데이터 및 카탈로그 조회 훅
 * - loading / slow(800ms 초과) / error / fallback 상태 기계
 * - AbortController 기반 중복 요청 취소
 * - 스키마 검증 및 실패 시 저장본 유지 + 재시도 안내
 */
export function useEditionData(
  initialState: InitialSsrState,
  onNotify: (msg: string) => void,
) {
  const [snapshot, setSnapshot] = useState<SnapshotData>(initialState.snapshot);
  const [catalog, setCatalog] = useState<CatalogLedger>(initialState.catalog);
  const [fxRate, setFxRate] = useState<number>(initialState.fxRate);
  const [editionSource, setEditionSource] = useState<'snapshot' | 'live' | 'fallback'>(
    initialState.editionSource,
  );
  const [fetchStatus, setFetchStatus] = useState<FetchStatus>(
    initialState.editionSource === 'fallback' ? 'fallback' : 'ready',
  );
  const [fetchError, setFetchError] = useState<string | null>(
    initialState.editionSource === 'fallback'
      ? '실시간 응답을 받지 못해 서버 저장 측정본을 표시합니다.'
      : null,
  );
  const [rankChangeNotice, setRankChangeNotice] = useState<string | null>(null);

  const slowTimerRef = useRef<number | null>(null);
  const reqIdRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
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
            `지난 방문 이후 주요 순위 ${changedCount}건이 변동되었습니다.`,
          );
        }
      }
      window.localStorage.setItem(STORAGE_RANKS_KEY, JSON.stringify(currentMap));
    } catch {
      // ignore storage errors
    }

    return () => {
      if (slowTimerRef.current !== null) {
        window.clearTimeout(slowTimerRef.current);
      }
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

        const categoryValues = Object.values(editionData.categories);
        const totalRankings = categoryValues.reduce(
          (sum, cat) => sum + (cat?.rankings?.length ?? 0),
          0,
        );
        const totalQuestions = categoryValues.reduce(
          (sum, cat) => sum + (cat?.questions?.length ?? 0),
          0,
        );
        if (categoryValues.length === 0 || (totalRankings === 0 && totalQuestions === 0)) {
          if (slowTimerRef.current !== null) {
            window.clearTimeout(slowTimerRef.current);
            slowTimerRef.current = null;
          }
          setFetchStatus('empty');
          setFetchError('불러온 측정 회차에 표시할 브랜드·질문 데이터가 없습니다.');
          return;
        }

        setSnapshot(editionData);
        if (typeof editionData.fxRate === 'number' && editionData.fxRate > 0) {
          setFxRate(editionData.fxRate);
        }
        const nextEditionSource = editionData.source ?? 'snapshot';
        setEditionSource(nextEditionSource);

        if (catalogData?.ledger) {
          const validated = validateCatalogLedger(catalogData.ledger);
          if (validated.ok) {
            setCatalog(validated.ledger);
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
                `지난 방문 이후 주요 순위 ${changedCount}건이 변동되었습니다.`,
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
          setFetchStatus('ready');
          setFetchError(null);
        }

        if (isRetry) {
          onNotify('최신 측정 데이터를 다시 확인했습니다.');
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
    [onNotify],
  );

  return {
    snapshot,
    catalog,
    fxRate,
    editionSource,
    fetchStatus,
    fetchError,
    rankChangeNotice,
    setRankChangeNotice,
    fetchData,
  };
}
