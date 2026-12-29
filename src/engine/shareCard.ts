import { GENRANK_DISCLAIMER } from './catalog';
import type { OptimizeResult } from './types';

export interface SubscriptionPersona {
  id: 'master' | 'ai-pioneer' | 'bundle-hunter' | 'smart-starter' | 'direct-escape';
  title: string;
  tagline: string;
  accentHex: string;
  monthlySavingsKrw: number;
  annualSavingsKrw: number;
  threeYearSavingsKrw: number;
  aiGapAnnualKrw: number;
  savingsRatePct: number;
}

export interface ShareCardPayload {
  persona: SubscriptionPersona;
  weekStart: string;
  methodologyVersion: string;
  catalogCheckedAt: string;
  selectedBrandNames: string[];
  optimalTotalKrw: number;
  directTotalKrw: number;
  aiRank1TotalKrw: number;
  topRouteNames: string[];
  disclaimer?: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function won(amount: number): string {
  return `${Math.round(amount).toLocaleString('ko-KR')}원`;
}

function truncate(text: string, maxLen: number): string {
  return text.length > maxLen ? `${text.slice(0, maxLen - 1)}…` : text;
}

export function diagnoseSubscriptionPersona(
  result: OptimizeResult,
): SubscriptionPersona {
  const monthlySavingsKrw = Math.max(0, result.savingsVsDirectKrw);
  const annualSavingsKrw = monthlySavingsKrw * 12;
  const threeYearSavingsKrw = annualSavingsKrw * 3;
  const aiGapAnnualKrw = Math.max(0, result.savingsVsAiRank1Krw) * 12;
  const hasAi = result.selectedBrandIds.some((id) =>
    ['chatgpt', 'claude', 'gemini', 'perplexity'].includes(id),
  );
  const bundleCount = result.chosenOffers.filter(
    (o) => o.coveredBrands.length >= 2,
  ).length;

  if (result.savingsRatePct >= 30) {
    return {
      id: 'master',
      title: '구독 마스터형',
      tagline: '공식 결합 경로를 빈틈없이 챙겨 상위 절약 구간에 진입했습니다.',
      accentHex: '#059669',
      monthlySavingsKrw,
      annualSavingsKrw,
      threeYearSavingsKrw,
      aiGapAnnualKrw,
      savingsRatePct: result.savingsRatePct,
    };
  }
  if (hasAi && monthlySavingsKrw >= 5000) {
    return {
      id: 'ai-pioneer',
      title: '알뜰 AI 개척자',
      tagline: 'AI 구독과 일상 OTT를 공식 결합으로 영리하게 묶어 쓰는 타입입니다.',
      accentHex: '#1D4ED8',
      monthlySavingsKrw,
      annualSavingsKrw,
      threeYearSavingsKrw,
      aiGapAnnualKrw,
      savingsRatePct: result.savingsRatePct,
    };
  }
  if (bundleCount > 0) {
    return {
      id: 'bundle-hunter',
      title: '통신 결합 사냥꾼',
      tagline: '흩어진 개별 결제를 제휴 패스 하나로 모아 고정비를 줄였습니다.',
      accentHex: '#0284C7',
      monthlySavingsKrw,
      annualSavingsKrw,
      threeYearSavingsKrw,
      aiGapAnnualKrw,
      savingsRatePct: result.savingsRatePct,
    };
  }
  if (monthlySavingsKrw > 0) {
    return {
      id: 'smart-starter',
      title: '절약 입문형',
      tagline: '첫 공식 할인 경로를 찾았습니다. 동급 스왑으로 더 아낄 수 있습니다.',
      accentHex: '#059669',
      monthlySavingsKrw,
      annualSavingsKrw,
      threeYearSavingsKrw,
      aiGapAnnualKrw,
      savingsRatePct: result.savingsRatePct,
    };
  }
  return {
    id: 'direct-escape',
    title: '직결제 탈출 대상',
    tagline: '현재는 직결제 위주입니다. 월 예산 추천기나 숨은 혜택으로 바로 아껴보세요.',
    accentHex: '#E11D48',
    monthlySavingsKrw,
    annualSavingsKrw,
    threeYearSavingsKrw,
    aiGapAnnualKrw,
    savingsRatePct: result.savingsRatePct,
  };
}

/**
 * SNS·단톡방 공유용 1080×1440 비율 영수증 결과 카드 SVG 생성 (모든 문자열 XML 이스케이프)
 */
export function generateShareCardSvg(data: ShareCardPayload): string {
  const width = 540;
  const height = 720;
  const p = data.persona;
  const brandLine = escapeXml(
    truncate(data.selectedBrandNames.join(' · ') || '선택 없음', 42),
  );
  const routes = data.topRouteNames.slice(0, 3);
  const rawDisclaimer = data.disclaimer ?? GENRANK_DISCLAIMER;
  const splitIdx = rawDisclaimer.indexOf('GenRank.com이');
  const d1 = escapeXml(
    rawDisclaimer.slice(0, splitIdx > 0 ? splitIdx : 44).trim(),
  );
  const d2 = escapeXml(
    rawDisclaimer.slice(splitIdx > 0 ? splitIdx : 44).trim(),
  );

  const routeSvg = routes
    .map((name, i) => {
      const y = 508 + i * 26;
      return `<text x="52" y="${y}" font-size="12.5" font-weight="600" fill="#0F172A">✓ ${escapeXml(truncate(name, 34))}</text>`;
    })
    .join('\n  ');

  const stampTitle =
    p.monthlySavingsKrw > 0
      ? `월 ${won(p.monthlySavingsKrw)} 절약`
      : '최저가 점검 완료';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="#0F172A"/>
  <rect x="26" y="26" width="${width - 52}" height="${height - 52}" rx="16" fill="#F8FAFC"/>
  <rect x="26" y="26" width="${width - 52}" height="8" rx="4" fill="${escapeXml(p.accentHex)}"/>

  <text x="52" y="72" font-size="11" font-weight="700" letter-spacing="1.8" fill="#1D4ED8">구독메타 · 나의 구독 영수증 카드</text>
  <text x="488" y="72" text-anchor="end" font-size="11" font-weight="600" fill="#64748B">${escapeXml(data.catalogCheckedAt)}</text>

  <text x="52" y="122" font-size="32" font-weight="800" fill="#0F172A">${escapeXml(p.title)}</text>
  <text x="52" y="150" font-size="13" fill="#475569">${escapeXml(truncate(p.tagline, 38))}</text>

  <line x1="52" y1="176" x2="488" y2="176" stroke="#CBD5E1" stroke-width="1.5" stroke-dasharray="5 4"/>

  <rect x="52" y="198" width="436" height="122" rx="12" fill="#0F172A"/>
  <text x="74" y="228" font-size="12" font-weight="600" fill="#94A3B8">3년 누적 절약 예상액</text>
  <text x="74" y="274" font-size="36" font-weight="800" fill="#34D399">${escapeXml(won(p.threeYearSavingsKrw))}</text>
  <text x="74" y="302" font-size="12.5" font-weight="600" fill="#F8FAFC">월 ${escapeXml(won(p.monthlySavingsKrw))} · 1년 ${escapeXml(won(p.annualSavingsKrw))} · 절감률 ${p.savingsRatePct}%</text>

  <rect x="52" y="336" width="212" height="74" rx="10" fill="#ECFDF5" stroke="#A7F3D0"/>
  <text x="68" y="362" font-size="11" font-weight="700" fill="#059669">구독메타 공식 최적가</text>
  <text x="68" y="392" font-size="22" font-weight="800" fill="#059669">${escapeXml(won(data.optimalTotalKrw))}</text>

  <rect x="276" y="336" width="212" height="74" rx="10" fill="#FFF1F2" stroke="#FECDD3"/>
  <text x="292" y="362" font-size="11" font-weight="700" fill="#E11D48">AI 1위 그대로 대비</text>
  <text x="292" y="392" font-size="22" font-weight="800" fill="#E11D48">연 ${escapeXml(won(p.aiGapAnnualKrw))}</text>

  <text x="52" y="442" font-size="11" font-weight="700" fill="#64748B">내 구독 조합</text>
  <text x="52" y="464" font-size="13.5" font-weight="700" fill="#0F172A">${brandLine}</text>

  <line x1="52" y1="482" x2="488" y2="482" stroke="#CBD5E1" stroke-width="1"/>
  ${routeSvg || '<text x="52" y="508" font-size="12.5" fill="#64748B">공식 최저가 경로 자동 매칭</text>'}

  <g transform="translate(390, 588) rotate(-4)">
    <rect x="-92" y="-22" width="184" height="44" rx="6" fill="#FFF1F2" stroke="#E11D48" stroke-width="2"/>
    <text x="0" y="6" text-anchor="middle" font-size="14" font-weight="800" fill="#E11D48">${escapeXml(stampTitle)}</text>
  </g>

  <line x1="52" y1="628" x2="488" y2="628" stroke="#CBD5E1" stroke-width="1" stroke-dasharray="4 4"/>
  <text x="52" y="650" font-size="10.5" font-weight="700" fill="#475569">출처: GenRank.com (${escapeXml(data.weekStart)} · v${escapeXml(data.methodologyVersion)}) · 요금 기준 ${escapeXml(data.catalogCheckedAt)}</text>
  <text x="52" y="668" font-size="9.5" fill="#64748B">${d1}</text>
  <text x="52" y="682" font-size="9.5" fill="#64748B">${d2}</text>
</svg>`;
}
