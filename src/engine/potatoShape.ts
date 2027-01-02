/** 화면의 모든 감자와 공유 이미지가 함께 쓰는 감자 그림. */

export const POTATO_BODY =
  'M46 176 C34 112 84 52 160 46 C206 42 232 54 270 52 C330 50 372 100 364 166 C358 226 312 270 240 268 C206 267 184 276 150 272 C92 268 54 230 46 176 Z';

export const SKIN_STOPS: Array<[number, string]> = [
  [0, '#DDB27C'],
  [0.42, '#B9854D'],
  [0.8, '#8A5A33'],
  [1, '#633C20'],
];

export const FLESH_STOPS: Array<[number, string]> = [
  [0, '#FFFBE2'],
  [0.5, '#FBE8A6'],
  [0.84, '#EDCB71'],
  [1, '#D3A64C'],
];

/** 씨눈: 가운데 x, 가운데 y, 가로 반지름, 세로 반지름, 기울기 */
export const POTATO_EYES: Array<[number, number, number, number, number]> = [
  [112, 146, 13, 5.5, -18],
  [226, 94, 12, 5, 10],
  [304, 150, 13, 5.5, 24],
  [196, 214, 14, 5.5, -6],
  [282, 224, 9, 4, 16],
];

export const PEEL = { cx: 204, top: 27, bottom: 291, rx: 178, ry: 132 };

/** 깎인 자리의 둥근 경계. v는 -1(왼쪽 끝)~1(오른쪽 끝). */
export function peelArc(v: number, back: boolean): string {
  const rx = Math.max(0.1, Math.abs(v) * PEEL.rx).toFixed(1);
  return `A${rx} ${PEEL.ry} 0 0 ${v > 0 !== back ? 1 : 0} ${PEEL.cx} ${back ? PEEL.top : PEEL.bottom}`;
}

/** 아직 껍질이 남은 자리. pct는 0(통감자)~100(다 깎음). */
export function unpeeledPath(pct: number): string {
  if (pct <= 1) return 'M0 0H420V320H0Z';
  return `M${PEEL.cx} ${PEEL.top}${peelArc((pct / 100) * 2 - 1, false)}L420 ${PEEL.bottom}V${PEEL.top}Z`;
}
