import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import type { SnapshotData } from '../src/engine/types';
import { buildOgSvg, createOgRenderer } from '../server/og';
import {
  buildPageMeta,
  buildRobotsTxt,
  buildSitemapXml,
  escapeJsonForHtml,
  renderHeadTags,
  resolveOrigin,
} from '../server/seo';

function loadRealSnapshot(): SnapshotData {
  return JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'data/snapshot.json'), 'utf8'),
  ) as SnapshotData;
}

const BANNED_BUZZWORDS = ['AI 기반', '한눈에', '인사이트', '스마트한'];
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function extractJsonLdBlocks(html: string): Record<string, unknown>[] {
  const regex = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g;
  const blocks: Record<string, unknown>[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    blocks.push(JSON.parse(match[1]) as Record<string, unknown>);
  }
  return blocks;
}

describe('SEO meta, sitemap, robots.txt, and dynamic OG PNG renderer', () => {
  const snapshot = loadRealSnapshot();
  const catalog = DEFAULT_CATALOG;
  const origin = 'https://submeta.cloud.run';
  const fxRate = 1450;
  const referenceDate = '2026-12-30';

  it('resolves origin preferring envOrigin, then X-Forwarded-Proto + Host, then req.protocol', () => {
    const reqWithForwarded = {
      protocol: 'http',
      get: (header: string) => {
        const key = header.toLowerCase();
        if (key === 'x-forwarded-proto') return 'https';
        if (key === 'host') return 'example.com';
        return undefined;
      },
    };

    expect(
      resolveOrigin(reqWithForwarded, 'https://submeta.cloud.run/'),
    ).toBe('https://submeta.cloud.run');
    expect(
      resolveOrigin(reqWithForwarded, '  https://submeta.cloud.run///  '),
    ).toBe('https://submeta.cloud.run');
    expect(resolveOrigin(reqWithForwarded)).toBe('https://example.com');
    expect(resolveOrigin(reqWithForwarded, '   ')).toBe('https://example.com');

    const reqWithMultiProto = {
      protocol: 'http',
      get: (header: string) => {
        const key = header.toLowerCase();
        if (key === 'x-forwarded-proto') return 'https, http';
        if (key === 'host') return 'proxy.example.com';
        return undefined;
      },
    };
    expect(resolveOrigin(reqWithMultiProto)).toBe('https://proxy.example.com');

    const reqFallback = {
      protocol: 'http',
      get: (header: string) =>
        header.toLowerCase() === 'host' ? 'localhost:8080' : undefined,
    };
    expect(resolveOrigin(reqFallback)).toBe('http://localhost:8080');

    const reqEmptyForwardedProto = {
      protocol: 'http',
      get: (header: string) => {
        const key = header.toLowerCase();
        if (key === 'x-forwarded-proto') return '';
        if (key === 'host') return 'example.com';
        return undefined;
      },
    };
    expect(resolveOrigin(reqEmptyForwardedProto)).toBe('http://example.com');

    const reqInvalidProto = {
      protocol: 'http',
      get: (header: string) => {
        const key = header.toLowerCase();
        if (key === 'x-forwarded-proto') return 'javascript';
        if (key === 'host') return 'example.com';
        return undefined;
      },
    };
    expect(resolveOrigin(reqInvalidProto)).toBe('http://example.com');

    const reqSpoofedHost = {
      protocol: 'https',
      get: (header: string) => {
        const key = header.toLowerCase();
        if (key === 'x-forwarded-proto') return 'https';
        if (key === 'host') return 'evil.com/x@y';
        return undefined;
      },
    };
    expect(resolveOrigin(reqSpoofedHost)).toBe('https://localhost');

    const reqBackslashHost = {
      protocol: 'https',
      get: (header: string) =>
        header.toLowerCase() === 'host' ? 'evil.com\\path' : undefined,
    };
    expect(resolveOrigin(reqBackslashHost)).toBe('https://localhost');

    const reqInvalidFallbackProto = {
      protocol: 'ftp',
      get: (header: string) =>
        header.toLowerCase() === 'host' ? 'example.com' : undefined,
    };
    expect(resolveOrigin(reqInvalidFallbackProto)).toBe('https://example.com');

    const reqCommaHost = {
      protocol: 'https',
      get: (header: string) =>
        header.toLowerCase() === 'host' ? 'example.com, evil.com' : undefined,
    };
    expect(resolveOrigin(reqCommaHost)).toBe('https://localhost');

    const reqPortZero = {
      protocol: 'https',
      get: (header: string) =>
        header.toLowerCase() === 'host' ? 'example.com:0' : undefined,
    };
    expect(resolveOrigin(reqPortZero)).toBe('https://localhost');

    const reqLeadingZeroPort = {
      protocol: 'https',
      get: (header: string) =>
        header.toLowerCase() === 'host' ? 'example.com:080' : undefined,
    };
    expect(resolveOrigin(reqLeadingZeroPort)).toBe('https://localhost');

    const reqMalformedIpv6 = {
      protocol: 'https',
      get: (header: string) =>
        header.toLowerCase() === 'host' ? '[:::]' : undefined,
    };
    expect(resolveOrigin(reqMalformedIpv6)).toBe('https://localhost');

    const reqValidIpv6 = {
      protocol: 'http',
      get: (header: string) =>
        header.toLowerCase() === 'host' ? '[::1]:8080' : undefined,
    };
    expect(resolveOrigin(reqValidIpv6)).toBe('http://[::1]:8080');
  });

  it('escapes JSON safely for inline HTML script tags', () => {
    const escaped = escapeJsonForHtml({ a: '</script><script>\u2028\u2029&' });

    expect(escaped).not.toContain('</script>');
    expect(escaped).not.toContain('<script>');
    expect(escaped).not.toContain('\u2028');
    expect(escaped).not.toContain('\u2029');
    expect(escaped).toContain('\\u003c/script\\u003e');
    expect(escaped).toContain('\\u0026');
    expect(escaped).toContain('\\u2028');
    expect(escaped).toContain('\\u2029');
    expect(JSON.parse(escaped)).toEqual({ a: '</script><script>\u2028\u2029&' });
  });

  it('builds sitemap.xml with exactly 69 canonical URLs and weekStart lastmod', () => {
    const xml = buildSitemapXml(`${origin}/`, snapshot, catalog);
    const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g)).map(
      (m) => m[1],
    );
    const lastmods = Array.from(
      xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g),
    ).map((m) => m[1]);

    expect(locs).toHaveLength(69);
    expect(new Set(locs).size).toBe(69);
    expect(locs.every((loc) => loc.startsWith(origin))).toBe(true);
    expect(lastmods).toHaveLength(69);
    expect(lastmods.every((d) => d === '2026-12-27')).toBe(true);
    expect(locs).toContain(`${origin}/`);
    expect(locs).toContain(`${origin}/categories`);
    expect(locs).toContain(`${origin}/brands`);
    expect(locs).toContain(`${origin}/questions`);
    expect(locs).toContain(`${origin}/tools/budget`);
    expect(locs).toContain(`${origin}/tools/benefits`);
    expect(locs).toContain(`${origin}/tools/split`);
    expect(locs).toContain(`${origin}/brands/chatgpt`);
    expect(locs).toContain(`${origin}/categories/software-ai-assistants`);
    expect(locs).toContain(`${origin}/questions/ai-assistants-best-general`);
  });

  it('builds robots.txt with Allow, Disallow /api/, and Sitemap URL', () => {
    const robots = buildRobotsTxt('https://submeta.cloud.run');

    expect(robots).toContain('User-agent: *');
    expect(robots).toContain('Allow: /');
    expect(robots).toContain('Disallow: /api/');
    expect(robots).toContain('Sitemap: https://submeta.cloud.run/sitemap.xml');
  });

  it('builds unique SEO meta, valid JSON-LD, concrete numbers, and zero buzzwords across routes', () => {
    const routes = [
      { kind: 'home' as const },
      { kind: 'categories' as const },
      {
        kind: 'category' as const,
        categoryKey: 'software-ai-assistants' as const,
      },
      { kind: 'brands' as const },
      { kind: 'brand' as const, brandId: 'chatgpt' },
      { kind: 'questions' as const },
      { kind: 'question' as const, slug: 'ai-assistants-best-general' },
      { kind: 'tool' as const, tool: 'budget' as const },
      { kind: 'tool' as const, tool: 'benefits' as const },
      { kind: 'tool' as const, tool: 'split' as const },
    ];

    const metas = routes.map((route) =>
      buildPageMeta({
        route,
        origin,
        snapshot,
        catalog,
        fxRate,
        referenceDate,
      }),
    );

    const coreMetas = [
      metas[0], // home
      metas[2], // category
      metas[4], // brand
      metas[6], // question
      metas[7], // tool: budget
    ];

    expect(new Set(coreMetas.map((m) => m.title)).size).toBe(coreMetas.length);
    expect(new Set(coreMetas.map((m) => m.description)).size).toBe(
      coreMetas.length,
    );
    expect(new Set(coreMetas.map((m) => m.ogImageUrl)).size).toBe(
      coreMetas.length,
    );

    for (const meta of metas) {
      const head = renderHeadTags(meta);
      expect(meta.robots).toBeUndefined();
      expect(head).not.toContain('noindex');
      expect(head).toContain(`<link rel="canonical" href="${meta.canonicalUrl}"`);
      expect(head).toContain(`<meta property="og:image" content="${meta.ogImageUrl}"`);
      expect(meta.description).toMatch(/\d/);

      for (const word of BANNED_BUZZWORDS) {
        expect(meta.title).not.toContain(word);
        expect(meta.description).not.toContain(word);
      }

      const jsonLd = extractJsonLdBlocks(head);
      expect(jsonLd.length).toBeGreaterThanOrEqual(1);
      expect(jsonLd[0]['@context']).toBe('https://schema.org');
    }

    const notFoundMeta = buildPageMeta({
      route: { kind: 'not-found', pathname: '/missing-page' },
      origin,
      snapshot,
      catalog,
      fxRate,
      referenceDate,
    });
    const notFoundHead = renderHeadTags(notFoundMeta);
    expect(notFoundHead).toContain('<meta name="robots" content="noindex" />');
    expect(notFoundMeta.robots).toBe('noindex');

    const protoCategoryMeta = buildPageMeta({
      route: {
        kind: 'category',
        categoryKey: 'toString' as unknown as import('../src/engine/types').GenRankCategoryKey,
      },
      origin,
      snapshot,
      catalog,
      fxRate,
      referenceDate,
    });
    expect(protoCategoryMeta.robots).toBe('noindex');
    expect(renderHeadTags(protoCategoryMeta)).toContain(
      '<meta name="robots" content="noindex" />',
    );
  });

  it('escapes HTML special characters in renderHeadTags', () => {
    const html = renderHeadTags({
      title: 'Test <Title> & "Quote"',
      description: 'Desc with <tag> & "quotes" \'apostrophe\'',
      canonicalUrl: 'https://example.com/?a=1&b=2',
      ogImageUrl: 'https://example.com/og.png?x=1&y=2',
      ogType: 'website',
      jsonLd: [{ '@context': 'https://schema.org', name: '</script>&test' }],
    });

    expect(html).toContain('&lt;Title&gt; &amp; &quot;Quote&quot;');
    expect(html).not.toContain('<tag>');
    expect(html).not.toContain('</script>&test');
    expect(html).toContain('\\u003c/script\\u003e\\u0026test');
  });

  it('XML-escapes all special characters in buildOgSvg', () => {
    const svg = buildOgSvg({
      eyebrow: '<eyebrow & "1" \'a\'>',
      title: '<title & "2" \'b\'>',
      metric: '<metric & "3" \'c\'>',
      metricSub: '<sub & "4" \'d\'>',
      footerLine: '<footer & "5" \'e\'>',
    });

    expect(svg).toContain('&lt;eyebrow &amp; &quot;1&quot; &apos;a&apos;&gt;');
    expect(svg).toContain('&lt;title &amp; &quot;2&quot; &apos;b&apos;&gt;');
    expect(svg).toContain('&lt;metric &amp; &quot;3&quot; &apos;c&apos;&gt;');
    expect(svg).toContain('&lt;sub &amp; &quot;4&quot; &apos;d&apos;&gt;');
    expect(svg).toContain('&lt;footer &amp; &quot;5&quot; &apos;e&apos;&gt;');
    expect(svg).not.toContain('<eyebrow');
    expect(svg).not.toContain('<title &');
    expect(svg).not.toContain('<metric');
    expect(svg).not.toContain('<sub &');
    expect(svg).not.toContain('<footer');
  });

  it('truncates long Korean question titles with ellipsis instead of silently dropping words', () => {
    const svg = buildOgSvg({
      eyebrow: '질문 감사',
      title:
        '한국에서 대학생이나 직장인이 ChatGPT와 Claude와 Gemini와 넷플릭스와 유튜브 프리미엄을 동시에 구독할 때 가장 저렴한 공식 결합 경로는 무엇인가요?',
      metric: '월 14,600원 절약',
      metricSub: '공식 결합 기준',
      footerLine: '출처: GenRank.com',
    });

    expect(svg).toContain('…');
    expect(svg).not.toContain('무엇인가요?');
  });

  it('renders cached 1200x630 PNG buffers and returns null for unknown slugs', () => {
    const renderer = createOgRenderer({
      fontFiles: [
        '/nonexistent/missing-font.ttf',
        '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc',
        '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',
      ],
      maxCacheEntries: 2,
    });

    const homePng1 = renderer.renderPng({
      kind: 'home',
      snapshot,
      catalog,
      fxRate,
      referenceDate,
    });
    expect(homePng1).not.toBeNull();
    expect(Buffer.isBuffer(homePng1)).toBe(true);
    expect(homePng1!.length).toBeGreaterThan(1000);
    expect(homePng1!.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
    // PNG IHDR width/height bytes verify 1200x630 dimensions
    expect(homePng1!.readUInt32BE(16)).toBe(1200);
    expect(homePng1!.readUInt32BE(20)).toBe(630);

    const homePng2 = renderer.renderPng({
      kind: 'home',
      snapshot,
      catalog,
      fxRate,
      referenceDate,
    });
    expect(homePng2).toBe(homePng1);

    const brandPng = renderer.renderPng({
      kind: 'brand',
      slug: 'chatgpt',
      snapshot,
      catalog,
      fxRate,
      referenceDate,
    });
    expect(brandPng).not.toBeNull();
    expect(brandPng!.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
    expect(brandPng!.readUInt32BE(16)).toBe(1200);
    expect(brandPng!.readUInt32BE(20)).toBe(630);

    const categoryPng = renderer.renderPng({
      kind: 'category',
      slug: 'software-ai-assistants',
      snapshot,
      catalog,
      fxRate,
      referenceDate,
    });
    expect(categoryPng).not.toBeNull();
    expect(categoryPng!.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);

    const questionPng = renderer.renderPng({
      kind: 'question',
      slug: 'ai-assistants-best-general',
      snapshot,
      catalog,
      fxRate,
      referenceDate,
    });
    expect(questionPng).not.toBeNull();
    expect(questionPng!.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);

    const toolPng = renderer.renderPng({
      kind: 'tool',
      slug: 'budget',
      snapshot,
      catalog,
      fxRate,
      referenceDate,
    });
    expect(toolPng).not.toBeNull();
    expect(toolPng!.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);

    expect(
      renderer.renderPng({
        kind: 'brand',
        slug: 'does-not-exist',
        snapshot,
        catalog,
        fxRate,
        referenceDate,
      }),
    ).toBeNull();
    expect(
      renderer.renderPng({
        kind: 'category',
        slug: 'does-not-exist',
        snapshot,
        catalog,
        fxRate,
        referenceDate,
      }),
    ).toBeNull();
    expect(
      renderer.renderPng({
        kind: 'question',
        slug: 'does-not-exist',
        snapshot,
        catalog,
        fxRate,
        referenceDate,
      }),
    ).toBeNull();
    expect(
      renderer.renderPng({
        kind: 'tool',
        slug: 'does-not-exist',
        snapshot,
        catalog,
        fxRate,
        referenceDate,
      }),
    ).toBeNull();
    expect(
      renderer.renderPng({
        kind: 'brand',
        snapshot,
        catalog,
        fxRate,
        referenceDate,
      }),
    ).toBeNull();
  }, 15000);

  it('renders Korean home OG PNG using only bundled server/assets/og-font.otf without system fonts', () => {
    const renderer = createOgRenderer({
      fontFiles: [path.resolve(process.cwd(), 'server/assets/og-font.otf')],
      loadSystemFonts: false,
    });
    const png = renderer.renderPng({
      kind: 'home',
      snapshot,
      catalog,
      fxRate,
      referenceDate,
    });
    expect(png).not.toBeNull();
    expect(png!.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
    expect(png!.readUInt32BE(16)).toBe(1200);
    expect(png!.readUInt32BE(20)).toBe(630);
    expect(png!.length).toBeGreaterThan(15000);
  });
});
