import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { genrankCategoryUrl } from '../engine/aiTax';
import type { RedPenDiagnosis } from '../engine/redPenDiagnosis';
import {
  SAMPLE_STATEMENTS,
  type ParsedStatementResult,
} from '../engine/statementParser';
import type { OptimizeResult, SwapSuggestion } from '../engine/types';

export interface PotatoPeelBoardProps {
  weekStart: string;
  methodologyVersion: string;
  diagnosis: RedPenDiagnosis;
  result: OptimizeResult;
  swaps: SwapSuggestion[];
  onApplyStatementText: (text: string) => ParsedStatementResult;
  lastParseResult: ParsedStatementResult | null;
  onApplySwap: (swap: SwapSuggestion) => void;
  onUndoSwap: (() => void) | null;
  canUndoSwap: boolean;
  detectedIosBrandIds: string[];
  onToggleIosBrand: (brandId: string) => void;
  activeModelLabel?: string | null;
  onResetToConsensus: () => void;
}

interface PeelState {
  bundle: boolean;
  aiSwap: boolean;
  ios: boolean;
}

const DEFAULT_PEEL: PeelState = { bundle: false, aiSwap: false, ios: false };

export function PotatoPeelBoard({
  weekStart,
  methodologyVersion,
  diagnosis,
  result,
  swaps,
  onApplyStatementText,
  lastParseResult,
  onApplySwap,
  onUndoSwap,
  canUndoSwap,
  detectedIosBrandIds,
  onToggleIosBrand,
  activeModelLabel,
  onResetToConsensus,
}: PotatoPeelBoardProps) {
  const [rawText, setRawText] = useState('');
  const [peeled, setPeeled] = useState<PeelState>(DEFAULT_PEEL);
  const [curlBurst, setCurlBurst] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const ignoreNextResetRef = useRef(false);
  const lastSignatureRef = useRef(
    `${result.selectedBrandIds.join(',')}|${diagnosis.originalPaidTotalKrw}`,
  );

  // Reset peel layers when user picks a different subscription set (unless triggered by peeling AI swap)
  useEffect(() => {
    const nextSig = `${result.selectedBrandIds.join(',')}|${diagnosis.originalPaidTotalKrw}`;
    if (nextSig === lastSignatureRef.current) return;
    lastSignatureRef.current = nextSig;
    if (ignoreNextResetRef.current) {
      ignoreNextResetRef.current = false;
      return;
    }
    setPeeled(DEFAULT_PEEL);
  }, [result.selectedBrandIds, diagnosis.originalPaidTotalKrw]);

  const hasBundleLayer = diagnosis.bundleMissTaxKrw > 0;
  const hasAiSwapLayer = diagnosis.aiPopularityTaxKrw > 0 && swaps.length > 0;
  const hasIosLayer =
    diagnosis.confirmedAppStoreTaxKrw > 0 || diagnosis.potentialAppStoreTaxKrw > 0;

  const bundleCut = hasBundleLayer ? diagnosis.bundleMissTaxKrw : 0;
  const aiSwapCut = hasAiSwapLayer ? diagnosis.aiPopularityTaxKrw : 0;
  const iosCut =
    diagnosis.confirmedAppStoreTaxKrw > 0
      ? diagnosis.confirmedAppStoreTaxKrw
      : diagnosis.potentialAppStoreTaxKrw;

  const totalLayers =
    (hasBundleLayer ? 1 : 0) + (hasAiSwapLayer ? 1 : 0) + (hasIosLayer ? 1 : 0);
  const peeledCount =
    (hasBundleLayer && peeled.bundle ? 1 : 0) +
    (hasAiSwapLayer && peeled.aiSwap ? 1 : 0) +
    (hasIosLayer && peeled.ios ? 1 : 0);

  const remainingLayers = Math.max(0, totalLayers - peeledCount);
  const progressRatio = totalLayers > 0 ? peeledCount / totalLayers : 1;
  const isFullyPeeled = remainingLayers === 0;

  const activePeeledCutKrw =
    (peeled.bundle ? bundleCut : 0) +
    (peeled.ios ? diagnosis.confirmedAppStoreTaxKrw : 0);

  const displayPotatoScale = Math.max(0.76, 1 - progressRatio * 0.22);

  const triggerCurl = () => setCurlBurst((prev) => prev + 1);

  const peelBundle = () => {
    if (!hasBundleLayer || peeled.bundle) return;
    setPeeled((prev) => ({ ...prev, bundle: true }));
    triggerCurl();
  };

  const peelAiSwap = () => {
    if (!hasAiSwapLayer || peeled.aiSwap) return;
    ignoreNextResetRef.current = true;
    setPeeled((prev) => ({ ...prev, aiSwap: true }));
    triggerCurl();
    if (swaps[0]) {
      onApplySwap(swaps[0]);
    }
  };

  const peelIos = () => {
    if (!hasIosLayer || peeled.ios) return;
    setPeeled((prev) => ({ ...prev, ios: true }));
    triggerCurl();
    if (detectedIosBrandIds.length > 0) {
      detectedIosBrandIds.forEach((id) => onToggleIosBrand(id));
    }
  };

  const peelNextLayer = () => {
    if (hasBundleLayer && !peeled.bundle) {
      peelBundle();
      return;
    }
    if (hasAiSwapLayer && !peeled.aiSwap) {
      peelAiSwap();
      return;
    }
    if (hasIosLayer && !peeled.ios) {
      peelIos();
      return;
    }
  };

  const peelAll = () => {
    if (hasAiSwapLayer && !peeled.aiSwap && swaps[0]) {
      ignoreNextResetRef.current = true;
      onApplySwap(swaps[0]);
    }
    if (hasIosLayer && !peeled.ios && detectedIosBrandIds.length > 0) {
      detectedIosBrandIds.forEach((id) => onToggleIosBrand(id));
    }
    setPeeled({
      bundle: hasBundleLayer,
      aiSwap: hasAiSwapLayer,
      ios: hasIosLayer,
    });
    triggerCurl();
  };

  const resetPeel = () => {
    setPeeled(DEFAULT_PEEL);
    if (canUndoSwap && onUndoSwap) {
      onUndoSwap();
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (isDragging) return;
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      t: performance.now(),
    };
    setIsDragging(true);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    setIsDragging(false);
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const dist = Math.hypot(dx, dy);
    const dt = Math.max(8, performance.now() - start.t);
    const velocity = dist / dt;
    // Allow either a decisive drag stroke (>=42px / >0.11px/ms) or a clean tap
    if (dist >= 42 || velocity > 0.11 || dist < 10) {
      peelNextLayer();
    }
  };

  const handlePointerCancel = () => {
    dragStartRef.current = null;
    setIsDragging(false);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!rawText.trim()) return;
    onApplyStatementText(rawText);
  };

  const handleSample = (text: string) => {
    setRawText(text);
    onApplyStatementText(text);
  };

  const isEmptyParse = Boolean(lastParseResult && lastParseResult.items.length === 0);

  return (
    <section
      id="potato-board"
      aria-labelledby="potato-hero-heading"
      className="cutting-board-surface scroll-mt-20 rounded-2xl p-4 text-[#1F1A16] sm:p-6"
    >
      {/* Top Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="font-bold text-[#7A4B2A] break-keep">
          월말 카드 명세서 확인 후 결제 바꾸기 전 3분 · 매주 월요일 GenRank 시세 갱신
        </p>
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap tabular-nums">
          <span className="font-semibold text-[#5E5348]">
            측정 주: {weekStart} (GenRank v{methodologyVersion})
          </span>
          <a
            href={genrankCategoryUrl('software-ai-assistants')}
            target="_blank"
            rel="noreferrer"
            className="font-bold text-[#235D3A] underline underline-offset-2 hover:text-[#184129]"
          >
            GenRank.com ↗
          </a>
        </div>
      </div>

      {/* Crisp 2-line Hero Title */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <h1
          id="potato-hero-heading"
          className="potato-hero-title font-serif-kr text-[24px] font-bold leading-[1.24] tracking-tight text-[#1F1A16] break-keep sm:text-[31px] lg:text-[34px]"
        >
          구독 명세서나 AI 추천 조합을 도마에 올려 껍질을 깎고 알감자 요금만 남깁니다
        </h1>
        {activeModelLabel && (
          <button
            type="button"
            onClick={onResetToConsensus}
            className="peel-press inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[#7A4B2A] bg-[#F3E5D5] px-3 py-1 text-xs font-bold text-[#4A2C17]"
          >
            <span>도마 위: {activeModelLabel}</span>
            <span aria-hidden="true">×</span>
          </button>
        )}
      </div>

      {/* Interactive Cutting Board Stage */}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,330px)_minmax(0,1fr)] lg:items-stretch">
        {/* Left: Interactive SVG Potato Canvas */}
        <div className="flex flex-col items-center justify-between rounded-xl border border-[#CBB99B] bg-[#FFFDF7] p-3.5 sm:p-4">
          <div className="flex w-full items-center justify-between gap-2 text-[11px] font-bold">
            <span className="inline-flex items-center gap-1 text-[#7A4B2A]">
              <svg
                className="h-3.5 w-3.5 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 19L19 5" />
                <path d="M14 4l6 6-3 3-6-6Z" />
              </svg>
              도마를 문지르거나 탭해 깎기
            </span>
            <span className="rounded bg-[#F3E5D5] px-2 py-0.5 text-[#4A2C17] tabular-nums">
              {peeledCount}/{totalLayers} 겹
            </span>
          </div>

          <div
            role="group"
            aria-label="구독 감자 깎기 도마"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            className={`relative mt-1 flex h-[170px] w-full select-none items-center justify-center rounded-lg border border-dashed border-[#D8CCB6] bg-[#F6F1E3]/70 sm:h-[205px] ${
              remainingLayers > 0 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
            }`}
            style={{ touchAction: 'none' }}
          >
            <svg
              viewBox="0 0 260 180"
              className="h-full w-full max-w-[260px]"
              aria-hidden="true"
            >
              {/* Cutting board shadow */}
              <ellipse cx="130" cy="148" rx="68" ry="12" fill="#D8CCB6" opacity="0.65" />

              {/* Potato group scales smoothly with compositor transform only */}
              <g
                style={{
                  transform: `scale(${displayPotatoScale})`,
                  transformOrigin: '130px 98px',
                  transition: 'transform 260ms var(--ease-out)',
                }}
              >
                {/* Layer 3: App-Store Rust Skin */}
                {hasIosLayer && !peeled.ios && (
                  <path
                    d="M52 104c-8-38 22-72 74-74 52-2 88 26 84 68-4 40-39 61-82 59-41-2-69-18-76-53Z"
                    fill="#B83B22"
                    stroke="#6B2010"
                    strokeWidth="2.5"
                    opacity="0.92"
                  />
                )}

                {/* Layer 2: AI Popularity Russet Skin */}
                {hasAiSwapLayer && !peeled.aiSwap && (
                  <path
                    d="M60 103c-6-33 21-63 67-65 46-2 78 22 74 60-3 35-34 54-73 52-36-2-62-15-68-47Z"
                    fill="#9A633A"
                    stroke="#5C361B"
                    strokeWidth="2"
                  />
                )}

                {/* Layer 1: Bundle Miss Outer Skin */}
                {hasBundleLayer && !peeled.bundle && (
                  <path
                    d="M68 102c-5-29 18-55 59-57 41-2 68 20 65 53-3 31-30 47-65 45-32-1-54-13-59-41Z"
                    fill="#7A4B2A"
                    stroke="#4A2C17"
                    strokeWidth="2"
                  />
                )}

                {/* Golden Peeled Baby Potato Core */}
                <path
                  d="M78 100c-4-24 16-44 50-45 34-1 57 16 54 43-3 25-24 38-53 36-26-1-47-10-51-34Z"
                  fill="#F4D37E"
                  stroke="#9C7A2B"
                  strokeWidth="2"
                />
                {/* Subtle highlight */}
                <path
                  d="M96 78c12-10 34-12 52-5"
                  fill="none"
                  stroke="#FFF7DC"
                  strokeWidth="4"
                  strokeLinecap="round"
                  opacity="0.7"
                />

                {/* Potato eyes / dimples while unpeeled */}
                {!isFullyPeeled ? (
                  <g fill="#4A2C17" opacity="0.55">
                    <circle cx="105" cy="96" r="3.2" />
                    <circle cx="152" cy="86" r="2.8" />
                    <circle cx="140" cy="118" r="2.5" />
                    <circle cx="118" cy="112" r="2" />
                  </g>
                ) : (
                  /* Clean green sprout badge once fully peeled */
                  <g transform="translate(128, 54)">
                    <path
                      d="M0 4c0-13 9-22 22-23-1 13-10 22-22 23Z"
                      fill="#235D3A"
                    />
                    <path
                      d="M-1 4c-3-10-10-16-20-16 1 9 8 15 20 16Z"
                      fill="#2F7A4D"
                    />
                  </g>
                )}
              </g>

              {/* Falling peel curl animation (keyed to burst count) */}
              {curlBurst > 0 && (
                <g key={curlBurst} className="peel-curl-fly">
                  <path
                    d="M158 76c14-6 26 2 30 14 4 12-5 24-16 26 4-8 3-17-2-23-4-5-9-9-12-17Z"
                    fill="#7A4B2A"
                    stroke="#4A2C17"
                    strokeWidth="1.5"
                  />
                </g>
              )}
            </svg>

            {isFullyPeeled && (
              <span className="absolute bottom-2.5 rounded-full border border-[#235D3A] bg-[#E3F1E8] px-2.5 py-0.5 text-[11px] font-extrabold text-[#235D3A]">
                알감자 완성
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={peelNextLayer}
            disabled={remainingLayers === 0}
            className="tap-target peel-press mt-2.5 w-full cursor-pointer rounded-xl bg-[#7A4B2A] px-4 py-2 text-xs font-extrabold text-[#FFFDF7] hover:bg-[#4A2C17] disabled:cursor-default disabled:bg-[#235D3A]"
          >
            {remainingLayers > 0
              ? `껍질 한 겹 깎기 (${remainingLayers}겹 남음)`
              : '모든 껍질을 깎았습니다'}
          </button>
        </div>

        {/* Right: Scale Readout & 3 Peel Layers */}
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#CBB99B] bg-[#FFFDF7] p-3.5 sm:p-5">
          {/* Scale Headline (BOTH originalPaidTotalKrw & optimalTotalKrw ALWAYS rendered for SSR clarity) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D8CCB6] pb-3">
            <div className="tabular-nums">
              <p className="text-[11px] font-bold text-[#5E5348]">
                통감자 청구 → 알감자 공식 최적
              </p>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <span className="redpen-strike text-sm font-bold text-[#5E5348]">
                  {diagnosis.originalPaidTotalKrw.toLocaleString('ko-KR')}원
                </span>
                <span aria-hidden="true" className="text-xs font-bold text-[#5E5348]">
                  →
                </span>
                <span className="font-display text-2xl font-extrabold text-[#235D3A] sm:text-[28px]">
                  월 {diagnosis.optimalTotalKrw.toLocaleString('ko-KR')}원
                </span>
              </div>
              <p className="mt-0.5 text-xs font-semibold text-[#7A4B2A]">
                {diagnosis.totalHeadlineCutKrw > 0
                  ? `깎을 수 있는 껍질 무게: 월 -${diagnosis.totalHeadlineCutKrw.toLocaleString('ko-KR')}원 (연 -${(diagnosis.totalHeadlineCutKrw * 12).toLocaleString('ko-KR')}원)`
                  : '현재 조합은 공식 최저 알감자 구간입니다'}
                {activePeeledCutKrw > 0
                  ? ` · 방금 깎음 -${activePeeledCutKrw.toLocaleString('ko-KR')}원`
                  : ''}
              </p>
            </div>
            <span className="redpen-stamp shrink-0 whitespace-nowrap rounded px-2.5 py-1 text-[11px] font-extrabold">
              {diagnosis.persona.title}
            </span>
          </div>

          {/* 3 Peel Layer Controls (Keyboard & single-pointer accessible) */}
          <ul className="space-y-2 text-xs">
            <li className="flex items-center justify-between gap-2 rounded-lg border border-[#D8CCB6] bg-[#F6F1E3]/65 px-3 py-2">
              <div className="min-w-0 flex-1">
                <strong className="text-[#1F1A16]">1. 결합 누락 껍질</strong>
                <span className="ml-1.5 font-bold text-[#B83B22] tabular-nums">
                  {hasBundleLayer
                    ? `-${bundleCut.toLocaleString('ko-KR')}원/월`
                    : '0원'}
                </span>
              </div>
              <button
                type="button"
                onClick={peelBundle}
                disabled={!hasBundleLayer || peeled.bundle}
                className="peel-press min-h-[34px] shrink-0 cursor-pointer rounded-lg border border-[#7A4B2A] bg-[#FFFDF7] px-3 text-xs font-bold text-[#4A2C17] hover:bg-[#F3E5D5] disabled:cursor-default disabled:border-[#A5D1BE] disabled:bg-[#E3F1E8] disabled:text-[#235D3A]"
              >
                {!hasBundleLayer ? '없음' : peeled.bundle ? '깎임 완료' : '깎기'}
              </button>
            </li>

            <li className="flex items-center justify-between gap-2 rounded-lg border border-[#D8CCB6] bg-[#F6F1E3]/65 px-3 py-2">
              <div className="min-w-0 flex-1">
                <strong className="text-[#1F1A16]">2. AI 1위 인기 껍질</strong>
                <span className="ml-1.5 font-bold text-[#B83B22] tabular-nums">
                  {hasAiSwapLayer
                    ? `-${aiSwapCut.toLocaleString('ko-KR')}원/월`
                    : '0원'}
                </span>
                {hasAiSwapLayer && swaps[0] && (
                  <span className="ml-1.5 hidden text-[11px] text-[#5E5348] sm:inline">
                    ({swaps[0].fromBrandName} → {swaps[0].toBrandName})
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={peelAiSwap}
                disabled={!hasAiSwapLayer || peeled.aiSwap}
                className="peel-press min-h-[34px] shrink-0 cursor-pointer rounded-lg border border-[#7A4B2A] bg-[#FFFDF7] px-3 text-xs font-bold text-[#4A2C17] hover:bg-[#F3E5D5] disabled:cursor-default disabled:border-[#A5D1BE] disabled:bg-[#E3F1E8] disabled:text-[#235D3A]"
              >
                {!hasAiSwapLayer ? '없음' : peeled.aiSwap ? '교체 완료' : '대안 깎기'}
              </button>
            </li>

            <li className="flex items-center justify-between gap-2 rounded-lg border border-[#D8CCB6] bg-[#F6F1E3]/65 px-3 py-2">
              <div className="min-w-0 flex-1">
                <strong className="text-[#1F1A16]">3. 인앱 통행세 껍질</strong>
                <span className="ml-1.5 font-bold text-[#B83B22] tabular-nums">
                  {diagnosis.confirmedAppStoreTaxKrw > 0
                    ? `-${diagnosis.confirmedAppStoreTaxKrw.toLocaleString('ko-KR')}원 확정`
                    : diagnosis.potentialAppStoreTaxKrw > 0
                      ? `iOS 결제 시 최대 -${iosCut.toLocaleString('ko-KR')}원`
                      : '0원'}
                </span>
              </div>
              <button
                type="button"
                onClick={peelIos}
                disabled={!hasIosLayer || peeled.ios}
                className="peel-press min-h-[34px] shrink-0 cursor-pointer rounded-lg border border-[#B83B22] bg-[#FFFDF7] px-3 text-xs font-bold text-[#8C2818] hover:bg-[#FCECE8] disabled:cursor-default disabled:border-[#A5D1BE] disabled:bg-[#E3F1E8] disabled:text-[#235D3A]"
              >
                {!hasIosLayer
                  ? '없음'
                  : peeled.ios
                    ? '웹 전환 확인'
                    : diagnosis.confirmedAppStoreTaxKrw > 0
                      ? '껍질 제거'
                      : '확인하기'}
              </button>
            </li>
          </ul>

          {/* Bulk Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={peelAll}
              disabled={remainingLayers === 0}
              className="tap-target peel-press flex-1 cursor-pointer rounded-xl bg-[#235D3A] px-4 py-2 text-xs font-extrabold text-[#FFFDF7] hover:bg-[#19452B] disabled:cursor-default disabled:opacity-55 sm:flex-none"
            >
              한 번에 다 깎기
            </button>
            <button
              type="button"
              onClick={resetPeel}
              className="tap-target peel-press cursor-pointer rounded-xl border border-[#D8CCB6] bg-[#F6F1E3] px-3.5 py-2 text-xs font-bold text-[#5E5348] hover:border-[#1F1A16] hover:text-[#1F1A16]"
            >
              통감자로 되돌리기
            </button>
          </div>
        </div>
      </div>

      {/* Instant Card Statement Paste Form */}
      <form onSubmit={handleSubmit} className="mt-4 space-y-2 border-t border-[#CBB99B] pt-4">
        <label
          htmlFor="statement-paste-input"
          className="block text-xs font-extrabold text-[#4A2C17]"
        >
          카드 결제 문자·명세서 붙여넣기
        </label>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
          <textarea
            id="statement-paste-input"
            rows={2}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="예: Apple.com/bill ChatGPT 33,000원 / 넷플릭스 13,500원 / Spotify 11,900원"
            className="min-w-0 flex-1 resize-none rounded-xl border border-[#CBB99B] bg-[#FFFDF7] px-3.5 py-2.5 text-base text-[#1F1A16] placeholder:text-[#786D61] focus:border-[#7A4B2A] sm:text-sm"
          />
          <button
            type="submit"
            className="tap-target peel-press shrink-0 cursor-pointer rounded-xl bg-[#7A4B2A] px-5 py-2.5 text-sm font-extrabold text-[#FFFDF7] hover:bg-[#4A2C17]"
          >
            도마에 올려 깎기
          </button>
        </div>

        <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar sm:gap-2">
          <span className="shrink-0 whitespace-nowrap text-[11.5px] font-bold text-[#5E5348]">
            샘플
          </span>
          {SAMPLE_STATEMENTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleSample(sample.text)}
              className="tap-target peel-press shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-[#D8CCB6] bg-[#FFFDF7] px-3 py-1.5 text-xs font-bold text-[#1F1A16] hover:border-[#7A4B2A]"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {lastParseResult && !isEmptyParse && (
          <p
            role="status"
            className="text-xs font-semibold text-[#235D3A] break-keep"
          >
            인식 완료: {lastParseResult.items.length}개 구독
            {lastParseResult.detectedIosBrandIds.length > 0
              ? ` · iOS 인앱 결제 ${lastParseResult.detectedIosBrandIds.length}건 자동 감지`
              : ''}
            {lastParseResult.unrecognizedLines.length > 0
              ? ` · 미인식 ${lastParseResult.unrecognizedLines.length}줄 (${lastParseResult.unrecognizedLines[0]})`
              : ''}
          </p>
        )}

        {isEmptyParse && lastParseResult && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5B887] bg-[#FDF2DC] px-3.5 py-2.5 text-xs text-[#7A4100]"
          >
            <p className="font-semibold break-keep">
              입력한 내용에서 구독 브랜드를 찾지 못했습니다. (미인식:{' '}
              {lastParseResult.unrecognizedLines[0] ?? '텍스트 없음'})
            </p>
            <button
              type="button"
              onClick={() => handleSample(SAMPLE_STATEMENTS[0].text)}
              className="peel-press shrink-0 cursor-pointer rounded-lg border border-[#8A4B00] bg-[#FFFDF7] px-3 py-1.5 font-bold text-[#7A4100] hover:bg-[#F3E5D5]"
            >
              샘플 명세서 바로 올리기
            </button>
          </div>
        )}
      </form>
    </section>
  );
}
