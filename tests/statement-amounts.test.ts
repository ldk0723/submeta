import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CATALOG } from '../src/engine/catalog';
import { optimizeBundle } from '../src/engine/optimizer';
import { buildRedPenDiagnosis } from '../src/engine/redPenDiagnosis';
import { parseBillingStatement } from '../src/engine/statementParser';
import type { SnapshotData, UserConstraints } from '../src/engine/types';

const snapshot = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'data/snapshot.json'), 'utf8'),
) as SnapshotData;

const base: UserConstraints = {
  carrier: 'MVNO',
  allowAds: true,
  allowContract: false,
  allowAnnual: false,
  isStudent: false,
  ownedMemberships: [],
  fxRate: 1450,
  referenceDate: '2027-01-02',
};

function diagnose(text: string) {
  const parsed = parseBillingStatement(text, DEFAULT_CATALOG, 1450);
  const result = optimizeBundle(
    parsed.brandIds,
    { ...base, currentPaymentsKrw: parsed.pastedAmountsByBrand },
    DEFAULT_CATALOG,
    snapshot,
  );
  const diagnosis = buildRedPenDiagnosis({
    result,
    swaps: [],
    detectedIosBrandIds: parsed.detectedIosBrandIds,
    pastedAmountsByBrand: parsed.pastedAmountsByBrand,
    snapshot,
    catalog: DEFAULT_CATALOG,
    fxRate: 1450,
  });
  return { parsed, result, diagnosis };
}

describe('명세서 금액', () => {
  it('정가가 아니라 입력한 금액을 기준으로 절약액을 계산한다', () => {
    const { diagnosis } = diagnose('넷플릭스 7,000원');
    expect(diagnosis.originalPaidTotalKrw).toBe(7000);
    expect(diagnosis.optimalTotalKrw).toBe(4900);
    expect(diagnosis.totalHeadlineCutKrw).toBe(2100);
  });

  it('지금 내는 금액이 더 싸면 그대로 두고, 해지나 가입을 권하지 않는다', () => {
    const { result, diagnosis } = diagnose('넷플릭스 3,000원');
    expect(diagnosis.optimalTotalKrw).toBe(3000);
    expect(diagnosis.totalHeadlineCutKrw).toBe(0);
    expect(result.chosenOffers[0].offer.isCurrentPayment).toBe(true);
    expect(result.steps.map((step) => step.kind)).toEqual(['check']);
  });

  it('날짜와 시각, 누적 금액을 결제 금액으로 읽지 않는다', () => {
    for (const text of [
      '넷플릭스 12/28 13,500원',
      '12/28 넷플릭스 13,500원',
      '2026-12-28 넷플릭스 13,500',
      '[Web발신]\n신한카드(1234)승인 홍*동 13,500원(일시불)12/28 14:03 넷플릭스 누적1,234,560원',
    ]) {
      expect(parseBillingStatement(text).pastedAmountsByBrand).toEqual({ netflix: 13500 });
    }
  });

  it('카드 문자처럼 금액과 가게 이름이 다른 줄에 있어도 짝을 짓는다', () => {
    const parsed = parseBillingStatement(
      '[Web발신]\n13,500원 일시불\n12/28 14:03\n넷플릭스\n[Web발신]\n11,900원 일시불\n12/29 09:10\nSpotify',
    );
    expect(parsed.pastedAmountsByBrand).toEqual({ netflix: 13500, spotify: 11900 });
    expect(parsed.unrecognizedLines).toEqual([]);
  });

  it('다른 가게의 금액을 구독 금액으로 가져오지 않는다', () => {
    const parsed = parseBillingStatement('스타벅스 5,500원\n넷플릭스');
    expect(parsed.pastedAmountsByBrand).toEqual({});
    expect(parsed.items[0].amountNote).toBe('missing');
    expect(parsed.unrecognizedLines).toEqual(['스타벅스 5,500원']);
  });

  it('구분 기호 없이 한 줄에 적은 여러 구독을 나눈다', () => {
    expect(
      parseBillingStatement('넷플릭스 13,500원 Spotify 11,900원').pastedAmountsByBrand,
    ).toEqual({ netflix: 13500, spotify: 11900 });
    expect(
      parseBillingStatement('13,500원 넷플릭스 11,900원 Spotify').pastedAmountsByBrand,
    ).toEqual({ netflix: 13500, spotify: 11900 });
  });

  it('연간 결제로 보이는 큰 금액은 월 지출로 쓰지 않는다', () => {
    const { parsed, diagnosis } = diagnose('디즈니+ 99,000원');
    expect(parsed.items[0].amountNote).toBe('not-monthly');
    expect(diagnosis.originalPaidTotalKrw).toBe(11500);
  });

  it('껍질 합계와 구독별 금액이 총액과 항상 맞는다', () => {
    const { diagnosis } = diagnose(
      'Apple.com/bill ChatGPT 33,000원 / 넷플릭스 7,000원 / Spotify 5,000원 / 티빙 17,000원',
    );
    expect(diagnosis.originalPaidTotalKrw - diagnosis.totalHeadlineCutKrw).toBe(
      diagnosis.optimalTotalKrw,
    );
    expect(diagnosis.bundleMissTaxKrw + diagnosis.confirmedAppStoreTaxKrw).toBe(
      diagnosis.totalHeadlineCutKrw,
    );
    expect(
      diagnosis.lineItems.reduce((sum, item) => sum + item.optimalAllocatedKrw, 0),
    ).toBe(diagnosis.optimalTotalKrw);
  });
});
