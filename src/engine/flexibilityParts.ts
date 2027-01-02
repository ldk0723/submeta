import type { FlexibilityScore } from './types';

export const FLEXIBILITY_NOTE =
  '할인받을 곳이 많고 해지하기 쉬울수록 높아요. 감자 깎기가 직접 매긴 점수이고, GenRank 점수가 아니에요.';

/** 갈아타기 점수의 다섯 항목. 점수와 만점을 함께 돌려준다. */
export function getFlexibilityParts(
  score: FlexibilityScore,
): Array<{ label: string; value: number; max: number }> {
  return [
    { label: '할인받을 곳이 많은지', value: score.routeOpenness, max: 25 },
    { label: '요금제를 낮추거나 해지하기 쉬운지', value: score.tierAndFlexibility, max: 20 },
    { label: '가족과 나눠 쓰고 웹에서 결제할 수 있는지', value: score.legalSharingAndWeb, max: 15 },
    { label: '여러 AI가 꾸준히 추천하는지', value: score.aiConsensusStability, max: 20 },
    { label: '같은 분야 1위의 정가보다 싼지', value: score.aiVsValueGap, max: 20 },
  ];
}

/** "AI 6개 모두 추천" 또는 "AI 6개 중 4개가 추천" */
export function describeModelSupport(supportedModels: number, totalModels: number): string {
  return supportedModels === totalModels
    ? `AI ${totalModels}개 모두 추천`
    : `AI ${totalModels}개 중 ${supportedModels}개가 추천`;
}
