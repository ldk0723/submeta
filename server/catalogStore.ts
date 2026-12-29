import fs from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { validateCatalogLedger } from '../src/engine/catalogSchema';
import type { CatalogLedger } from '../src/engine/types';

const DEFAULT_REMOTE_CATALOG_URL =
  'https://raw.githubusercontent.com/ldk0723/submeta/main/data/catalog.json';
const DEFAULT_TTL_MS = 6 * 60 * 60 * 1000;
const DEFAULT_BACKOFF_MS = 30 * 60 * 1000;
const DEFAULT_TIMEOUT_MS = 5000;

export interface CatalogResult {
  ledger: CatalogLedger;
  source: 'local' | 'remote';
  stale: boolean;
  lastRefreshedAt: string | null;
  remoteConfigured: boolean;
}

export interface CatalogStoreOptions {
  remoteUrl?: string;
  localPath?: string;
  localLedger?: CatalogLedger;
  fetchFn?: typeof fetch;
  nowProvider?: () => number;
  ttlMs?: number;
  backoffMs?: number;
  timeoutMs?: number;
}

function resolveRemoteUrl(explicit?: string): string {
  if (explicit !== undefined) {
    return explicit === 'off' ? '' : explicit.trim();
  }
  const envVal = process.env.CATALOG_REMOTE_URL;
  if (envVal !== undefined) {
    return envVal === 'off' ? '' : envVal.trim();
  }
  // Avoid unintended outbound network calls during unit tests unless explicitly configured
  if (process.env.VITEST) {
    return '';
  }
  return DEFAULT_REMOTE_CATALOG_URL;
}

async function readLocalLedger(localPath: string): Promise<CatalogLedger> {
  try {
    const raw = await fs.readFile(localPath, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    const validated = validateCatalogLedger(parsed);
    if (validated.ok) {
      return validated.ledger;
    }
  } catch {
    // Fallback to bundled DEFAULT_CATALOG silently
  }
  return DEFAULT_CATALOG;
}

/**
 * Stale-While-Revalidate (SWR) 원장 로더.
 * 콜드스타트·네트워크 장애·스키마 오류 시에도 요청을 블로킹하지 않고
 * 즉시 로컬 data/catalog.json(또는 번들 기본값)을 반환하며,
 * 백그라운드 Single-Flight Lock으로 최신 GitHub 원장을 안전하게 갱신한다.
 */
export function createCatalogStore(options: CatalogStoreOptions = {}) {
  const remoteUrl = resolveRemoteUrl(options.remoteUrl);
  const localPath =
    options.localPath ?? path.resolve(process.cwd(), 'data/catalog.json');
  const fetchFn = options.fetchFn ?? fetch;
  const nowProvider = options.nowProvider ?? (() => Date.now());
  const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
  const backoffMs = options.backoffMs ?? DEFAULT_BACKOFF_MS;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let cachedLedger: CatalogLedger | null = options.localLedger ?? null;
  let source: 'local' | 'remote' = 'local';
  let lastSuccessMs = 0;
  let lastAttemptMs = 0;
  let lastRefreshedAt: string | null = null;
  let localInitPromise: Promise<CatalogLedger> | null = null;
  let inflight: Promise<void> | null = null;

  async function ensureLocalLedger(): Promise<CatalogLedger> {
    if (cachedLedger) return cachedLedger;
    if (!localInitPromise) {
      localInitPromise = readLocalLedger(localPath).then((ledger) => {
        if (!cachedLedger) {
          cachedLedger = ledger;
        }
        return cachedLedger;
      });
    }
    return localInitPromise;
  }

  function triggerRefresh() {
    if (!remoteUrl || inflight) return;
    const now = nowProvider();
    if (lastSuccessMs > 0 && now - lastSuccessMs < ttlMs) return;
    if (lastAttemptMs > 0 && now - lastAttemptMs < backoffMs) return;

    lastAttemptMs = now;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    inflight = (async () => {
      try {
        const res = await fetchFn(remoteUrl, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) return;

        const parsed: unknown = await res.json();
        const validated = validateCatalogLedger(parsed);
        if (!validated.ok) return;

        cachedLedger = validated.ledger;
        source = 'remote';
        const doneAt = nowProvider();
        lastSuccessMs = doneAt;
        lastRefreshedAt = new Date(doneAt).toISOString();
      } catch {
        // Keep last valid remote or local ledger silently
      } finally {
        clearTimeout(timer);
        inflight = null;
      }
    })();
  }

  return {
    async getCatalog(): Promise<CatalogResult> {
      const ledger = await ensureLocalLedger();
      const now = nowProvider();
      const stale =
        Boolean(remoteUrl) &&
        (lastSuccessMs === 0 || now - lastSuccessMs >= ttlMs);
      if (stale) {
        triggerRefresh();
      }
      return {
        ledger,
        source,
        stale,
        lastRefreshedAt,
        remoteConfigured: Boolean(remoteUrl),
      };
    },
  };
}
