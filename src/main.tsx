import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import snapshotJson from '../data/snapshot.json';
import './styles/theme.css';
import App from './App';
import { DEFAULT_CATALOG, DEFAULT_FX_RATE } from './engine/catalog';
import type { SnapshotData } from './engine/types';
import { parseRoute } from './router';
import type { InitialSsrState } from './types/ssr';

const snapshot = snapshotJson as unknown as SnapshotData;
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App initialState={initialState} />
  </StrictMode>,
);
