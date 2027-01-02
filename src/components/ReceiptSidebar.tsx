import { useEffect, useRef, useState } from 'react';
import { genrankEntityUrl, genrankQuestionUrl } from '../engine/aiTax';
import {
  BRAND_BY_ID,
  CARRIER_LABELS,
  CATALOG_CHECKED_AT,
  GENRANK_DISCLAIMER,
  getSellerLabel,
} from '../engine/catalog';
import { generateBillingIcs } from '../engine/ics';
import { generateReceiptSvg, svgToPngBlob } from '../engine/receipt';
import {
  computeLockedSavingsView,
  type RedPenDiagnosis,
  type SwapBaselineSnapshot,
} from '../engine/redPenDiagnosis';
import { describeMissedRoutes, type RouteMentionEvidence } from '../engine/routeMentions';
import { describeLowerTiers, getSavingsRows, splitSavings } from '../engine/savingsSplit';
import { buildPriceReportUrl } from '../engine/shareState';
import type { OptimizeResult, UserConstraints } from '../engine/types';
import { useAnimatedNumber } from '../hooks/useMotion';
import { buildBrandPath } from '../router';
import { MiniPotato } from './MiniPotato';
import { handleNavClick } from './navClick';
import { buildShareText, describeLine } from './receiptText';

interface ReceiptSidebarProps {
  result: OptimizeResult;
  constraints: UserConstraints;
  weekStart: string;
  methodologyVersion: string;
  catalogCheckedAt?: string;
  fxRate: number;
  diagnosis: RedPenDiagnosis;
  preSwapBaseline?: SwapBaselineSnapshot | null;
  /** 깎인 구독마다, 그 할인을 AI 답변이 얼마나 말했는지 */
  routeEvidence?: RouteMentionEvidence[];
  onSaveCombo: () => void;
  onCopyLink: () => void;
  actionMessage: string | null;
  onFillAiRank1?: () => void;
  onApplyPreset?: () => void;
  onNavigate?: (href: string) => void;
}

const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ReceiptSidebar({
  result,
  constraints,
  weekStart,
  methodologyVersion,
  catalogCheckedAt = CATALOG_CHECKED_AT,
  fxRate,
  diagnosis,
  preSwapBaseline = null,
  routeEvidence = [],
  onSaveCombo,
  onCopyLink,
  actionMessage,
  onFillAiRank1,
  onApplyPreset,
  onNavigate,
}: ReceiptSidebarProps) {
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [shareState, setShareState] = useState('공유 문구 복사');
  const [stampPulsing, setStampPulsing] = useState(false);

  const isEmpty = result.selectedBrandIds.length === 0;
  const missedSummary = describeMissedRoutes(routeEvidence);
  const savingsView = computeLockedSavingsView(diagnosis, result, preSwapBaseline);
  const cutKrw = savingsView.totalSavingsVsAnchorKrw;
  const savingsRows = getSavingsRows(splitSavings(diagnosis, savingsView));
  const lowerTiers = describeLowerTiers(diagnosis);

  const prevCutRef = useRef(cutKrw);
  const animatedOptimal = useAnimatedNumber(result.optimalTotalKrw, 360);
  const animatedCut = useAnimatedNumber(cutKrw, 360);

  useEffect(() => {
    if (prevCutRef.current === cutKrw) return;
    prevCutRef.current = cutKrw;
    setStampPulsing(false);
    const raf = window.requestAnimationFrame(() => setStampPulsing(true));
    const timer = window.setTimeout(() => setStampPulsing(false), 450);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [cutKrw]);

  const selectedBrandNames = result.selectedBrandIds.map((id) => BRAND_BY_ID[id]?.name ?? id);
  const offerNames = result.chosenOffers.map((r) => r.offer.name);

  const buildSvg = () =>
    generateReceiptSvg({
      weekStart,
      methodologyVersion,
      catalogCheckedAt,
      fxRate,
      carrierLabel: CARRIER_LABELS[constraints.carrier],
      selectedBrandNames,
      offers: result.chosenOffers.map((chosen) => {
        const lowerTier = diagnosis.lineItems.find(
          (line) => line.lowerTierLabel && chosen.coveredBrands.includes(line.brandId),
        )?.lowerTierLabel;
        return {
          name: chosen.offer.name,
          hubName: [getSellerLabel(chosen.offer.hubName), lowerTier].filter(Boolean).join(', '),
          priceKrw: chosen.effectivePriceKrw,
        };
      }),
      aiRank1TotalKrw: result.aiRank1TotalKrw,
      directTotalKrw: result.directTotalKrw,
      optimalTotalKrw: result.optimalTotalKrw,
      savingsVsDirectKrw: cutKrw,
      annualSavingsKrw: cutKrw * 12,
      missedSummary: missedSummary ?? undefined,
      savingsRows,
      originalPaidTotalKrw: savingsView.anchorOriginalKrw,
    });

  const handleDownloadSvg = () => {
    triggerDownload(
      new Blob([buildSvg()], { type: 'image/svg+xml;charset=utf-8' }),
      `gamja-peel-receipt-${weekStart}.svg`,
    );
  };

  const handleDownloadPng = async () => {
    setExporting(true);
    try {
      triggerDownload(await svgToPngBlob(buildSvg()), `gamja-peel-receipt-${weekStart}.png`);
    } catch {
      handleDownloadSvg();
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadIcs = () => {
    const now = new Date();
    const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
    const ics = generateBillingIcs({
      title: `감자 깎기 점검 (${selectedBrandNames.slice(0, 2).join(', ') || '구독'})`,
      dayOfMonth: now.getUTCDate(),
      year: nextMonth.getUTCFullYear(),
      month: nextMonth.getUTCMonth() + 1,
      description: `결제할 곳: ${offerNames.join(', ')} (월 ${won(result.optimalTotalKrw)})`,
    });
    triggerDownload(
      new Blob([ics], { type: 'text/calendar;charset=utf-8' }),
      'gamja-peel-reminder.ics',
    );
  };

  const handleCopyShareText = async () => {
    const text = buildShareText({
      beforeKrw: result.optimalTotalKrw + cutKrw,
      afterKrw: result.optimalTotalKrw,
      lowerTiers,
      url: window.location.href,
    });
    try {
      await navigator.clipboard.writeText(text);
      setShareState('복사했어요');
    } catch {
      setShareState('복사가 막혀 있어요');
    }
    window.setTimeout(() => setShareState('공유 문구 복사'), 2200);
  };

  return (
    <section
      id="receipt-panel"
      aria-labelledby="receipt-heading"
      className="scroll-mt-32 lg:scroll-mt-20"
    >
      <h2 id="receipt-heading" className="font-serif-kr text-[28px] leading-tight">
        감자 영수증
      </h2>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleCopyShareText}
          disabled={isEmpty}
          className="peel-press min-h-12 cursor-pointer rounded-full bg-[#3A2415] px-3 text-[15px] font-bold whitespace-nowrap text-[#FCF5E3] hover:bg-[#573620] disabled:opacity-60"
        >
          <span aria-live="polite">{shareState}</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadPng}
          disabled={exporting || isEmpty}
          className="peel-press min-h-12 cursor-pointer rounded-full border-[1.5px] border-[#3A2415] px-3 text-[15px] font-bold whitespace-nowrap hover:bg-[#F1E2C3] disabled:opacity-60"
        >
          {exporting ? '만드는 중' : '이미지 저장'}
        </button>
      </div>

      <div className="receipt-shadow mt-4">
        <div className="receipt-paper px-6 text-[15px] tabular-nums">
          <div className="text-center">
            <MiniPotato peeledPct={100} face className="mx-auto h-auto w-24" />
            <p className="font-serif-kr mt-2 text-2xl leading-tight">
              {isEmpty ? '아직 빈 영수증' : diagnosis.persona.title}
            </p>
            <p className="mt-1.5 text-[13px] text-[#6B4B2E]">
              측정 주 {weekStart} (GenRank v{methodologyVersion})
              <br />
              <a
                href="https://www.genrank.com/ko-kr"
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline underline-offset-2"
              >
                출처: GenRank.com
              </a>
            </p>
          </div>

          <hr className="receipt-cut" />

          {isEmpty ? (
            <div className="space-y-2.5 text-center">
              <p className="break-keep">감자밭에서 쓰는 구독을 뽑으면 여기에 금액이 찍혀요.</p>
              {onFillAiRank1 && (
                <button
                  type="button"
                  onClick={onFillAiRank1}
                  className="tap-target peel-press w-full cursor-pointer rounded-full bg-[#3A2415] px-4 font-bold text-[#FCF5E3]"
                >
                  AI 추천 1위로 채우기
                </button>
              )}
              {onApplyPreset && (
                <button
                  type="button"
                  onClick={onApplyPreset}
                  className="tap-target peel-press w-full cursor-pointer rounded-full border-[1.5px] border-[#3A2415] px-4 font-bold"
                >
                  기본 조합 불러오기
                </button>
              )}
            </div>
          ) : (
            <>
              <dl>
                <div className="flex items-baseline justify-between gap-3 text-[#6B4B2E]">
                  <dt>처음 금액</dt>
                  <dd className="whitespace-nowrap">
                    {cutKrw > 0 ? (
                      <s>{won(savingsView.anchorOriginalKrw)}</s>
                    ) : (
                      won(savingsView.anchorOriginalKrw)
                    )}
                  </dd>
                </div>
                {savingsView.hasSwapBaseline && (
                  <div className="mt-1 flex items-baseline justify-between gap-3 text-[#6B4B2E]">
                    <dt className="break-keep">
                      바꾼 뒤 정가 (
                      {savingsView.swapsApplied
                        .map((s) => `${s.fromBrandName} 대신 ${s.toBrandName}`)
                        .join(', ')}
                      )
                    </dt>
                    <dd className="whitespace-nowrap">{won(savingsView.currentDirectKrw)}</dd>
                  </div>
                )}
                <div className="mt-2 flex items-baseline justify-between gap-3">
                  <dt className="font-bold whitespace-nowrap">깎은 금액</dt>
                  <dd className="font-display text-[40px] leading-none whitespace-nowrap">
                    {won(animatedOptimal)}
                  </dd>
                </div>
              </dl>

              <p className={`receipt-stamp ${stampPulsing ? 'stamp-press' : ''}`}>
                <span className="font-serif-kr block text-[22px] leading-tight">
                  {cutKrw > 0 ? `매달 ${won(animatedCut)} 깎음` : '더 깎을 껍질이 없어요'}
                </span>
                <span className="text-sm font-semibold">
                  {cutKrw > 0 ? `1년이면 ${won(animatedCut * 12)}` : '이미 공식 최저가예요'}
                </span>
              </p>

              {routeEvidence.length > 0 && (
                <div className="mt-5 leading-snug break-keep">
                  {missedSummary && <p className="text-[17px] font-bold">{missedSummary}</p>}
                  <button
                    type="button"
                    aria-expanded={evidenceOpen}
                    aria-controls="route-evidence"
                    onClick={() => setEvidenceOpen((open) => !open)}
                    className="tap-target cursor-pointer text-sm font-semibold underline underline-offset-4"
                  >
                    {evidenceOpen ? '센 질문 접기' : 'GenRank 답변 원문으로 확인하기'}
                  </button>
                  {evidenceOpen && (
                    <div id="route-evidence" className="space-y-3 text-sm">
                      {routeEvidence.map((evidence) => (
                        <div key={evidence.brandId}>
                          <p className="font-bold">
                            {evidence.brandName}, {evidence.routeLabel}
                          </p>
                          <ul>
                            {evidence.questions.map((question) => (
                              <li
                                key={question.slug}
                                className="flex items-center justify-between gap-3"
                              >
                                <a
                                  href={genrankQuestionUrl(question.slug)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="tap-target flex min-w-0 flex-1 items-center py-1 underline decoration-[#CDB48F] underline-offset-4"
                                >
                                  {question.text}
                                </a>
                                <span className="shrink-0 whitespace-nowrap">
                                  {question.answers}개 중 {question.mentioned}개
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                      <p className="text-[#6B4B2E]">
                        {weekStart} 주에 GenRank.com이 모은 답변에서 할인 이름이 나오는지 감자
                        깎기가 직접 센 값이에요.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <hr className="receipt-cut" />

              <ul className="space-y-4">
                {diagnosis.lineItems.map((line) => {
                  const { reason, tags } = describeLine(line, result);
                  const evidence = routeEvidence.find((e) => e.brandId === line.brandId);
                  const rankText = line.genrankRank ? `GenRank ${line.genrankRank}위` : 'GenRank';
                  const brandHref = buildBrandPath(line.brandId);
                  return (
                    <li key={line.brandId} className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <a
                          href={brandHref}
                          onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                          className="font-bold hover:underline"
                        >
                          {line.brandName}
                        </a>
                        <a
                          href={genrankEntityUrl(line.genrankSlug)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`${rankText}, ${line.brandName} 원문`}
                          className="ml-2 text-[13px] whitespace-nowrap text-[#80603F] underline underline-offset-2"
                        >
                          {rankText}
                        </a>
                        <p className="mt-0.5 text-sm leading-snug text-[#6B4B2E] break-keep">
                          {[reason, ...tags].join(', ')}
                        </p>
                        {evidence && (
                          <p className="mt-0.5 text-sm leading-snug break-keep">
                            이 구독이 나온 AI 답변 {evidence.answers}개 중 이 할인도 말한 답변은{' '}
                            <b className="whitespace-nowrap">{evidence.mentioned}개</b>
                          </p>
                        )}
                      </div>
                      <div className="shrink-0 text-right">
                        <span className="block font-bold">{won(line.optimalAllocatedKrw)}</span>
                        {line.deltaKrw > 0 && (
                          <s className="text-sm text-[#80603F]">{won(line.paidKrw)}</s>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>

              {savingsRows.length > 0 && (
                <>
                  <hr className="receipt-cut" />
                  <h3 className="font-bold">이렇게 깎았어요</h3>
                  <dl className="mt-1.5 space-y-1">
                    {savingsRows.map((row) => (
                      <div key={row.key} className="flex items-baseline justify-between gap-3">
                        <dt className="break-keep">
                          {row.label}
                          {row.key === 'lowerTierKrw' && lowerTiers && (
                            <span className="text-sm text-[#6B4B2E]"> ({lowerTiers})</span>
                          )}
                        </dt>
                        <dd className="font-bold whitespace-nowrap">-{won(row.cutKrw)}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}

              {result.expiringSoonOffers.length > 0 && (
                <ul className="mt-3 text-sm font-semibold text-[#A9311D] break-keep">
                  {result.expiringSoonOffers.map((offer) => (
                    <li key={offer.offerId}>
                      {offer.name}: {offer.expiresAt}까지, {offer.daysLeft}일 남았어요
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          <hr className="receipt-cut" />

          <dl className="space-y-0.5 text-[13px] text-[#6B4B2E]">
            {[
              ['통신사', CARRIER_LABELS[constraints.carrier]],
              ['요금 확인일', catalogCheckedAt],
              ['환율', `1달러 ${won(Math.round(fxRate))}`],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-3">
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[13px] leading-relaxed text-[#6B4B2E] break-keep">
            {GENRANK_DISCLAIMER}
          </p>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap justify-center gap-x-4 text-sm font-semibold underline underline-offset-4">
        <button type="button" onClick={onCopyLink} className="tap-target cursor-pointer">
          링크 복사
        </button>
        <button type="button" onClick={onSaveCombo} className="tap-target cursor-pointer">
          조합 저장
        </button>
        <button type="button" onClick={handleDownloadSvg} className="tap-target cursor-pointer">
          SVG 저장
        </button>
        <button type="button" onClick={handleDownloadIcs} className="tap-target cursor-pointer">
          점검 알림 저장
        </button>
        <a
          href={buildPriceReportUrl({ brandNames: selectedBrandNames, offerNames })}
          target="_blank"
          rel="noreferrer"
          className="tap-target inline-flex items-center"
        >
          가격 제보
        </a>
      </div>
      {actionMessage && (
        <p role="status" className="text-center text-sm font-bold">
          {actionMessage}
        </p>
      )}
    </section>
  );
}
