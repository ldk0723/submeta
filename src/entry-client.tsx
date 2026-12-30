import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import './styles/theme.css';
import App from './App';
import { DEFAULT_CATALOG, DEFAULT_FX_RATE } from './engine/catalog';
import type { SnapshotData } from './engine/types';
import { parseRoute } from './router';
import type { InitialSsrState } from './types/ssr';

const rootEl = document.getElementById('root')!;
const stateEl = document.getElementById('__SUBMETA_STATE__');

if (stateEl?.textContent?.trim()) {
  const initialState = JSON.parse(stateEl.textContent) as InitialSsrState;
  hydrateRoot(
    rootEl,
    <StrictMode>
      <App initialState={initialState} />
    </StrictMode>,
  );
} else {
  // Dev-mode fallback when Vite serves index.html without SSR state injection.
  // Lazy import keeps snapshot.json out of the SSR client initial bundle.
  void import('../data/snapshot.json').then((snapshotMod) => {
    const snapshot = snapshotMod.default as unknown as SnapshotData;
    const pathname = window.location.pathname || '/';
    const search = window.location.search || '';
    const initialState: InitialSsrState = {
      route: parseRoute(pathname, snapshot, DEFAULT_CATALOG),
      pathname,
      search,
      snapshot,
      catalog: DEFAULT_CATALOG,
      fxRate: DEFAULT_FX_RATE,
      referenceDate: new Date(Date.now() + 9 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10),
      editionSource: 'snapshot',
      catalogSource: 'local',
      editionStale: false,
      catalogStale: false,
      lastRefreshedAt: null,
    };
    createRoot(rootEl).render(
      <StrictMode>
        <App initialState={initialState} />
      </StrictMode>,
    );
  });
}
