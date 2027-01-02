import { GENRANK_DISCLAIMER } from './catalog';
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

/**
 * 감자 깎기 알감자 영수증 공유용 SVG 생성 (1080×1440 비율, 모든 사용자/외부 문자열 XML 이스케이프)
 */
export function generateReceiptSvg(data: ReceiptPayload): string {
  const width = 540;
  const title = escapeXml(data.title ?? '감자 깎기 알감자 영수증');
  const weekStart = escapeXml(data.weekStart);
  const methodVer = escapeXml(data.methodologyVersion);
  const catalogDate = escapeXml(data.catalogCheckedAt);
  const carrierLabel = escapeXml(data.carrierLabel);
  const brandLine = escapeXml(
    truncateText(data.selectedBrandNames.join(' · ') || '선택 없음', 44),
  );
  const rawDisclaimer = data.disclaimer ?? GENRANK_DISCLAIMER;
  const splitIdx = rawDisclaimer.indexOf('GenRank.com이');
  const disclaimerLine1 = escapeXml(
    rawDisclaimer.length > 42
      ? rawDisclaimer.slice(0, splitIdx > 0 ? splitIdx : 42).trim()
      : rawDisclaimer,
  );
  const disclaimerLine2 = escapeXml(
    rawDisclaimer.length > 42
      ? rawDisclaimer.slice(splitIdx > 0 ? splitIdx : 42).trim()
      : '공식 웹·결합 경로 기준 예상 금액이며 개인 조건에 따라 달라질 수 있습니다.',
  );
  const fxText = `1 USD ≈ ${Math.round(data.fxRate).toLocaleString('ko-KR')}원`;

  const shownOffers = data.offers.slice(0, 8);
  const offerRowsSvg = shownOffers
    .map((o, idx) => {
      const y = 304 + idx * 46;
      const name = escapeXml(truncateText(o.name, 26));
      const hub = escapeXml(truncateText(o.hubName, 18));
      const price = escapeXml(formatWon(o.priceKrw));
      return `
  <text x="48" y="${y}" font-size="14" font-weight="600" fill="#3A2415">${name}</text>
  <text x="48" y="${y + 18}" font-size="11" fill="#6B4B2E">${hub}</text>
  <text x="492" y="${y + 6}" text-anchor="end" font-size="14" font-weight="700" fill="#3A2415">${price}</text>`;
    })
    .join('\n');

  const hasV5Fields = Boolean(
    data.personaTitle ||
      data.originalPaidTotalKrw !== undefined ||
      data.bundleMissTaxKrw !== undefined ||
      data.aiPopularityTaxKrw !== undefined ||
      data.confirmedAppStoreTaxKrw !== undefined,
  );

  const summaryTop = 304 + shownOffers.length * 46 + 24;
  const personaSvg = data.personaTitle
    ? `<rect x="330" y="50" width="162" height="28" rx="4" fill="#F1E2C3" stroke="#3A2415" stroke-width="1.5"/>
  <text x="411" y="69" text-anchor="middle" font-size="11.5" font-weight="800" fill="#3A2415">${escapeXml(truncateText(data.personaTitle, 14))}</text>`
    : '';

  const origTotal = data.originalPaidTotalKrw ?? data.directTotalKrw;
  const taxBreakdownRows: string[] = [];
  let cursorY = summaryTop + (hasV5Fields ? 120 : 108);

  if (hasV5Fields) {
    if ((data.bundleMissTaxKrw ?? 0) > 0) {
      taxBreakdownRows.push(
        `<text x="48" y="${cursorY}" font-size="12" fill="#6B4B2E">· 결합 누락 껍질</text>
  <text x="492" y="${cursorY}" text-anchor="end" font-size="12" font-weight="700" fill="#6B4B2E">-${escapeXml(formatWon(data.bundleMissTaxKrw ?? 0))}</text>`,
      );
      cursorY += 20;
    }
    if ((data.aiPopularityTaxKrw ?? 0) > 0) {
      taxBreakdownRows.push(
        `<text x="48" y="${cursorY}" font-size="12" fill="#6B4B2E">· AI 1위 인기 껍질 (교체 시)</text>
  <text x="492" y="${cursorY}" text-anchor="end" font-size="12" font-weight="700" fill="#6B4B2E">-${escapeXml(formatWon(data.aiPopularityTaxKrw ?? 0))}</text>`,
      );
      cursorY += 20;
    }
    if ((data.confirmedAppStoreTaxKrw ?? 0) > 0) {
      taxBreakdownRows.push(
        `<text x="48" y="${cursorY}" font-size="12" fill="#6B4B2E">· 앱스토어 통행 껍질</text>
  <text x="492" y="${cursorY}" text-anchor="end" font-size="12" font-weight="700" fill="#6B4B2E">-${escapeXml(formatWon(data.confirmedAppStoreTaxKrw ?? 0))}</text>`,
      );
      cursorY += 20;
    }
  }

  const stampY = hasV5Fields ? cursorY + 46 : summaryTop + 152;
  const missedSvg = data.missedSummary
    ? `<text x="270" y="${stampY + 66}" text-anchor="middle" font-size="13" font-weight="700" fill="#3A2415">${escapeXml(data.missedSummary)}</text>
  <text x="270" y="${stampY + 84}" text-anchor="middle" font-size="10" fill="#6B4B2E">GenRank 답변 원문에서 감자 깎기가 직접 센 값</text>`
    : '';
  const footerY = stampY + (missedSvg ? 146 : 96);
  const height = Math.max(720, footerY + 48);

  const headlineCut = Math.max(
    data.savingsVsDirectKrw,
    origTotal - data.optimalTotalKrw,
  );
  const stampTitle =
    headlineCut > 0 ? `월 ${formatWon(headlineCut)} 깎음` : '매끈한 알감자 완성';
  const stampSub =
    headlineCut > 0
      ? `연간 ${formatWon(headlineCut * 12)} 절감`
      : data.annualSavingsKrw > 0
        ? `연간 ${formatWon(data.annualSavingsKrw)} 절감`
        : '공식 경로 검증 완료';

  const summaryCompareRow = hasV5Fields
    ? `<text x="48" y="${summaryTop + 32}" font-size="13" fill="#6B4B2E">껍질 깎기 전 통감자</text>
  <text x="492" y="${summaryTop + 32}" text-anchor="end" font-size="13" text-decoration="line-through" fill="#6B4B2E">${escapeXml(formatWon(origTotal))}</text>
  <text x="48" y="${summaryTop + 58}" font-size="13" fill="#6B4B2E">내 선택 웹 직구독 합계</text>
  <text x="492" y="${summaryTop + 58}" text-anchor="end" font-size="13" fill="#6B4B2E">${escapeXml(formatWon(data.directTotalKrw))}</text>`
    : `<text x="48" y="${summaryTop + 32}" font-size="13" fill="#6B4B2E">AI 1위 그대로 (정가 기준)</text>
  <text x="492" y="${summaryTop + 32}" text-anchor="end" font-size="13" fill="#6B4B2E">${escapeXml(formatWon(data.aiRank1TotalKrw))}</text>
  <text x="48" y="${summaryTop + 58}" font-size="13" fill="#6B4B2E">내 선택 직구독 합계</text>
  <text x="492" y="${summaryTop + 58}" text-anchor="end" font-size="13" fill="#6B4B2E">${escapeXml(formatWon(data.directTotalKrw))}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Pretendard, 'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', 'Noto Sans CJK KR', sans-serif">
  <rect width="${width}" height="${height}" fill="#FCF5E3"/>
  <rect x="24" y="24" width="${width - 48}" height="${height - 48}" rx="6" fill="#FFFDF7" stroke="#E6D6B8" stroke-width="1.5"/>
  <rect x="24" y="24" width="${width - 48}" height="8" rx="3" fill="#3A2415"/>
  <g transform="translate(48, 52)">
    <rect x="0" y="0" width="24" height="24" rx="5" fill="#F1E2C3" stroke="#3A2415" stroke-width="1.5"/>
    <path d="M6.5 14.5c-1-3.1.9-6.6 4.1-7 3.5-.5 6.2 2.4 5.6 6-.5 3.2-3.1 4.9-5.9 4.7-1.9-.1-3.2-1.6-3.8-3.7Z" fill="#3A2415"/>
    <path d="M8.6 14.7c-.6-2 .6-4.3 2.6-4.6 2.1-.3 3.8 1.5 3.4 3.7-.3 1.9-1.8 3-3.6 2.9-1.2-.1-2-.8-2.4-2Z" fill="#F3CF6B"/>
    <path d="M12.2 7.5c0-1.9 1.1-3.1 2.7-3.3-.1 1.6-1 2.9-2.7 3.3Z" fill="#8FA64A"/>
  </g>
  <text x="80" y="69" font-size="14" font-weight="700" fill="#3A2415">감자 깎기</text>
  ${personaSvg}
  <text x="48" y="110" font-size="27" font-weight="800" fill="#3A2415">${title}</text>
  <text x="48" y="136" font-size="12" fill="#6B4B2E">출처: GenRank.com (${weekStart} · v${methodVer})</text>
  <text x="48" y="154" font-size="12" fill="#6B4B2E">요금 확인: ${catalogDate} · ${escapeXml(fxText)} · ${carrierLabel}</text>
  <line x1="48" y1="174" x2="492" y2="174" stroke="#3A2415" stroke-width="1.5" stroke-dasharray="4 4"/>
  <text x="48" y="202" font-size="12" font-weight="700" fill="#6B4B2E">뽑은 구독</text>
  <text x="48" y="224" font-size="14" font-weight="600" fill="#3A2415">${brandLine}</text>
  <line x1="48" y1="246" x2="492" y2="246" stroke="#E6D6B8" stroke-width="1"/>
  <text x="48" y="272" font-size="12" font-weight="700" fill="#6B4B2E">알감자 공식 결제 경로</text>
  <text x="492" y="272" text-anchor="end" font-size="12" font-weight="700" fill="#6B4B2E">월 실부담</text>
${offerRowsSvg}
  <line x1="48" y1="${summaryTop}" x2="492" y2="${summaryTop}" stroke="#3A2415" stroke-width="1.5" stroke-dasharray="4 4"/>
  ${summaryCompareRow}
  <text x="48" y="${summaryTop + 94}" font-size="17" font-weight="800" fill="#3A2415">감자 깎기 알감자 최적가</text>
  <text x="492" y="${summaryTop + 94}" text-anchor="end" font-size="22" font-weight="800" fill="#3A2415">${escapeXml(formatWon(data.optimalTotalKrw))}</text>
  ${taxBreakdownRows.join('\n  ')}
  <g transform="translate(270, ${stampY}) rotate(-2.5)">
    <rect x="-155" y="-28" width="310" height="58" rx="6" fill="#C9F24B" stroke="#3A2415" stroke-width="2.5"/>
    <text x="0" y="-2" text-anchor="middle" font-size="18" font-weight="800" fill="#3A2415">${escapeXml(stampTitle)}</text>
    <text x="0" y="19" text-anchor="middle" font-size="12" font-weight="600" fill="#3A2415">${escapeXml(stampSub)}</text>
  </g>
  ${missedSvg}
  <line x1="48" y1="${footerY - 34}" x2="492" y2="${footerY - 34}" stroke="#E6D6B8" stroke-width="1"/>
  <text x="48" y="${footerY - 12}" font-size="10" fill="#6B4B2E">${disclaimerLine1}</text>
  <text x="48" y="${footerY + 6}" font-size="10" fill="#6B4B2E">${disclaimerLine2}</text>
</svg>`;
}

/**
 * 브라우저 환경에서 SVG 문자열을 1080×1440 PNG Blob으로 변환
 */
export async function svgToPngBlob(
  svg: string,
  width = 1080,
  height = 1440,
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
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 컨텍스트 생성 실패');
    ctx.fillStyle = '#FCF5E3';
    ctx.fillRect(0, 0, width, height);
    const scale = Math.min(width / img.naturalWidth, height / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    ctx.drawImage(img, (width - drawW) / 2, (height - drawH) / 2, drawW, drawH);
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
