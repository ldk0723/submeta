import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { genrankCategoryUrl } from '../engine/aiTax';
import {
  computeLockedSavingsView,
  type RedPenDiagnosis,
  type SwapBaselineSnapshot,
} from '../engine/redPenDiagnosis';
import {
  SAMPLE_STATEMENTS,
  type ParsedStatementResult,
} from '../engine/statementParser';
import { describeLowerTiers, splitSavings } from '../engine/savingsSplit';
import type { OptimizeResult, SwapSuggestion } from '../engine/types';
import { computePeelView, getLayerShare } from './peelProgress';
import { PotatoArt } from './PotatoArt';

export interface PotatoPeelBoardProps {
  weekStart: string;
  methodologyVersion: string;
  diagnosis: RedPenDiagnosis;
  result: OptimizeResult;
  swaps: SwapSuggestion[];
  preSwapBaseline?: SwapBaselineSnapshot | null;
  onApplyStatementText: (text: string) => ParsedStatementResult;
  lastParseResult: ParsedStatementResult | null;
  onApplySwap: (swap: SwapSuggestion) => void;
  onUndoSwap: (() => void) | null;
  canUndoSwap: boolean;
  detectedIosBrandIds: string[];
  activeModelLabel?: string | null;
  onResetToDefault: () => void;
  /** 아직 아무것도 고르지 않은 방문자에게 보여주는 기본 조합인지 */
  isExample?: boolean;
  /** 확인한 AI 답변 수와, 그중 공식 할인을 말하지 않은 수 */
  answerStats?: { total: number; missed: number };
  /** 처음 그릴 때의 깎기 진행률(0~100). 기본은 통감자. */
  initialPct?: number;
}

const TAP_DISTANCE_PX = 8;
/** 떨어진 껍질이 감자를 덮지 않는 개수. 넘치면 마지막 하나로 묶는다. */
const MAX_PEEL_LABELS = 4;

const won = (value: number) => value.toLocaleString('ko-KR');

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

export function PotatoPeelBoard({
  weekStart,
  methodologyVersion,
  diagnosis,
  result,
  swaps,
  preSwapBaseline = null,
  onApplyStatementText,
  lastParseResult,
  onApplySwap,
  onUndoSwap,
  canUndoSwap,
  detectedIosBrandIds,
  activeModelLabel,
  onResetToDefault,
  isExample = false,
  answerStats,
  initialPct = 0,
}: PotatoPeelBoardProps) {
  const [pct, setPct] = useState(initialPct);
  const [rawText, setRawText] = useState('');
  const isEmptyParse = Boolean(lastParseResult && lastParseResult.items.length === 0);
  const [statementOpen, setStatementOpen] = useState(isEmptyParse);

  const heroRef = useRef<HTMLDivElement | null>(null);
  const statementRef = useRef<HTMLTextAreaElement | null>(null);
  const frameRef = useRef(0);
  const touchedRef = useRef(false);
  const keepPeeledRef = useRef(false);
  const dragRef = useRef<{ x: number; pct: number; moved: boolean } | null>(null);

  const savingsView = computeLockedSavingsView(diagnosis, result, preSwapBaseline);
  const peel = computePeelView(diagnosis.lineItems, savingsView, pct);
  const layerCount =
    peel.layers.length > 0 ? peel.layers.length : savingsView.totalSavingsVsAnchorKrw > 0 ? 1 : 0;
  // 대안 교체 뒤에는 최초 지출 기준이 고정돼 구독별 금액의 합이 총 절약액과 달라서 적지 않는다.
  const fallenPeels = savingsView.hasSwapBaseline
    ? []
    : peel.layers.filter((_, i) => getLayerShare(pct, i, layerCount) >= 1);
  const shownPeels = fallenPeels.length > MAX_PEEL_LABELS ? MAX_PEEL_LABELS - 1 : MAX_PEEL_LABELS;
  const morePeels = fallenPeels.slice(shownPeels);
  const hasSubscriptions = result.selectedBrandIds.length > 0;
  const canPeel = layerCount > 0;
  const isDone = !canPeel || pct >= 100;
  const topSwap = swaps[0] ?? null;
  const split = splitSavings(diagnosis, savingsView);
  const savingsText = [
    split.sameTierKrw > 0 && `같은 요금제로 ${won(split.sameTierKrw)}원`,
    split.lowerTierKrw > 0 &&
      `요금제를 낮춰(${describeLowerTiers(diagnosis)}) ${won(split.lowerTierKrw)}원`,
    split.appStoreKrw > 0 && `앱스토어 대신 웹에서 결제해 ${won(split.appStoreKrw)}원`,
    split.swapKrw > 0 && `다른 구독으로 바꿔 ${won(split.swapKrw)}원`,
  ]
    .filter(Boolean)
    .join(', ');
  const brandNames = diagnosis.lineItems.map((item) => item.brandName).join(', ');
  const keptCount = result.chosenOffers.filter((chosen) => chosen.offer.isCurrentPayment).length;

  const stopGlide = () => cancelAnimationFrame(frameRef.current);

  const glide = (from: number, to: number) => {
    stopGlide();
    if (prefersReducedMotion()) {
      setPct(to);
      return;
    }
    const duration = 300 + Math.abs(to - from) * 11;
    const startedAt = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - startedAt) / duration));
      const eased = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
      setPct(Math.round(from + (to - from) * eased));
      if (t < 1) frameRef.current = requestAnimationFrame(step);
    };
    frameRef.current = requestAnimationFrame(step);
  };

  const revealResult = () => {
    touchedRef.current = true;
    heroRef.current?.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
    glide(0, 100);
  };

  // 첫 방문에서 한 번 끝까지 깎아, 큰 금액이 실제 결과에서 멈추게 한다.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!touchedRef.current) glide(initialPct, 100);
    }, 500);
    return () => {
      window.clearTimeout(timer);
      stopGlide();
    };
  }, []);

  // 구독 구성이 바뀌면 새 감자로 시작한다. 대안 교체는 이미 깎은 상태를 유지한다.
  const comboKey = `${result.selectedBrandIds.join(',')}|${detectedIosBrandIds.join(',')}`;
  const lastComboRef = useRef(comboKey);
  useEffect(() => {
    if (comboKey === lastComboRef.current) return;
    lastComboRef.current = comboKey;
    if (keepPeeledRef.current) {
      keepPeeledRef.current = false;
      return;
    }
    touchedRef.current = true;
    stopGlide();
    setPct(0);
  }, [comboKey]);

  // 명세서를 읽으면 감자로 올라가 결과까지 깎아 보여준다. (위의 초기화 다음에 실행되어야 한다)
  const lastParseRef = useRef(lastParseResult);
  useEffect(() => {
    if (lastParseResult === lastParseRef.current) return;
    lastParseRef.current = lastParseResult;
    if (!lastParseResult) return;
    if (lastParseResult.items.length > 0) revealResult();
    else setStatementOpen(true);
  }, [lastParseResult]);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!canPeel || (event.pointerType === 'mouse' && event.button !== 0)) return;
    touchedRef.current = true;
    stopGlide();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, pct, moved: false };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = event.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < TAP_DISTANCE_PX) return;
    drag.moved = true;
    const width = Math.max(1, event.currentTarget.clientWidth * 0.85);
    setPct(Math.round(Math.max(0, Math.min(100, drag.pct + (dx / width) * 100))));
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.moved || pct >= 100) return;
    // 톡 누르면 껍질 한 겹을 깎는다.
    const layersPeeled = Math.floor((pct / 100) * layerCount + 0.001);
    glide(pct, Math.min(100, Math.ceil(((layersPeeled + 1) / layerCount) * 100)));
  };

  const handlePointerCancel = () => {
    dragRef.current = null;
  };

  const handlePeelAll = () => {
    touchedRef.current = true;
    glide(pct, pct >= 100 ? 0 : 100);
  };

  const handleSwap = () => {
    if (!topSwap) return;
    keepPeeledRef.current = true;
    touchedRef.current = true;
    stopGlide();
    setPct(100);
    onApplySwap(topSwap);
  };

  const handleUndoSwap = () => {
    if (!onUndoSwap) return;
    keepPeeledRef.current = true;
    onUndoSwap();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (rawText.trim()) {
      onApplyStatementText(rawText);
      return;
    }
    revealResult();
  };

  const handleSample = (text: string) => {
    setRawText(text);
    onApplyStatementText(text);
  };

  const openStatement = () => {
    setStatementOpen(true);
    requestAnimationFrame(() => statementRef.current?.focus());
  };

  // 명세서로 계산한 조합이 그대로일 때만, 금액을 어떻게 읽었는지 가격 아래에 알린다.
  const isStatementCombo =
    lastParseResult?.brandIds.join(',') === result.selectedBrandIds.join(',');
  const amountNotes = (isStatementCombo ? (lastParseResult?.items ?? []) : []).flatMap((item) => {
    if (item.amountNote === 'missing') {
      return [`${item.brandName}: 금액을 찾지 못해 정가로 계산했어요.`];
    }
    if (item.amountNote === 'not-monthly') {
      return [`${item.brandName}: 한 달 요금으로 보기엔 금액이 커서 정가로 계산했어요.`];
    }
    if (item.amountNote === 'above-list') {
      return [`${item.brandName}: 기본 요금제보다 많이 내고 있어서, 절약액에 요금제를 낮추는 금액이 들어 있어요.`];
    }
    return [];
  });

  const swapSummaryText = savingsView.swapsApplied
    .map((s) => `${s.fromBrandName} 대신 ${s.toBrandName}`)
    .join(', ');

  return (
    <section
      id="potato-board"
      aria-labelledby="potato-hero-heading"
      className="peel-hero-section scroll-mt-20 text-[#3A2415]"
    >
      <div ref={heroRef} className="peel-hero scroll-mt-20">
        <div className="peel-hero-title">
          <h1 id="potato-hero-heading" className="font-jua">
            구독료, <span className="inline-block">감자처럼 깎아요</span>
          </h1>
          {answerStats && answerStats.total > 0 && (
            <p className="peel-hero-lead">
              GenRank가 모은 AI 답변 {answerStats.total}개 중 {answerStats.missed}개는 공식 할인을
              안 알려줬어요. 그 할인을 찾아 깎아드려요.
            </p>
          )}
        </div>

        <div className="peel-hero-stage">
          <div
            className={`peel-stage ${canPeel ? 'cursor-ew-resize' : ''}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
          >
            {/* 키보드와 화면 낭독기용. 손가락과 마우스는 감자 전체에서 받는다. */}
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={canPeel ? pct : 100}
              disabled={!canPeel}
              onChange={(event) => {
                touchedRef.current = true;
                stopGlide();
                setPct(Number(event.target.value));
              }}
              aria-label="감자 껍질 깎기"
              aria-valuetext={`${won(peel.savedKrw)}원 깎음, 월 ${won(peel.nowKrw)}원`}
              className="peel-range"
            />
            <PotatoArt
              pct={canPeel ? pct : 100}
              layerCount={layerCount}
              subscriptionCount={result.selectedBrandIds.length}
            />
            {fallenPeels.length > 0 && (
              <ul aria-label="깎은 껍질" className="peel-curls">
                {fallenPeels.slice(0, shownPeels).map((layer) => (
                  <li key={layer.brandId} className="peel-curl">
                    {layer.brandName} <b className="tabular-nums">-{won(layer.cutKrw)}원</b>
                  </li>
                ))}
                {morePeels.length > 0 && (
                  <li className="peel-curl">
                    그 외 {morePeels.length}개{' '}
                    <b className="tabular-nums">
                      -{won(morePeels.reduce((sum, layer) => sum + layer.cutKrw, 0))}원
                    </b>
                  </li>
                )}
              </ul>
            )}
            {isDone && hasSubscriptions && (
              <div className="peel-stamp">
                {!canPeel ? '이미' : savingsView.hasSwapBaseline ? '구독 바꿔서' : '공식 최저가'}
                <span className="font-jua">{canPeel ? `-${peel.goalCutPct}%` : '알감자'}</span>
              </div>
            )}
          </div>
          {activeModelLabel && (
            <button
              type="button"
              onClick={onResetToDefault}
              className="tap-target mx-auto flex cursor-pointer items-center gap-1.5 text-sm font-semibold underline underline-offset-4"
            >
              {activeModelLabel} 추천 조합이에요. 원래대로 돌리기
            </button>
          )}
        </div>

        <div className="peel-hero-money pt-2.5 lg:pt-0">
          {hasSubscriptions && (
            <p className="mb-1 text-base leading-snug text-[#6B4B2E] break-keep">
              <b>{isExample ? '예시 조합' : `내 구독 ${result.selectedBrandIds.length}개`}</b>{' '}
              {brandNames}
            </p>
          )}
          <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
            <span className="font-medium">
              {canPeel && isDone ? '앞으로' : '이번 달'}{' '}
              {canPeel && <s className="text-[#80603F] tabular-nums">{won(peel.beforeKrw)}원</s>}
            </span>
            {canPeel && (
              <span className="rounded-full bg-[#C9F24B] px-3.5 py-1 font-semibold tabular-nums">
                {won(peel.savedKrw)}원 깎았어요
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <p className="peel-hero-price font-jua">
              {won(peel.nowKrw)}
              <span className="ml-1 text-[0.45em]">원</span>
            </p>
            {isDone && hasSubscriptions && (
              <a
                href="#receipt-panel"
                className="peel-press inline-flex min-h-11 shrink-0 items-center rounded-full border-2 border-[#3A2415] bg-[#FFFDF7] px-2.5 text-[14px] font-bold text-[#3A2415] sm:px-4 sm:text-[15px]"
              >
                영수증 보기
              </a>
            )}
          </div>

          <a href="#diagnostic-workspace" className="peel-press peel-cta font-jua">
            내 구독으로 시작하기
          </a>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={handlePeelAll}
              disabled={!canPeel}
              className="peel-press peel-cta-secondary"
            >
              {!canPeel ? '깎을 껍질이 없어요' : isDone ? '다시 깎기' : '한 번에 다 깎기'}
            </button>
            <button type="button" onClick={openStatement} className="peel-press peel-cta-secondary">
              결제 문자 넣기
            </button>
          </div>

          {isDone && topSwap && (
            <button
              type="button"
              onClick={handleSwap}
              className="peel-press mt-2 flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-2xl bg-[#F1E2C3] px-5 py-2.5 text-left text-[15px]"
            >
              <span className="break-keep">
                {topSwap.fromBrandName} 대신 {topSwap.toBrandName}
              </span>
              <strong className="shrink-0 font-semibold tabular-nums">
                {won(topSwap.extraSavingsKrw)}원 더 깎기
              </strong>
            </button>
          )}

          {amountNotes.length > 0 && (
            <ul className="mt-3 space-y-1 text-base font-medium break-keep">
              {amountNotes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}

          <p className="mt-3 text-base text-[#80603F] break-keep">
            {!isDone && (
              <>
                다 깎으면 월 <span className="tabular-nums">{won(peel.goalKrw)}원</span>.{' '}
              </>
            )}
            {!hasSubscriptions
              ? '감자밭에서 쓰는 구독을 뽑으면 여기서 깎을 수 있어요.'
              : savingsText
                ? `${savingsText} 아껴요.`
                : keptCount > 0
                  ? '지금 내는 금액이 더 싼 구독은 그대로 뒀어요.'
                  : '광고 없는 공식 요금 기준이에요.'}
          </p>
          <p className="mt-0.5 text-base text-[#80603F]">
            측정 주: {weekStart} (GenRank v{methodologyVersion}){' '}
            <a
              href={genrankCategoryUrl('software-ai-assistants')}
              target="_blank"
              rel="noreferrer"
              className="whitespace-nowrap underline underline-offset-2"
            >
              출처 GenRank.com
            </a>
          </p>
        </div>
      </div>

      {savingsView.hasSwapBaseline && (
        <div
          role="status"
          className="mt-4 flex flex-col gap-2 rounded-2xl bg-[#F1E2C3] px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="leading-relaxed break-keep">
            <strong>구독을 바꿨어요 ({swapSummaryText}).</strong> 지금 조합의 정가는{' '}
            {won(savingsView.currentDirectKrw)}원이고, 처음 금액 {won(savingsView.anchorOriginalKrw)}
            원보다 월 {won(savingsView.totalSavingsVsAnchorKrw)}원 덜 내요.
          </p>
          {canUndoSwap && onUndoSwap && (
            <button
              type="button"
              onClick={handleUndoSwap}
              className="tap-target shrink-0 cursor-pointer font-semibold underline underline-offset-4"
            >
              되돌리기
            </button>
          )}
        </div>
      )}

      <details
        open={statementOpen}
        onToggle={(event) => setStatementOpen(event.currentTarget.open)}
        className="group mt-6 border-y-[1.5px] border-[#E6D6B8]"
      >
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 font-semibold">
          월말 카드 명세서로 계산하기
          <span aria-hidden="true" className="transition-transform group-open:rotate-45 text-2xl font-light">
            +
          </span>
        </summary>
        <form onSubmit={handleSubmit} className="space-y-3 pb-5">
          <label htmlFor="statement-paste-input" className="block text-sm text-[#6B4B2E]">
            카드 결제 문자나 구독 목록을 붙여넣으세요. 비워두면 지금 고른 구독으로 계산해요.
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
            <textarea
              ref={statementRef}
              id="statement-paste-input"
              rows={2}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="예: Apple.com/bill ChatGPT 33,000원 / 넷플릭스 13,500원 / Spotify 11,900원"
              className="min-w-0 flex-1 resize-none rounded-xl border border-[#CDB48F] bg-[#FFFDF7] px-4 py-3 text-base placeholder:text-[#80603F]"
            />
            <button
              type="submit"
              className="peel-press min-h-[52px] shrink-0 cursor-pointer rounded-full bg-[#3A2415] px-7 font-semibold text-[#FCF5E3]"
            >
              내 구독료 계산하기
            </button>
          </div>

          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto text-sm">
            <span className="shrink-0 text-[#80603F]">샘플</span>
            {SAMPLE_STATEMENTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleSample(sample.text)}
                className="tap-target shrink-0 cursor-pointer rounded-full bg-[#F1E2C3] px-3.5 font-medium whitespace-nowrap"
              >
                {sample.label}
              </button>
            ))}
          </div>

          {lastParseResult && !isEmptyParse && (
            <p role="status" className="text-base font-medium break-keep">
              구독 {lastParseResult.items.length}개를 읽었어요
              {lastParseResult.detectedIosBrandIds.length > 0
                ? `, 그중 앱스토어 결제 ${lastParseResult.detectedIosBrandIds.length}건`
                : ''}
              {lastParseResult.unrecognizedLines.length > 0
                ? `. ${lastParseResult.unrecognizedLines.length}줄은 구독이 아니거나 못 읽었어요 (${lastParseResult.unrecognizedLines[0]})`
                : ''}
            </p>
          )}

          {isEmptyParse && lastParseResult && (
            <div
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FBE6DC] px-4 py-3 text-sm text-[#A9311D]"
            >
              <p className="font-medium break-keep">
                넣은 내용에서 구독을 찾지 못했어요. 구독 이름이 들어간 줄을 넣어 주세요.
                {lastParseResult.unrecognizedLines[0] && ` (읽은 줄: ${lastParseResult.unrecognizedLines[0]})`}
              </p>
              <button
                type="button"
                onClick={() => handleSample(SAMPLE_STATEMENTS[0].text)}
                className="tap-target shrink-0 cursor-pointer font-semibold underline underline-offset-4"
              >
                샘플 명세서로 해보기
              </button>
            </div>
          )}

          {diagnosis.confirmedAppStoreTaxKrw === 0 && diagnosis.potentialAppStoreTaxKrw > 0 && (
            <p className="text-base text-[#6B4B2E] break-keep">
              앱스토어로 결제 중이라면 웹 결제로 바꿔 최대 {won(diagnosis.potentialAppStoreTaxKrw)}원을
              더 깎을 수 있어요.
            </p>
          )}
        </form>
      </details>
    </section>
  );
}
