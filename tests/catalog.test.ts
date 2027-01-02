import { describe, it, expect } from 'vitest';
import {
  BRANDS,
  OFFERS,
  PRESETS,
  ADVISORY_CARDS,
  calcDynamicKrw,
} from '../src/engine/catalog';

describe('catalog ledger (2026-12-28)', () => {
  it('contains 23 verified brands with corrected prices and slugs', () => {
    expect(BRANDS).toHaveLength(23);
    const wavve = BRANDS.find((b) => b.id === 'wavve');
    const willa = BRANDS.find((b) => b.id === 'willa');
    const yt = BRANDS.find((b) => b.id === 'youtube-premium');
    expect(wavve?.directPriceKrw).toBe(10900);
    expect(willa?.directPriceKrw).toBe(12500);
    expect(yt?.genrankCategoryKey).toBe('software-entertainment-musicstreaming');
    expect(yt?.genrankSlug).toBe('유튜브-프리미엄');
  });

  it('validates offers, presets, dynamic FX rounding, and excludes discontinued cards', () => {
    expect(OFFERS.length).toBeGreaterThanOrEqual(40);
    const ids = new Set<string>();
    for (const o of OFFERS) {
      expect(ids.has(o.id)).toBe(false);
      ids.add(o.id);
      expect(o.covers.length).toBeGreaterThan(0);
      expect(o.sourceUrl).toMatch(/^https:\/\//);
      expect(['2026-12-28', '2027-01-02']).toContain(o.checkedAt);
      if (o.expiresAt) expect(o.expiresAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(PRESETS.map((p) => p.id)).toEqual([
      'basic',
      'ai-worker',
      'student',
      'drama',
      'sports',
      'kids',
      'delivery',
      'book-music',
    ]);
    expect(ADVISORY_CARDS.some((c) => /톡톡O/i.test(c.name))).toBe(false);
    expect(calcDynamicKrw(20, 1450)).toBe(31900);
    expect(calcDynamicKrw(10, 1450)).toBe(16000);
    expect(calcDynamicKrw(8, 1450)).toBe(12800);
  });
});
