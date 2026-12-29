import { DEFAULT_FX_RATE } from '../src/engine/catalog';

const FX_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const FX_TIMEOUT_MS = 5000;

interface FxCacheEntry {
  rate: number;
  fetchedAt: number;
}

let cachedFx: FxCacheEntry | null = null;
let inflightFx: Promise<number> | null = null;

/**
 * USD -> KRW 일간 환율 조회 (타임아웃·실패 시 1,450원 폴백)
 */
export async function getUsdKrwRate(
  fetchFn: typeof fetch = fetch,
  nowMs = Date.now(),
): Promise<number> {
  if (cachedFx && nowMs - cachedFx.fetchedAt < FX_CACHE_TTL_MS) {
    return cachedFx.rate;
  }
  if (inflightFx) return inflightFx;

  inflightFx = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FX_TIMEOUT_MS);
    try {
      const res = await fetchFn('https://open.er-api.com/v6/latest/USD', {
        signal: controller.signal,
      });
      if (!res.ok) {
        return cachedFx?.rate ?? DEFAULT_FX_RATE;
      }
      const data = (await res.json()) as {
        rates?: { KRW?: number };
      };
      const rawRate = data?.rates?.KRW;
      if (
        typeof rawRate === 'number' &&
        Number.isFinite(rawRate) &&
        rawRate >= 900 &&
        rawRate <= 2500
      ) {
        const rounded = Math.round(rawRate);
        cachedFx = { rate: rounded, fetchedAt: nowMs };
        return rounded;
      }
      return cachedFx?.rate ?? DEFAULT_FX_RATE;
    } catch {
      return cachedFx?.rate ?? DEFAULT_FX_RATE;
    } finally {
      clearTimeout(timer);
      inflightFx = null;
    }
  })();

  return inflightFx;
}
