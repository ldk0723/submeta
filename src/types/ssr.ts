import type { CatalogLedger, SnapshotData } from '../engine/types';
import type { RouteMatch } from '../router';

export type { FetchStatus } from '../components/DataStatusBanner';

export interface InitialSsrState {
  route: RouteMatch;
  pathname: string;
  search: string;
  snapshot: SnapshotData;
  catalog: CatalogLedger;
  fxRate: number;
  referenceDate: string;
  editionSource: 'snapshot' | 'live' | 'fallback';
  catalogSource: 'local' | 'remote';
  editionStale: boolean;
  catalogStale: boolean;
  lastRefreshedAt: string | null;
}
