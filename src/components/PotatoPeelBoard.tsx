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

  const stageRef = useRef<HTMLDivElement | null>(null);
  const peelerRef = useRef<SVGGElement | null>(null);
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

  const displayPotatoScale = Math.max(0.84, 1 - progressRatio * 0.14);

  const origSafe = Math.max(1, diagnosis.originalPaidTotalKrw);
  const optimalSharePct = Math.max(
    18,
    Math.min(100, Math.round((diagnosis.optimalTotalKrw / origSafe) * 100)),
  );
  const peelSharePct = Math.max(0, 100 - optimalSharePct);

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

  // Drive Y-peeler position directly on the element (no CSS variable on parent)
  const handleStagePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' || isDragging) {
      const box = stageRef.current?.getBoundingClientRect();
      const peelerEl = peelerRef.current;
      if (!box || !peelerEl) return;
      const nx = (event.clientX - box.left) / Math.max(1, box.width) - 0.5;
      const ny = (event.clientY - box.top) / Math.max(1, box.height) - 0.5;
      const tx = Math.max(-44, Math.min(28, nx * 64));
      const ty = Math.max(-24, Math.min(28, ny * 46));
      peelerEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${(nx * 16).toFixed(1)}deg)`;
    }
  };

  const handleStagePointerLeave = () => {
    if (peelerRef.current && !isDragging) {
      peelerRef.current.style.transform = 'translate3d(0px, 0px, 0px) rotate(0deg)';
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
    if (peelerRef.current) {
      peelerRef.current.style.transform = 'translate3d(0px, 0px, 0px) rotate(0deg)';
    }
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const dist = Math.hypot(dx, dy);
    const dt = Math.max(8, performance.now() - start.t);
    const velocity = dist / dt;
    if (dist >= 42 || velocity > 0.11 || dist < 10) {
      peelNextLayer();
    }
  };

  const handlePointerCancel = () => {
    dragStartRef.current = null;
    setIsDragging(false);
    if (peelerRef.current) {
      peelerRef.current.style.transform = 'translate3d(0px, 0px, 0px) rotate(0deg)';
    }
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
      className="cutting-board-surface scroll-mt-20 rounded-[24px] p-3.5 text-[#1E150F] sm:p-6 lg:p-7"
    >
      {/* Decorative cutting-board handle cutout (desktop) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-4 right-5 hidden h-5 w-20 rounded-full border-2 border-[#7E522B] bg-[#F6F1E3] shadow-[inset_0_2px_5px_rgba(45,24,10,0.32)] lg:block"
      />

      {/* Top Meta Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs lg:pr-24">
        <span className="inline-flex items-center rounded-full bg-[#3A2212] px-3 py-1 text-[11px] font-bold text-[#FFF7E6]">
          월말 카드 명세서 · 결제 전 3분 감자 도마
        </span>
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#FFFDF7]/90 px-2.5 py-0.5 text-[11px] font-bold text-[#4A2C17] tabular-nums sm:text-xs">
          <span>측정 주: {weekStart} (GenRank v{methodologyVersion})</span>
          <a
            href={genrankCategoryUrl('software-ai-assistants')}
            target="_blank"
            rel="noreferrer"
            className="text-[#1A5E36] underline underline-offset-2 hover:text-[#113F24]"
          >
            GenRank.com ↗
          </a>
        </div>
      </div>

      {/* Punchy Hero Headline */}
      <div className="mt-2.5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1
            id="potato-hero-heading"
            className="potato-hero-title font-serif-kr text-[25px] font-extrabold leading-[1.18] tracking-tight text-[#1E150F] break-keep sm:text-[36px] lg:text-[42px]"
          >
            구독료 껍질 깎고,{' '}
            <span className="potato-highlight">알감자 요금</span>만 남기세요
          </h1>
          <p className="mt-1 text-xs font-semibold text-[#3E2716] sm:text-sm break-keep">
            명세서나 AI 추천 구독을 도마에 올려 감자칼로 껍질을 깎아내면, 공식 최저 요금과 3개월 교체표가 바로 나옵니다.
          </p>
        </div>
        {activeModelLabel && (
          <button
            type="button"
            onClick={onResetToConsensus}
            className="peel-press inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-2 border-[#3A2212] bg-[#FFFDF7] px-3 py-1 text-xs font-extrabold text-[#3A2212]"
          >
            <span>도마 위: {activeModelLabel}</span>
            <span aria-hidden="true">×</span>
          </button>
        )}
      </div>

      {/* Main Cutting Board Stage */}
      <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:mt-5 sm:gap-5 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:items-stretch">
        {/* Left: Tactile Potato + Y-Peeler + Peel Pile */}
        <div className="butcher-ticket flex flex-col justify-between rounded-2xl p-3 sm:p-4">
          <div className="flex w-full items-center justify-between gap-2 text-[11px] font-extrabold">
            <span className="inline-flex items-center gap-1.5 text-[#5B351A]">
              <svg
                className="h-3.5 w-3.5 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 19L19 5" />
                <path d="M14 4l6 6-3 3-6-6Z" />
              </svg>
              감자칼로 문지르거나 탭해 깎기
            </span>
            <span className="rounded-full border border-[#C6A77D] bg-[#F3E5D5] px-2.5 py-0.5 text-[#4A2C17] tabular-nums">
              {peeledCount}/{totalLayers} 겹
            </span>
          </div>

          <div
            ref={stageRef}
            role="group"
            aria-label="구독 감자 깎기 도마"
            onPointerDown={handlePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onPointerLeave={handleStagePointerLeave}
            className={`relative mt-2 flex h-[196px] w-full select-none items-center justify-center overflow-hidden rounded-xl border-2 border-[#C59D6B] bg-[#E8C99A] shadow-[inset_0_2px_10px_rgba(74,44,23,0.18)] sm:h-[248px] ${
              remainingLayers > 0 ? 'cursor-grab active:cursor-grabbing' : 'cursor-default'
            }`}
            style={{
              touchAction: 'none',
              backgroundImage:
                'repeating-linear-gradient(0deg, rgba(110,60,27,0.06) 0px, rgba(110,60,27,0.06) 2px, transparent 2px, transparent 14px)',
            }}
          >
            <svg
              viewBox="0 0 320 210"
              className="h-full w-full max-w-[320px]"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="potatoFleshGrad" cx="42%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#FFF0A8" />
                  <stop offset="55%" stopColor="#F5C748" />
                  <stop offset="100%" stopColor="#D79E28" />
                </radialGradient>
                <linearGradient id="russetSkin1" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#8E542B" />
                  <stop offset="100%" stopColor="#5C3114" />
                </linearGradient>
                <linearGradient id="russetSkin2" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#A66A3C" />
                  <stop offset="100%" stopColor="#6E3C1B" />
                </linearGradient>
                <linearGradient id="rustSkin3" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#CF4E32" />
                  <stop offset="100%" stopColor="#942812" />
                </linearGradient>
              </defs>

              {/* Soft wood shadow under potato */}
              <ellipse cx="144" cy="166" rx="74" ry="15" fill="#7C5229" opacity="0.36" />

              {/* Organic Chunky Potato + 3 Distinct Diagonal Skin Strips */}
              <g
                style={{
                  transform: `scale(${displayPotatoScale})`,
                  transformOrigin: '144px 110px',
                  transition: 'transform 260ms var(--ease-out)',
                }}
              >
                {/* Golden Peeled Potato Core */}
                <path
                  d="M72 114c-8-38 20-72 68-74 44-2 78 20 82 60 4 38-26 62-76 62-44 0-66-14-74-48Z"
                  fill="url(#potatoFleshGrad)"
                  stroke="#9C6B14"
                  strokeWidth="2.5"
                />
                {/* Glossy peeled highlight */}
                <path
                  d="M96 76c14-14 40-18 64-10"
                  fill="none"
                  stroke="#FFFCE6"
                  strokeWidth="5"
                  strokeLinecap="round"
                  opacity="0.72"
                />

                {/* Strip 1: Left/Top thick russet skin (결합 누락 껍질) */}
                {hasBundleLayer && !peeled.bundle && (
                  <g>
                    <path
                      d="M72 114c-8-38 20-72 68-74 14-1 26 2 36 6-18 14-36 30-46 56-8 20-8 42-2 58-28-4-48-16-56-46Z"
                      fill="url(#russetSkin1)"
                      stroke="#3D1E0A"
                      strokeWidth="2.2"
                    />
                    <path
                      d="M126 102c8-24 26-40 46-54"
                      fill="none"
                      stroke="#F7E4C0"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      opacity="0.65"
                    />
                    <circle cx="96" cy="96" r="3.4" fill="#3D1E0A" opacity="0.55" />
                    <circle cx="110" cy="126" r="2.6" fill="#3D1E0A" opacity="0.45" />
                  </g>
                )}

                {/* Strip 2: Center diagonal skin band (AI 1위 인기 껍질) */}
                {hasAiSwapLayer && !peeled.aiSwap && (
                  <g>
                    <path
                      d="M124 44c26-2 52 8 68 28-14 26-34 52-58 76-18 4-28-4-34-18 12-30 22-58 24-86Z"
                      fill="url(#russetSkin2)"
                      stroke="#4A2610"
                      strokeWidth="2"
                    />
                    <circle cx="148" cy="86" r="3" fill="#3D1E0A" opacity="0.5" />
                    <circle cx="134" cy="118" r="2.4" fill="#3D1E0A" opacity="0.42" />
                  </g>
                )}

                {/* Strip 3: Lower-right rust skin patch (인앱 통행세 껍질) */}
                {hasIosLayer && !peeled.ios && (
                  <g>
                    <path
                      d="M188 64c22 10 34 26 34 50 0 32-24 48-68 48 6-26 16-62 34-98Z"
                      fill="url(#rustSkin3)"
                      stroke="#61190B"
                      strokeWidth="2.2"
                    />
                    <circle cx="196" cy="114" r="3.5" fill="#4A1106" opacity="0.55" />
                    <circle cx="182" cy="136" r="2.4" fill="#4A1106" opacity="0.45" />
                  </g>
                )}

                {/* Subtle remaining potato eyes if unpeeled */}
                {!isFullyPeeled ? (
                  <g fill="#6E3C1B" opacity="0.35">
                    <circle cx="152" cy="128" r="2" />
                    <circle cx="116" cy="84" r="1.8" />
                  </g>
                ) : (
                  /* Fresh green sprout pops on top of gleaming peeled potato */
                  <g transform="translate(142, 42)" className="peel-pile-pop">
                    <path d="M0 4c0-15 11-26 26-27-1 15-12 26-26 27Z" fill="#1A5E36" />
                    <path d="M-2 4c-3-12-12-19-23-19 1 11 9 18 23 19Z" fill="#2E8550" />
                    <path d="M0 4l2-12" stroke="#113D23" strokeWidth="1.6" strokeLinecap="round" />
                  </g>
                )}
              </g>

              {/* Accumulating Peel-Curls Pile (bottom-right of board) */}
              <g transform="translate(232, 146)">
                {peeledCount >= 1 && (
                  <path
                    className="peel-pile-pop"
                    d="M4 22c6-12 22-14 34-6 8 5 14 14 6 18-8 3-18-6-26-4-6 1-18 2-14-8Z"
                    fill="#6E3C1B"
                    stroke="#3D1E0A"
                    strokeWidth="1.6"
                  />
                )}
                {peeledCount >= 2 && (
                  <path
                    className="peel-pile-pop"
                    d="M18 14c10-14 28-10 36 0 5 6 4 16-4 15-9-1-15-9-22-7-6 2-15 0-10-8Z"
                    fill="#9A633A"
                    stroke="#4A2610"
                    strokeWidth="1.5"
                  />
                )}
                {peeledCount >= 3 && (
                  <path
                    className="peel-pile-pop"
                    d="M28 6c8-12 22-10 28-2 5 6 2 14-5 13-7-1-11-7-16-5-5 2-11 0-7-6Z"
                    fill="#B8381E"
                    stroke="#61190B"
                    strokeWidth="1.5"
                  />
                )}
              </g>

              {/* Flying Peel Curl Ribbon */}
              {curlBurst > 0 && (
                <g key={curlBurst} className="peel-curl-fly">
                  <path
                    d="M174 78c16-8 30 2 34 16 4 14-6 26-18 28 5-9 4-18-2-25-5-6-10-10-14-19Z"
                    fill="#7A4B2A"
                    stroke="#3D1E0A"
                    strokeWidth="1.8"
                  />
                </g>
              )}

              {/* Real Metallic Y-Peeler (감자칼) */}
              <g
                ref={peelerRef}
                style={{
                  transform: 'translate3d(0px, 0px, 0px) rotate(0deg)',
                  transformOrigin: '220px 66px',
                  transition: 'transform 160ms var(--ease-out)',
                }}
              >
                <g key={curlBurst} className={curlBurst > 0 ? 'peeler-sweep' : ''}>
                  <g transform="translate(184, 34) rotate(32)">
                    {/* Steel Y-fork */}
                    <path
                      d="M8 10L2 0h28l-6 10"
                      fill="none"
                      stroke="#5C636A"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {/* Razor blade */}
                    <rect x="4" y="-3" width="24" height="5" rx="2" fill="#E5E9EC" stroke="#4D545B" strokeWidth="1.2" />
                    <line x1="8" y1="-0.5" x2="24" y2="-0.5" stroke="#4D545B" strokeWidth="1.1" />
                    {/* Ergonomic forest-green handle */}
                    <rect x="10" y="10" width="12" height="36" rx="6" fill="#1A5E36" stroke="#103921" strokeWidth="1.8" />
                    <circle cx="16" cy="40" r="2.2" fill="#F6F1E3" />
                  </g>
                </g>
              </g>
            </svg>

            {peeledCount > 0 && !isFullyPeeled && (
              <span className="absolute right-2.5 bottom-2 rounded-full border border-[#8A5B30] bg-[#FFFDF7] px-2 py-0.5 text-[10.5px] font-extrabold text-[#4A2C17] tabular-nums">
                깎은 껍질 {peeledCount}장
              </span>
            )}

            {isFullyPeeled && (
              <span className="peel-pile-pop absolute bottom-2.5 rounded-full border-2 border-[#1A5E36] bg-[#E3F1E8] px-3 py-0.5 text-xs font-extrabold text-[#1A5E36]">
                매끈한 알감자 완성
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={peelNextLayer}
            disabled={remainingLayers === 0}
            className="tap-target peel-press mt-2.5 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#4A2C17] px-4 py-2.5 text-sm font-extrabold text-[#FFFDF7] shadow-[0_3px_0_#2C190C] hover:bg-[#3A2212] disabled:cursor-default disabled:bg-[#1A5E36] disabled:shadow-none"
          >
            <svg
              className="h-4 w-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 19L19 5" />
              <path d="M14 4l6 6-3 3-6-6Z" />
            </svg>
            {remainingLayers > 0
              ? `감자칼로 껍질 한 겹 깎기 (${remainingLayers}겹 남음)`
              : '모든 껍질을 깎았습니다'}
          </button>
        </div>

        {/* Right: Giant Farm-Market Price Ticket & 3 Peel Layers */}
        <div className="butcher-ticket flex flex-col justify-between gap-3 rounded-2xl p-4 sm:p-5">
          {/* Giant Price Transformation Ticket */}
          <div className="space-y-2.5 border-b-2 border-dashed border-[#D8CCB6] pb-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#5B351A]">
                통감자 정가 → 알감자 공식 최적가
              </span>
              <span className="redpen-stamp shrink-0 whitespace-nowrap rounded px-2.5 py-1 text-[11px] font-extrabold">
                {diagnosis.persona.title}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 tabular-nums">
              <span className="redpen-strike text-base font-bold text-[#5E5348] sm:text-lg">
                {diagnosis.originalPaidTotalKrw.toLocaleString('ko-KR')}원
              </span>
              <span aria-hidden="true" className="text-sm font-extrabold text-[#7A4B2A]">
                →
              </span>
              <span className="font-display text-[30px] font-black leading-none tracking-tight text-[#1A5E36] sm:text-[38px]">
                월 {diagnosis.optimalTotalKrw.toLocaleString('ko-KR')}원
              </span>
              {diagnosis.totalHeadlineCutKrw > 0 && (
                <span className="rounded-lg bg-[#B8381E] px-2.5 py-1 text-xs font-extrabold text-[#FFFDF7] sm:text-sm">
                  월 -{diagnosis.totalHeadlineCutKrw.toLocaleString('ko-KR')}원 깎임
                </span>
              )}
            </div>

            {/* Visual Peel Ratio Bar */}
            <div className="space-y-1">
              <div
                className="flex h-3 w-full overflow-hidden rounded-full border border-[#CBB99B] bg-[#F3E5D5]"
                aria-hidden="true"
              >
                <div
                  className="h-full bg-[#1A5E36] transition-[width] duration-300"
                  style={{ width: `${optimalSharePct}%` }}
                />
                <div
                  className="h-full bg-[#8A4E24] transition-[width] duration-300"
                  style={{ width: `${peelSharePct}%` }}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold tabular-nums">
                <span className="text-[#1A5E36]">알감자 실요금 {optimalSharePct}%</span>
                <span className="text-[#6E3C1B]">
                  {diagnosis.totalHeadlineCutKrw > 0
                    ? `깎을 껍질 ${peelSharePct}% (연 -${(diagnosis.totalHeadlineCutKrw * 12).toLocaleString('ko-KR')}원)`
                    : '껍질 없음 · 최저가 구간'}
                  {activePeeledCutKrw > 0
                    ? ` · 방금 깎음 -${activePeeledCutKrw.toLocaleString('ko-KR')}원`
                    : ''}
                </span>
              </div>
            </div>
          </div>

          {/* 3 Peel Layer Controls */}
          <ul className="space-y-2 text-xs">
            <li className="flex items-center justify-between gap-2 rounded-xl border border-[#D8CCB6] bg-[#F6F1E3] px-3 py-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#3D1E0A] bg-[#6E3C1B]"
                />
                <div className="min-w-0">
                  <strong className="text-[#1E150F]">1. 결합 누락 껍질</strong>
                  <span className="ml-1.5 font-extrabold text-[#B8381E] tabular-nums">
                    {hasBundleLayer
                      ? `-${bundleCut.toLocaleString('ko-KR')}원/월`
                      : '0원'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={peelBundle}
                disabled={!hasBundleLayer || peeled.bundle}
                className="peel-press min-h-[34px] shrink-0 cursor-pointer rounded-lg border-2 border-[#6E3C1B] bg-[#FFFDF7] px-3 text-xs font-extrabold text-[#4A2C17] hover:bg-[#F3E5D5] disabled:cursor-default disabled:border-[#9EC9AF] disabled:bg-[#E3F1E8] disabled:text-[#1A5E36]"
              >
                {!hasBundleLayer ? '없음' : peeled.bundle ? '깎임 완료' : '깎기'}
              </button>
            </li>

            <li className="flex items-center justify-between gap-2 rounded-xl border border-[#D8CCB6] bg-[#F6F1E3] px-3 py-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#4A2610] bg-[#9A633A]"
                />
                <div className="min-w-0">
                  <strong className="text-[#1E150F]">2. AI 1위 인기 껍질</strong>
                  <span className="ml-1.5 font-extrabold text-[#B8381E] tabular-nums">
                    {hasAiSwapLayer
                      ? `-${aiSwapCut.toLocaleString('ko-KR')}원/월`
                      : '0원'}
                  </span>
                  {hasAiSwapLayer && swaps[0] && (
                    <span className="ml-1.5 hidden text-[11px] font-semibold text-[#5E5348] sm:inline">
                      ({swaps[0].fromBrandName} → {swaps[0].toBrandName})
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={peelAiSwap}
                disabled={!hasAiSwapLayer || peeled.aiSwap}
                className="peel-press min-h-[34px] shrink-0 cursor-pointer rounded-lg border-2 border-[#8A4E24] bg-[#FFFDF7] px-3 text-xs font-extrabold text-[#4A2C17] hover:bg-[#F3E5D5] disabled:cursor-default disabled:border-[#9EC9AF] disabled:bg-[#E3F1E8] disabled:text-[#1A5E36]"
              >
                {!hasAiSwapLayer ? '없음' : peeled.aiSwap ? '교체 완료' : '대안 깎기'}
              </button>
            </li>

            <li className="flex items-center justify-between gap-2 rounded-xl border border-[#D8CCB6] bg-[#F6F1E3] px-3 py-2">
              <div className="flex min-w-0 flex-1 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 rounded-full border border-[#61190B] bg-[#B8381E]"
                />
                <div className="min-w-0">
                  <strong className="text-[#1E150F]">3. 인앱 통행세 껍질</strong>
                  <span className="ml-1.5 font-extrabold text-[#B8381E] tabular-nums">
                    {diagnosis.confirmedAppStoreTaxKrw > 0
                      ? `-${diagnosis.confirmedAppStoreTaxKrw.toLocaleString('ko-KR')}원 확정`
                      : diagnosis.potentialAppStoreTaxKrw > 0
                        ? `iOS 결제 시 최대 -${iosCut.toLocaleString('ko-KR')}원`
                        : '0원'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={peelIos}
                disabled={!hasIosLayer || peeled.ios}
                className="peel-press min-h-[34px] shrink-0 cursor-pointer rounded-lg border-2 border-[#B8381E] bg-[#FFFDF7] px-3 text-xs font-extrabold text-[#8C2818] hover:bg-[#FCECE8] disabled:cursor-default disabled:border-[#9EC9AF] disabled:bg-[#E3F1E8] disabled:text-[#1A5E36]"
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

          {/* Bulk Action Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={peelAll}
              disabled={remainingLayers === 0}
              className="tap-target peel-press flex-1 cursor-pointer rounded-xl bg-[#1A5E36] px-5 py-2.5 text-sm font-extrabold text-[#FFFDF7] shadow-[0_3px_0_#0F3B21] hover:bg-[#144B2B] disabled:cursor-default disabled:opacity-55 disabled:shadow-none sm:flex-none"
            >
              한 번에 다 깎기
            </button>
            <button
              type="button"
              onClick={resetPeel}
              className="tap-target peel-press cursor-pointer rounded-xl border border-[#BFA27C] bg-[#F6F1E3] px-3.5 py-2 text-xs font-bold text-[#4A2C17] hover:border-[#4A2C17]"
            >
              통감자로 되돌리기
            </button>
          </div>
        </div>
      </div>

      {/* Compact Card Statement Paste Bar */}
      <form
        onSubmit={handleSubmit}
        className="butcher-ticket mt-3.5 space-y-2 rounded-2xl p-3 sm:mt-4 sm:p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="statement-paste-input"
            className="text-xs font-extrabold text-[#4A2C17]"
          >
            내 카드 결제 문자·명세서 올려서 깎기
          </label>
          <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar">
            <span className="shrink-0 whitespace-nowrap text-[11px] font-bold text-[#5E5348]">
              샘플
            </span>
            {SAMPLE_STATEMENTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleSample(sample.text)}
                className="peel-press min-h-[30px] shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-[#C6A77D] bg-[#F6F1E3] px-2.5 py-1 text-[11.5px] font-bold text-[#3A2212] hover:bg-[#F3E5D5]"
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
          <textarea
            id="statement-paste-input"
            rows={1}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="예: Apple.com/bill ChatGPT 33,000원 / 넷플릭스 13,500원 / Spotify 11,900원"
            className="min-w-0 flex-1 resize-none rounded-xl border border-[#C6A77D] bg-white px-3.5 py-2.5 text-base text-[#1E150F] placeholder:text-[#786D61] focus:border-[#4A2C17] sm:text-sm"
          />
          <button
            type="submit"
            className="tap-target peel-press shrink-0 cursor-pointer rounded-xl bg-[#4A2C17] px-5 py-2.5 text-sm font-extrabold text-[#FFFDF7] hover:bg-[#3A2212]"
          >
            도마에 올려 깎기
          </button>
        </div>

        {lastParseResult && !isEmptyParse && (
          <p
            role="status"
            className="text-xs font-semibold text-[#1A5E36] break-keep"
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
