import { GENRANK_DISCLAIMER } from './catalog';
import { FLESH_STOPS, POTATO_BODY } from './potatoShape';
import type { ReceiptPayload } from './types';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatWon(amount: number): string {
  return `${Math.round(amount).toLocaleString('ko-KR')}원`;
}

function truncateText(text: string, maxLen: number): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}

const WIDTH = 540;
const PAPER_LEFT = 30;
const PAPER_RIGHT = 510;
const LEFT = 62;
const RIGHT = 478;
const CENTER = 270;
const TOOTH = 16;

/** 위아래가 톱니로 뜯긴 영수증 종이 */
function paperPath(top: number, bottom: number): string {
  const teeth = Math.round((PAPER_RIGHT - PAPER_LEFT) / TOOTH);
  let path = `M${PAPER_LEFT} ${top + 9}`;
  for (let i = 0; i < teeth; i++) path += `l${TOOTH / 2} -9l${TOOTH / 2} 9`;
  path += `V${bottom - 9}`;
  for (let i = 0; i < teeth; i++) path += `l-${TOOTH / 2} 9l-${TOOTH / 2} -9`;
  return `${path}Z`;
}

/** 공유용 영수증 그림. 항목 수만큼 길어지고, 바깥에서 온 글자는 모두 이스케이프한다. */
export function generateReceiptSvg(data: ReceiptPayload): string {
  const rows: string[] = [];
  let y = 0;

  const center = (text: string, size: number, weight = 400, fill = '#3A2415') =>
    rows.push(
      `<text x="${CENTER}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="${weight}" fill="${fill}">${escapeXml(text)}</text>`,
    );
  const pair = (
    label: string,
    value: string,
    { size = 15, weight = 400, fill = '#3A2415', strike = false } = {},
  ) =>
    rows.push(
      `<text x="${LEFT}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}">${escapeXml(label)}</text>`,
      `<text x="${RIGHT}" y="${y}" text-anchor="end" font-size="${size}" font-weight="${weight}" fill="${fill}"${strike ? ' text-decoration="line-through"' : ''}>${escapeXml(value)}</text>`,
    );
  const divider = () =>
    rows.push(
      `<line x1="${LEFT}" y1="${y}" x2="${RIGHT}" y2="${y}" stroke="#3A2415" stroke-width="1.5" stroke-dasharray="5 5"/>`,
    );

  const beforeKrw = data.originalPaidTotalKrw ?? data.directTotalKrw;
  const cutKrw = Math.max(data.savingsVsDirectKrw, beforeKrw - data.optimalTotalKrw);

  y = 168;
  center(data.title ?? '감자 영수증', 30, 800);
  y += 28;
  center(`측정 주 ${data.weekStart} (GenRank v${data.methodologyVersion})`, 13, 400, '#6B4B2E');
  y += 19;
  center('출처: GenRank.com', 13, 600, '#6B4B2E');

  y += 24;
  divider();
  y += 34;
  pair('처음 금액', formatWon(beforeKrw), { fill: '#6B4B2E', strike: cutKrw > 0 });
  y += 46;
  rows.push(
    `<text x="${LEFT}" y="${y}" font-size="17" font-weight="700" fill="#3A2415">깎은 금액</text>`,
    `<text x="${RIGHT}" y="${y}" text-anchor="end" font-size="40" font-weight="800" fill="#3A2415">${escapeXml(formatWon(data.optimalTotalKrw))}</text>`,
  );

  y += 56;
  const stampTitle = cutKrw > 0 ? `매달 ${formatWon(cutKrw)} 깎음` : '더 깎을 껍질이 없어요';
  const stampSub = cutKrw > 0 ? `1년이면 ${formatWon(cutKrw * 12)}` : '이미 공식 최저가예요';
  rows.push(`<g transform="translate(${CENTER}, ${y}) rotate(-3)">
    <rect x="-142" y="-31" width="284" height="62" rx="12" fill="#C9F24B" stroke="#3A2415" stroke-width="2.5"/>
    <text x="0" y="-3" text-anchor="middle" font-size="20" font-weight="800" fill="#3A2415">${escapeXml(stampTitle)}</text>
    <text x="0" y="19" text-anchor="middle" font-size="14" font-weight="600" fill="#3A2415">${escapeXml(stampSub)}</text>
  </g>`);

  if (data.missedSummary) {
    y += 72;
    center(data.missedSummary, 15, 700);
    y += 20;
    center('GenRank 답변 원문에서 감자 깎기가 직접 센 값', 12, 400, '#6B4B2E');
    y += 26;
  } else {
    y += 62;
  }

  divider();
  y += 30;
  rows.push(
    `<text x="${LEFT}" y="${y}" font-size="13" fill="#6B4B2E">${escapeXml(truncateText(data.selectedBrandNames.join(', ') || '고른 구독 없음', 42))}</text>`,
  );
  for (const offer of data.offers) {
    y += 32;
    pair(truncateText(offer.name, 24), formatWon(offer.priceKrw), { weight: 600 });
    y += 18;
    rows.push(
      `<text x="${LEFT}" y="${y}" font-size="12" fill="#6B4B2E">${escapeXml(truncateText(offer.hubName, 30))}</text>`,
    );
  }

  if (data.savingsRows && data.savingsRows.length > 0) {
    y += 26;
    divider();
    y += 6;
    for (const row of data.savingsRows) {
      y += 24;
      pair(row.label, `-${formatWon(row.cutKrw)}`);
    }
  }

  y += 26;
  divider();
  y += 6;
  for (const [label, value] of [
    ['통신사', data.carrierLabel],
    ['요금 확인일', data.catalogCheckedAt],
    ['환율', `1달러 ${formatWon(data.fxRate)}`],
  ]) {
    y += 20;
    pair(label, value, { size: 12, fill: '#6B4B2E' });
  }

  y += 14;
  const disclaimer = data.disclaimer ?? GENRANK_DISCLAIMER;
  const splitAt = disclaimer.indexOf('GenRank.com이');
  for (const line of splitAt > 0
    ? [disclaimer.slice(0, splitAt), disclaimer.slice(splitAt)]
    : [disclaimer]) {
    y += 17;
    center(line.trim(), 10.5, 400, '#6B4B2E');
  }

  const paperBottom = y + 40;
  const height = paperBottom + 28;
  const stops = (list: Array<[number, string]>) =>
    list.map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}" font-family="Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', 'Noto Sans CJK KR', sans-serif">
  <defs><radialGradient id="flesh" cx="36%" cy="26%" r="84%">${stops(FLESH_STOPS)}</radialGradient></defs>
  <rect width="${WIDTH}" height="${height}" fill="#F1E2C3"/>
  <path d="${paperPath(28, paperBottom)}" fill="#FFFDF7"/>
  <g transform="translate(216, 50) scale(0.27)">
    <path d="${POTATO_BODY}" fill="url(#flesh)"/>
    <ellipse cx="136" cy="88" rx="42" ry="17" fill="#FFFFFF" opacity="0.72" transform="rotate(-24 136 88)"/>
    <ellipse cx="172" cy="152" rx="8" ry="10" fill="#3A2415"/>
    <ellipse cx="242" cy="152" rx="8" ry="10" fill="#3A2415"/>
    <path d="M188 174 Q207 197 226 174" fill="none" stroke="#3A2415" stroke-width="6" stroke-linecap="round"/>
  </g>
  ${rows.join('\n  ')}
</svg>`;
}

/** 브라우저에서 SVG를 PNG로 바꾼다. 높이는 그림 비율을 따른다. */
export async function svgToPngBlob(
  svg: string,
  width = 1080,
): Promise<Blob> {
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('SVG 이미지 렌더링 실패'));
      img.src = url;
    });
    const height = Math.round((width * img.naturalHeight) / img.naturalWidth);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 컨텍스트 생성 실패');
    ctx.drawImage(img, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG 변환 실패'));
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
