import { describe, it, expect } from 'vitest';
import {
  serializeShareQuery,
  parseShareQuery,
  buildPriceReportUrl,
} from '../src/engine/shareState';
import { generateReceiptSvg } from '../src/engine/receipt';
import { generateBillingIcs } from '../src/engine/ics';

describe('export and share utilities', () => {
  it('escapes XML/XSS characters in receipt SVG and renders attribution, totals, stamp, and disclaimer', () => {
    const svg = generateReceiptSvg({
      weekStart: '2026-12-27',
      methodologyVersion: '7.3',
      catalogCheckedAt: '2026-12-28',
      fxRate: 1450,
      carrierLabel: '알뜰폰',
      selectedBrandNames: ['<script>alert(1)</script> & Co'],
      offers: [
        {
          name: '유독 AI Pro & 유튜브',
          hubName: 'LG U+ <유독>',
          priceKrw: 29000,
        },
      ],
      aiRank1TotalKrw: 43900,
      directTotalKrw: 43900,
      optimalTotalKrw: 29000,
      savingsVsDirectKrw: 14900,
      annualSavingsKrw: 178800,
    });
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; Co');
    expect(svg).toContain('출처: GenRank.com');
    expect(svg).toContain('보증하지 않습니다');
    expect(svg).toContain('43,900');
    expect(svg).toContain('29,000');
    expect(svg).toContain('14,900');
    expect(svg).toContain('178,800');
    expect(svg).toContain('#FFFDF7');
    expect(svg).toContain('#3A2415');
    expect(svg).toContain('#C9F24B');
  });

  it('generates valid CRLF .ics calendar with UTC timestamp and month-end clamping', () => {
    const ics = generateBillingIcs({
      title: '구독 결제 점검, 유독',
      dayOfMonth: 31,
      year: 2027,
      month: 2,
      description: '해지 확인\n다음 달 결제 체크',
    });
    const parts = ics.split('\r\n');
    expect(parts[0]).toBe('BEGIN:VCALENDAR');
    expect(parts[parts.length - 1]).toBe('END:VCALENDAR');
    expect(ics.replace(/\r\n/g, '')).not.toContain('\n');
    expect(ics).toMatch(/DTSTAMP:\d{8}T\d{6}Z/);
    expect(ics).toContain('DTSTART;VALUE=DATE:20270228');
    expect(ics).toContain('SUMMARY:구독 결제 점검\\, 유독');
  });

  it('roundtrips URL share query and safely handles invalid parameters', () => {
    const query = serializeShareQuery({
      brandIds: ['gemini', 'youtube-premium'],
      carrier: 'LGU',
      allowAds: false,
      allowContract: true,
      allowAnnual: true,
      isStudent: false,
      ownedMemberships: ['naver-membership'],
      uplusVip: true,
      swapApplied: true,
    });
    const parsed = parseShareQuery(query);
    expect(parsed).toEqual({
      brandIds: ['gemini', 'youtube-premium'],
      carrier: 'LGU',
      allowAds: false,
      allowContract: true,
      allowAnnual: true,
      isStudent: false,
      ownedMemberships: ['naver-membership'],
      uplusVip: true,
      swapApplied: true,
    });

    expect(parseShareQuery('?b=unknown-id&c=invalid')).toBeNull();
    const partial = parseShareQuery('?b=netflix,bogus&c=INVALID');
    expect(partial?.brandIds).toEqual(['netflix']);
    expect(partial?.carrier).toBe('MVNO');
  });

  it('builds encoded GitHub Issue prefill URL for price reporting', () => {
    const url = buildPriceReportUrl({
      brandNames: ['넷플릭스', 'TVING'],
      offerNames: ['SSG 쓱7클럽 티빙형(광고형)'],
      note: '가격이 4,500원으로 변경됨',
    });
    expect(url).toMatch(/^https:\/\/github\.com\/.*\/issues\/new\?/);
    expect(url).toContain('title=');
    expect(url).toContain('body=');
    expect(decodeURIComponent(url)).toContain('SSG 쓱7클럽');
  });
});
