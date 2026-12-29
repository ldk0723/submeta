import { DEFAULT_FX_RATE } from '../src/engine/catalog';

const DEFAULT_FX_TTL_MS = 24 * 60 * 60 * 1000;
const DEFAULT_FX_BACKOFF_MS = 30 * 60 * 1000;
const DEFAULT_FX_TIMEOUT_MS = 5000;

export interface FxRateProviderOptions {
  fetchFn?: typeof fetch;
  nowProvider?: () => number;
  ttlMs?: number;
  backoffMs?: number;
  timeoutMs?: number;
  fallbackRate?: number;
}

/**
 * USD -> KRW SWR 일간 환율 클라이언트.
 * 콜드스타트·장애·타임아웃 시에도 절대 요청을 블로킹하지 않고 즉시 캐시/폴백(1,450원)을 반환한다.
 */
export function createFxRateProvider(options: FxRateProviderOptions = {}) {
  const fetchFn = options.fetchFn ?? fetch;
  const nowProvider = options.nowProvider ?? (() => Date.now());
  const ttlMs = options.ttlMs ?? DEFAULT_FX_TTL_MS;
  const backoffMs = options.backoffMs ?? DEFAULT_FX_BACKOFF_MS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_FX_TIMEOUT_MS;
  const fallbackRate = options.fallbackRate ?? DEFAULT_FX_RATE;

  let cachedRate = fallbackRate;
  let lastSuccessMs = 0;
  let lastAttemptMs = 0;
  let inflight: Promise<void> | null = null;

  function triggerRefresh() {
    if (inflight) return;
    const now = nowProvider();
    if (lastSuccessMs > 0 && now - lastSuccessMs < ttlMs) return;
    if (lastAttemptMs > 0 && now - lastAttemptMs < backoffMs) return;

    lastAttemptMs = now;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    inflight = (async () => {
      try {
        const res = await fetchFn('https://open.er-api.com/v6/latest/USD', {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { rates?: { KRW?: number } };
        const rawRate = data?.rates?.KRW;
        if (
          typeof rawRate === 'number' &&
          Number.isFinite(rawRate) &&
          rawRate >= 900 &&
          rawRate <= 2500
        ) {
          cachedRate = Math.round(rawRate);
          lastSuccessMs = nowProvider();
        }
      } catch {
        // Keep last valid or fallback rate silently
      } finally {
        clearTimeout(timer);
        inflight = null;
      }
    })();
  }

  return {
    async getRate(): Promise<number> {
      const now = nowProvider();
      const stale = lastSuccessMs === 0 || now - lastSuccessMs >= ttlMs;
      if (stale) {
        triggerRefresh();
      }
      return cachedRate;
    },
  };
}

const defaultProvider = createFxRateProvider();

export async function getUsdKrwRate(): Promise<number> {
  return defaultProvider.getRate();
}
