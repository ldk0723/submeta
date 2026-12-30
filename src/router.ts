import type {
  CatalogLedger,
  GenRankCategoryKey,
  SnapshotData,
} from './engine/types';

export type ToolKey = 'budget' | 'benefits' | 'split';

export type RouteMatch =
  | { kind: 'home' }
  | { kind: 'categories' }
  | { kind: 'category'; categoryKey: GenRankCategoryKey }
  | { kind: 'brands' }
  | { kind: 'brand'; brandId: string }
  | { kind: 'questions' }
  | { kind: 'question'; slug: string }
  | { kind: 'tool'; tool: ToolKey }
  | { kind: 'not-found'; pathname: string };

const VALID_TOOLS = new Set<ToolKey>(['budget', 'benefits', 'split']);
const LEGACY_HOME_VIEWS = new Set(['picker', 'routes', 'swap', 'receipt']);

function safeDecodeURIComponent(value: string): string | null {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function normalizePathname(rawPathname: string): string {
  const pathOnly = rawPathname.split('?')[0]?.split('#')[0] ?? '/';
  if (!pathOnly || pathOnly === '/') return '/';
  const withLeadingSlash = pathOnly.startsWith('/') ? pathOnly : `/${pathOnly}`;
  const stripped = withLeadingSlash.replace(/\/+$/, '');
  return stripped || '/';
}

export function buildBrandPath(brandId: string): string {
  return `/brands/${encodeURIComponent(brandId)}`;
}

export function buildCategoryPath(categoryKey: GenRankCategoryKey): string {
  return `/categories/${encodeURIComponent(categoryKey)}`;
}

export function buildQuestionPath(slug: string): string {
  return `/questions/${encodeURIComponent(slug)}`;
}

export function buildToolPath(tool: ToolKey): string {
  return `/tools/${tool}`;
}

export function parseRoute(
  pathname: string,
  snapshot: SnapshotData,
  catalog: CatalogLedger,
): RouteMatch {
  const normalized = normalizePathname(pathname);
  if (normalized === '/') {
    return { kind: 'home' };
  }

  const segments = normalized.slice(1).split('/');
  if (segments.length === 1) {
    if (segments[0] === 'categories') return { kind: 'categories' };
    if (segments[0] === 'brands') return { kind: 'brands' };
    if (segments[0] === 'questions') return { kind: 'questions' };
    return { kind: 'not-found', pathname: normalized };
  }

  if (segments.length === 2) {
    const [section, rawSegment] = segments;
    const decoded = safeDecodeURIComponent(rawSegment);
    if (decoded === null || !decoded) {
      return { kind: 'not-found', pathname: normalized };
    }

    if (section === 'categories') {
      if (Object.prototype.hasOwnProperty.call(snapshot.categories, decoded)) {
        return {
          kind: 'category',
          categoryKey: decoded as GenRankCategoryKey,
        };
      }
      return { kind: 'not-found', pathname: normalized };
    }

    if (section === 'brands') {
      if (catalog.brands.some((brand) => brand.id === decoded)) {
        return { kind: 'brand', brandId: decoded };
      }
      return { kind: 'not-found', pathname: normalized };
    }

    if (section === 'questions') {
      const exists = Object.values(snapshot.categories).some((category) =>
        category.questions.some((question) => question.slug === decoded),
      );
      if (exists) {
        return { kind: 'question', slug: decoded };
      }
      return { kind: 'not-found', pathname: normalized };
    }

    if (section === 'tools') {
      if (VALID_TOOLS.has(decoded as ToolKey)) {
        return { kind: 'tool', tool: decoded as ToolKey };
      }
      return { kind: 'not-found', pathname: normalized };
    }
  }

  return { kind: 'not-found', pathname: normalized };
}

export function resolveRedirect(
  pathname: string,
  search: string,
  catalog: CatalogLedger,
): { location: string; status: 301 } | null {
  const normalized = normalizePathname(pathname);
  const rawSearch = search.startsWith('?') ? search.slice(1) : search;

  if (normalized === '/' && rawSearch) {
    const params = new URLSearchParams(rawSearch);
    const view = params.get('view');
    if (view && VALID_TOOLS.has(view as ToolKey)) {
      params.delete('view');
      const nextSearch = params.toString();
      const targetPath = buildToolPath(view as ToolKey);
      return {
        location: nextSearch ? `${targetPath}?${nextSearch}` : targetPath,
        status: 301,
      };
    }
    if (view && LEGACY_HOME_VIEWS.has(view)) {
      params.delete('view');
      const nextSearch = params.toString();
      return {
        location: nextSearch ? `/?${nextSearch}` : '/',
        status: 301,
      };
    }
    return null;
  }

  const segments = normalized.slice(1).split('/');
  if (segments.length === 2 && segments[0] === 'brands') {
    const decoded = safeDecodeURIComponent(segments[1]);
    if (decoded === null || !decoded) return null;

    if (catalog.brands.some((brand) => brand.id === decoded)) {
      return null;
    }

    const lowerDecoded = decoded.toLowerCase();
    const matched = catalog.brands.find(
      (brand) =>
        brand.genrankSlug === decoded ||
        brand.name === decoded ||
        brand.id.toLowerCase() === lowerDecoded ||
        brand.genrankSlug.toLowerCase() === lowerDecoded ||
        brand.name.toLowerCase() === lowerDecoded,
    );
    if (matched) {
      const suffix = rawSearch ? `?${rawSearch}` : '';
      return {
        location: `${buildBrandPath(matched.id)}${suffix}`,
        status: 301,
      };
    }
  }

  return null;
}
