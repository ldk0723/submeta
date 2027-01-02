import { useState, type FormEvent } from 'react';
import type { RedPenDiagnosis } from '../engine/redPenDiagnosis';
import {
  SAMPLE_STATEMENTS,
  type ParsedStatementResult,
} from '../engine/statementParser';

export interface RedPenHeroProps {
  weekStart: string;
  methodologyVersion: string;
  diagnosis: RedPenDiagnosis;
  onApplyStatementText: (text: string) => ParsedStatementResult;
  lastParseResult: ParsedStatementResult | null;
}

export function RedPenHero({
  weekStart,
  methodologyVersion,
  diagnosis,
  onApplyStatementText,
  lastParseResult,
}: RedPenHeroProps) {
  const [rawText, setRawText] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!rawText.trim()) return;
    onApplyStatementText(rawText);
  };

  const handleSample = (text: string) => {
    setRawText(text);
    onApplyStatementText(text);
  };

  return (
    <section
      aria-labelledby="redpen-hero-heading"
      className="rounded-2xl bg-[#FFFDF7] p-3.5 text-[#3A2415] sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
        <p className="font-semibold text-[#6B4B2E]">
          월말 카드 명세서 보고 결제 바꾸기 전 3분 · 매월 말일 다음 달 슬롯 교체
        </p>
        <p className="shrink-0 whitespace-nowrap font-semibold text-[#6B4B2E] tabular-nums">
          측정 주: {weekStart} (GenRank v{methodologyVersion})
        </p>
      </div>

      <h1
        id="redpen-hero-heading"
        className="redpen-hero-title font-serif-kr mt-2 text-[26px] font-bold leading-[1.24] tracking-tight text-[#3A2415] break-keep sm:text-[32px] lg:text-[34px]"
      >
        카드 명세서나 구독 목록을 넣으면 3초 만에 빨간펜으로 영수증을 깎아주고,
        GenRank 주간 데이터로 다음 달 갈아탈 구독 로테이션까지 짜줍니다
      </h1>

      {/* Mobile Above-the-Fold Compact Red-Pen Summary */}
      <div className="mt-3 flex flex-nowrap items-center justify-between gap-2 rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] px-3 py-2.5 lg:hidden">
        <div className="min-w-0 flex-1 tabular-nums">
          <div className="flex flex-nowrap items-baseline gap-1.5 whitespace-nowrap">
            <span className="redpen-strike shrink-0 whitespace-nowrap text-[13px] font-bold">
              {diagnosis.originalPaidTotalKrw.toLocaleString('ko-KR')}원
            </span>
            <span className="shrink-0 text-[13px] font-bold text-[#6B4B2E]" aria-hidden="true">
              →
            </span>
            <span className="font-display shrink-0 whitespace-nowrap text-[17px] font-bold text-[#3A2415]">
              월 {diagnosis.optimalTotalKrw.toLocaleString('ko-KR')}원
            </span>
          </div>
          <p className="mt-0.5 truncate whitespace-nowrap text-[13px] font-semibold text-[#6B4B2E]">
            {diagnosis.totalHeadlineCutKrw > 0
              ? `확정 절감 -${diagnosis.totalHeadlineCutKrw.toLocaleString('ko-KR')}원/월`
              : '현재 최저가 조합'}
          </p>
        </div>
        <span className="redpen-stamp shrink-0 whitespace-nowrap rounded px-2 py-1 text-[13px] font-bold">
          {diagnosis.persona.title}
        </span>
      </div>

      {/* Instant Card Statement Paste Form */}
      <form onSubmit={handleSubmit} className="mt-3 space-y-2 sm:mt-4 sm:space-y-2.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
          <label htmlFor="statement-paste-input" className="sr-only">
            카드 결제 문자 또는 구독 목록 붙여넣기
          </label>
          <textarea
            id="statement-paste-input"
            rows={2}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="예: Apple.com/bill ChatGPT 33,000원 / 넷플릭스 13,500원 / Spotify 11,900원"
            className="min-w-0 flex-1 resize-none rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] px-3.5 py-2.5 text-sm text-[#3A2415] placeholder:text-[#787066] focus:border-[#3A2415]"
          />
          <button
            type="submit"
            className="tap-target shrink-0 cursor-pointer rounded-xl bg-[#3A2415] px-5 py-2.5 text-sm font-bold text-[#FCF5E3] transition-colors hover:bg-[#573620]"
          >
            빨간펜 교정
          </button>
        </div>

        <div className="flex min-w-0 max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar sm:gap-2">
          <span className="shrink-0 whitespace-nowrap text-[13px] font-bold text-[#6B4B2E]">
            샘플
          </span>
          {SAMPLE_STATEMENTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => handleSample(sample.text)}
              className="tap-target shrink-0 cursor-pointer whitespace-nowrap rounded-full border border-[#E6D6B8] bg-[#FFFDF7] px-3 py-1.5 text-[13px] font-bold text-[#3A2415] transition-colors hover:border-[#80603F] sm:px-3.5"
            >
              {sample.label}
            </button>
          ))}
        </div>

        {lastParseResult && (
          <p
            role="status"
            className="text-[13px] font-semibold text-[#3A2415] break-keep"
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
      </form>
    </section>
  );
}
