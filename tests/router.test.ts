import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { parseShareQuery, serializeShareQuery } from '../src/engine/shareState';
import type { SnapshotData } from '../src/engine/types';
import {
  buildBrandPath,
  buildCategoryPath,
  buildQuestionPath,
  buildToolPath,
  parseRoute,
  resolveRedirect,
} from '../src/router';

function loadRealSnapshot(): SnapshotData {
  return JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'data/snapshot.json'), 'utf8'),
  ) as SnapshotData;
}

describe('shared router and share query modelId extension', () => {
  const snapshot = loadRealSnapshot();
  const catalog = DEFAULT_CATALOG;

  it('parses all route shapes and strips trailing slashes except root', () => {
    expect(parseRoute('/', snapshot, catalog)).toEqual({ kind: 'home' });
    expect(parseRoute('/categories', snapshot, catalog)).toEqual({
      kind: 'categories',
    });
    expect(parseRoute('/categories/', snapshot, catalog)).toEqual({
      kind: 'categories',
    });
    expect(
      parseRoute('/categories/software-ai-assistants', snapshot, catalog),
    ).toEqual({
      kind: 'category',
      categoryKey: 'software-ai-assistants',
    });
    expect(parseRoute('/brands', snapshot, catalog)).toEqual({
      kind: 'brands',
    });
    expect(parseRoute('/brands/chatgpt', snapshot, catalog)).toEqual({
      kind: 'brand',
      brandId: 'chatgpt',
    });
    expect(parseRoute('/brands/chatgpt/', snapshot, catalog)).toEqual({
      kind: 'brand',
      brandId: 'chatgpt',
    });
    expect(parseRoute('/questions', snapshot, catalog)).toEqual({
      kind: 'questions',
    });
    expect(
      parseRoute('/questions/ai-assistants-best-general', snapshot, catalog),
    ).toEqual({
      kind: 'question',
      slug: 'ai-assistants-best-general',
    });
    expect(parseRoute('/tools/budget', snapshot, catalog)).toEqual({
      kind: 'tool',
      tool: 'budget',
    });
    expect(parseRoute('/tools/benefits', snapshot, catalog)).toEqual({
      kind: 'tool',
      tool: 'benefits',
    });
    expect(parseRoute('/tools/split', snapshot, catalog)).toEqual({
      kind: 'tool',
      tool: 'split',
    });
    expect(parseRoute('/unknown/path', snapshot, catalog)).toEqual({
      kind: 'not-found',
      pathname: '/unknown/path',
    });
    expect(parseRoute('/categories/nonexistent', snapshot, catalog)).toEqual({
      kind: 'not-found',
      pathname: '/categories/nonexistent',
    });
    expect(parseRoute('/categories/toString', snapshot, catalog)).toEqual({
      kind: 'not-found',
      pathname: '/categories/toString',
    });
    expect(parseRoute('/brands/chatgpt-2', snapshot, catalog)).toEqual({
      kind: 'not-found',
      pathname: '/brands/chatgpt-2',
    });
    expect(parseRoute('/questions/no-such-question', snapshot, catalog)).toEqual({
      kind: 'not-found',
      pathname: '/questions/no-such-question',
    });
    expect(parseRoute('/tools', snapshot, catalog)).toEqual({
      kind: 'not-found',
      pathname: '/tools',
    });
    expect(parseRoute('/tools/unknown', snapshot, catalog)).toEqual({
      kind: 'not-found',
      pathname: '/tools/unknown',
    });
  });

  it('resolves 301 redirects for legacy view params and non-canonical brand slugs', () => {
    expect(resolveRedirect('/', '?view=budget&c=SKT', catalog)).toEqual({
      location: '/tools/budget?c=SKT',
      status: 301,
    });
    expect(resolveRedirect('/', '?view=benefits', catalog)).toEqual({
      location: '/tools/benefits',
      status: 301,
    });
    expect(resolveRedirect('/', '?view=split', catalog)).toEqual({
      location: '/tools/split',
      status: 301,
    });
    expect(resolveRedirect('/', '?view=receipt&b=netflix', catalog)).toEqual({
      location: '/?b=netflix',
      status: 301,
    });
    expect(resolveRedirect('/', '?view=picker', catalog)).toEqual({
      location: '/',
      status: 301,
    });
    expect(resolveRedirect('/', '?view=routes&b=chatgpt', catalog)).toEqual({
      location: '/?b=chatgpt',
      status: 301,
    });
    expect(resolveRedirect('/', '?view=swap', catalog)).toEqual({
      location: '/',
      status: 301,
    });
    expect(
      resolveRedirect('/brands/%EB%84%B7%ED%94%8C%EB%A6%AD%EC%8A%A4', '', catalog),
    ).toEqual({
      location: '/brands/netflix',
      status: 301,
    });
    expect(resolveRedirect('/brands/chatgpt-2', '?c=KT', catalog)).toEqual({
      location: '/brands/chatgpt?c=KT',
      status: 301,
    });
    expect(resolveRedirect('/brands/디즈니+', '', catalog)).toEqual({
      location: '/brands/disney-plus',
      status: 301,
    });
    expect(resolveRedirect('/brands/ChatGPT', '?c=LGU', catalog)).toEqual({
      location: '/brands/chatgpt?c=LGU',
      status: 301,
    });
    expect(resolveRedirect('/brands/netflix', '', catalog)).toBeNull();
    expect(resolveRedirect('/brands/netflix', '?c=SKT', catalog)).toBeNull();
    expect(resolveRedirect('/brands/unknown-slug', '', catalog)).toBeNull();
    expect(resolveRedirect('/', '?c=SKT', catalog)).toBeNull();
    expect(resolveRedirect('/', '?view=unknown', catalog)).toBeNull();
  });

  it('handles malformed percent encoding safely without throwing URIError', () => {
    expect(() =>
      parseRoute('/brands/%E0%A4%A', snapshot, catalog),
    ).not.toThrow();
    expect(parseRoute('/brands/%E0%A4%A', snapshot, catalog)).toEqual({
      kind: 'not-found',
      pathname: '/brands/%E0%A4%A',
    });
    expect(parseRoute('/questions/%ZZ', snapshot, catalog)).toEqual({
      kind: 'not-found',
      pathname: '/questions/%ZZ',
    });
    expect(parseRoute('/categories/%E0%A4%A', snapshot, catalog)).toEqual({
      kind: 'not-found',
      pathname: '/categories/%E0%A4%A',
    });
    expect(() =>
      resolveRedirect('/brands/%E0%A4%A', '', catalog),
    ).not.toThrow();
    expect(resolveRedirect('/brands/%E0%A4%A', '', catalog)).toBeNull();
  });

  it('builds canonical paths for brands, categories, questions, and tools', () => {
    expect(buildBrandPath('chatgpt')).toBe('/brands/chatgpt');
    expect(buildCategoryPath('software-ai-assistants')).toBe(
      '/categories/software-ai-assistants',
    );
    expect(buildQuestionPath('ai-assistants-best-general')).toBe(
      '/questions/ai-assistants-best-general',
    );
    expect(buildQuestionPath('질문 테스트')).toBe(
      '/questions/%EC%A7%88%EB%AC%B8%20%ED%85%8C%EC%8A%A4%ED%8A%B8',
    );
    expect(buildToolPath('budget')).toBe('/tools/budget');
    expect(buildToolPath('benefits')).toBe('/tools/benefits');
    expect(buildToolPath('split')).toBe('/tools/split');
  });

  it('round-trips modelId via m query param and omits consensus or empty values', () => {
    const query = serializeShareQuery({
      brandIds: ['chatgpt', 'netflix'],
      carrier: 'SKT',
      allowAds: true,
      allowContract: false,
      allowAnnual: false,
      isStudent: false,
      ownedMemberships: [],
      uplusVip: false,
      swapApplied: false,
      modelId: 'openai/gpt-6-luna',
    });
    expect(new URLSearchParams(query.slice(1)).get('m')).toBe(
      'openai/gpt-6-luna',
    );
    const parsed = parseShareQuery(query);
    expect(parsed?.modelId).toBe('openai/gpt-6-luna');

    const consensusQuery = serializeShareQuery({
      brandIds: ['chatgpt'],
      carrier: 'MVNO',
      allowAds: true,
      allowContract: false,
      allowAnnual: false,
      isStudent: false,
      ownedMemberships: [],
      uplusVip: false,
      modelId: 'consensus',
    });
    expect(new URLSearchParams(consensusQuery.slice(1)).has('m')).toBe(false);
    expect(parseShareQuery(consensusQuery)?.modelId).toBeUndefined();
    expect(parseShareQuery('?b=chatgpt&m=')?.modelId).toBeUndefined();
  });
});
