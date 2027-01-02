import type { LockedSavingsView, RedPenLineItem } from '../engine/redPenDiagnosis';

export interface PeelLayer {
  brandId: string;
  brandName: string;
  cutKrw: number;
}

export interface PeelView {
  layers: PeelLayer[];
  beforeKrw: number;
  savedKrw: number;
  nowKrw: number;
  goalKrw: number;
  goalCutPct: number;
}

/** 깎을 수 있는 껍질: 절감액이 있는 구독(iOS 결제 차액 포함). */
export function getPeelLayers(lineItems: RedPenLineItem[]): PeelLayer[] {
  return lineItems
    .filter((item) => item.deltaKrw > 0)
    .map((item) => ({
      brandId: item.brandId,
      brandName: item.brandName,
      cutKrw: item.deltaKrw,
    }));
}

/** 전체 진행률(0~100)에서 index번째 껍질이 벗겨진 비율(0~1). 껍질은 순서대로 벗겨진다. */
export function getLayerShare(pct: number, index: number, layerCount: number): number {
  return Math.max(0, Math.min(1, (pct / 100) * layerCount - index));
}

/**
 * 진행률에 맞춰 화면 금액을 계산한다.
 * 0%는 최초 지출, 100%는 엔진의 최적 금액과 정확히 같다.
 * 대안 교체 중에는 최초 지출 기준이 고정되어 구독별 절감액 합과 총 절감액이 다를 수 있으므로,
 * 총 절감액을 껍질 두께 비율로 나눈다.
 */
export function computePeelView(
  lineItems: RedPenLineItem[],
  savings: LockedSavingsView,
  pct: number,
): PeelView {
  const layers = getPeelLayers(lineItems);
  const totalCut = savings.totalSavingsVsAnchorKrw;
  const layerSum = layers.reduce((sum, layer) => sum + layer.cutKrw, 0);
  const peeledSum = layers.reduce(
    (sum, layer, i) => sum + layer.cutKrw * getLayerShare(pct, i, layers.length),
    0,
  );
  const ratio = layerSum > 0 ? peeledSum / layerSum : pct / 100;
  const savedKrw =
    pct >= 100 ? totalCut : Math.min(totalCut, Math.round((totalCut * ratio) / 10) * 10);

  return {
    layers,
    beforeKrw: savings.anchorOriginalKrw,
    savedKrw,
    nowKrw: savings.anchorOriginalKrw - savedKrw,
    goalKrw: savings.anchorOriginalKrw - totalCut,
    goalCutPct:
      savings.anchorOriginalKrw > 0
        ? Math.round((totalCut / savings.anchorOriginalKrw) * 100)
        : 0,
  };
}
