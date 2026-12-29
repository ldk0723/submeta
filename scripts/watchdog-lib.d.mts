export interface UrlHashEntry {
  hash?: string;
  priceTokens?: string[];
  lastCheckedAt?: string;
  status?: number;
}

export interface UrlDiffResult {
  status: 'new' | 'unchanged' | 'hashChanged' | 'priceChanged';
  addedPrices: string[];
  removedPrices: string[];
}

export interface PriceChangeItem {
  url: string;
  addedPrices: string[];
  removedPrices: string[];
}

export interface OnlineResultItem {
  url: string;
  status: number | string;
  hash: string;
  priceCount: number;
  diffStatus: string;
}

export function stripHtmlToText(html: unknown): string;
export function extractPriceTokens(html: unknown): string[];
export function computeTextHash(plainText: unknown): string;
export function diffUrlSnapshot(
  prevEntry: UrlHashEntry | undefined | null,
  nextEntry: UrlHashEntry,
): UrlDiffResult;
export function buildWatchdogMarkdown(args: {
  today: string;
  offlineOnly: boolean;
  catalogCheckedAt: string;
  counts: { brands: number; offers: number; advisoryCards: number };
  errors: string[];
  warnings: string[];
  priceChanges: PriceChangeItem[];
  hashChanges: string[];
  onlineResults: OnlineResultItem[];
}): string;
