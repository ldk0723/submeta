import type { RedPenLineItem } from '../engine/redPenDiagnosis';
import type { OptimizeResult } from '../engine/types';

export interface LineReason {
  reason: string;
  tags: string[];
}

/** 이 구독이 왜 이 금액이 됐는지와, 그 대신 감수하는 조건. */
export function describeLine(line: RedPenLineItem, result: OptimizeResult): LineReason {
  const offer = result.chosenOffers.find((chosen) =>
    chosen.coveredBrands.includes(line.brandId),
  )?.offer;
  if (!offer) return { reason: '', tags: [] };
  if (offer.isCurrentPayment) return { reason: '지금 결제 그대로', tags: [] };

  const tags = [
    line.lowerTierLabel ?? (offer.hasAds && '광고형'),
    offer.requiresContract && '12개월 약정',
    offer.requiresAnnual && '연간 결제',
    // 한 상품이 두 줄에 걸쳐도 추가 금액은 한 번만 적는다.
    offer.requiresNaverClub &&
      (line.brandId === 'naver-membership' ||
        !result.selectedBrandIds.includes('naver-membership')) &&
      '1년 뒤 월 4,900원 추가',
  ].filter((tag): tag is string => Boolean(tag));

  if (line.deltaKrw === 0) return { reason: '이미 공식 최저가', tags };
  return { reason: offer.name, tags };
}

export function buildShareText(args: {
  beforeKrw: number;
  afterKrw: number;
  /** 낮은 요금제로 바꾼 구독. 예: "넷플릭스 광고형". 없으면 빈 문자열 */
  lowerTiers: string;
  url: string;
}): string {
  const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;
  const savedKrw = args.beforeKrw - args.afterKrw;
  const headline =
    savedKrw > 0
      ? `내 구독 감자 깎았더니 월 ${won(args.beforeKrw)}이 ${won(args.afterKrw)} 됐어요. 1년이면 ${won(savedKrw * 12)} 덜 내요.`
      : `내 구독은 이미 알감자예요. 월 ${won(args.afterKrw)}.`;
  return [
    args.lowerTiers ? `${headline} (${args.lowerTiers} 요금 기준)` : headline,
    args.url,
    '출처: GenRank.com',
  ].join('\n');
}
