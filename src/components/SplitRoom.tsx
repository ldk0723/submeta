import { useMemo, useState, type MouseEvent } from 'react';
import { calculateLegalSplit } from '../engine/splitCalculator';
import type { CatalogLedger, SnapshotData, UserConstraints } from '../engine/types';
import { buildBrandPath } from '../router';

interface SplitRoomProps {
  selectedBrandIds: string[];
  constraints: UserConstraints;
  snapshot: SnapshotData | null;
  catalog: CatalogLedger;
  onNotify: (msg: string) => void;
  onNavigate?: (href: string) => void;
}

const MEMBER_COUNTS = [1, 2, 3, 4] as const;

function handleNavClick(
  event: MouseEvent<HTMLAnchorElement>,
  href: string,
  onNavigate?: (href: string) => void,
) {
  if (
    !onNavigate ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return;
  }
  event.preventDefault();
  onNavigate(href);
}

export function SplitRoom({
  selectedBrandIds,
  constraints,
  snapshot,
  catalog,
  onNotify,
  onNavigate,
}: SplitRoomProps) {
  const [memberCount, setMemberCount] = useState<number>(2);

  const split = useMemo(
    () =>
      calculateLegalSplit({
        brandIds: selectedBrandIds,
        memberCount,
        constraints,
        snapshot,
        catalog,
      }),
    [selectedBrandIds, memberCount, constraints, snapshot, catalog],
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(split.copyText);
      onNotify('정산 문구를 복사했습니다.');
    } catch {
      onNotify('복사 권한이 없어 직접 선택해 복사해 주세요.');
    }
  };

  return (
    <section
      id="split-room"
      aria-label="공식 공동·분담 정산기"
      className="gogung-panel rounded-2xl p-5 sm:p-7 2xl:p-9"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-serif-kr mt-1 text-xl font-bold tracking-tight text-[#3A2415] sm:text-2xl">
            공식 1/N 공동·분담 정산기
          </h2>
          <p className="mt-1 text-[13px] text-[#6B4B2E] break-keep sm:text-base">
            브랜드별 개별 공식 최적가와 동일 가구 동시접속 상한을 기준으로 1인 실부담액을 계산합니다.
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border border-[#E6D6B8] bg-[#F1E2C3] p-1"
          role="group"
          aria-label="정산 인원 선택"
        >
          {MEMBER_COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={memberCount === n}
              onClick={() => setMemberCount(n)}
              className={`tap-target cursor-pointer rounded-lg px-3.5 py-1.5 text-[13px] font-bold tabular-nums transition ${
                memberCount === n
                  ? 'bg-[#3A2415] text-[#FCF5E3] shadow-sm'
                  : 'text-[#6B4B2E] hover:text-[#3A2415]'
              }`}
            >
              {n}인
            </button>
          ))}
        </div>
      </div>

      {/* GenRank /citations Risk Warning Banner */}
      <div className="mt-5 rounded-xl border border-[#E9BFAE] bg-[#FBE6DC] p-4 text-[13px] text-[#3A2415]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-[#A9311D] px-2 py-0.5 text-[13px] font-bold text-[#FCF5E3]">
            비공식 공유 주의
          </span>
          <span className="font-bold text-[#A9311D] tabular-nums">
            AI 인용 중 비공식 계정공유 도메인 {split.unofficialWarning.count}건 확인
            {split.unofficialWarning.domains.length > 0
              ? ` (${split.unofficialWarning.domains.slice(0, 3).join(', ')})`
              : ''}
          </span>
        </div>
        <p className="mt-1.5 leading-relaxed text-[#6B4B2E] break-keep">
          AI 답변이 비공식 계정공유 중개 사이트를 추천하더라도 계정 정지·약관 위반·환불 불가 위험이 있습니다. 감자 깎기는 공식 동시접속·결합 요금만 계산하며 1인 전용 서비스는 나누지 않습니다.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4 tabular-nums">
          <p className="text-[13px] font-semibold text-[#6B4B2E]">개별 최적가 월 합계</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#3A2415]">
            {split.totalMonthlyKrw.toLocaleString('ko-KR')}원
          </p>
        </div>
        <div className="rounded-xl border border-[#CDB48F] bg-[#F1E2C3] p-4 tabular-nums">
          <p className="text-[13px] font-semibold text-[#3A2415]">공유 가능 항목 1인 월 부담</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#3A2415]">
            {split.sharedTotalPerPersonKrw.toLocaleString('ko-KR')}원
          </p>
        </div>
        <div className="rounded-xl border border-[#E6D6B8] bg-[#FFFDF7] p-4 tabular-nums">
          <p className="text-[13px] font-semibold text-[#6B4B2E]">1인 전용 항목 합계 (공유 불가)</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#3A2415]">
            {split.singleOnlyTotalKrw.toLocaleString('ko-KR')}원
          </p>
        </div>
      </div>

      {/* Breakdown List */}
      {split.items.length === 0 ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6D6B8] bg-[#F1E2C3] p-4 text-[13px] text-[#6B4B2E]">
          <p className="break-keep">
            홈의 구독 선택기에서 서비스를 선택하면 공식 공유 가능 여부를 바로 계산합니다.
          </p>
          <a
            href="/"
            onClick={(e) => handleNavClick(e, '/', onNavigate)}
            className="tap-target inline-flex items-center rounded-lg bg-[#3A2415] px-4 py-2 font-bold text-[#FCF5E3] hover:bg-[#573620]"
          >
            홈에서 구독 고르기 →
          </a>
        </div>
      ) : (
        <div className="mt-5 divide-y divide-[#E6D6B8] rounded-xl border border-[#E6D6B8] bg-[#FFFDF7]">
          {split.items.map((item) => {
            const brandHref = buildBrandPath(item.brandId);
            return (
              <div
                key={item.brandId}
                className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={brandHref}
                      onClick={(e) => handleNavClick(e, brandHref, onNavigate)}
                      className="text-sm font-bold text-[#3A2415] hover:text-[#80603F] hover:underline hover:underline-offset-4"
                    >
                      {item.brandName}
                    </a>
                    {item.policy === 'official_concurrent' ? (
                      <span className="rounded-full bg-[#F1E2C3] px-2.5 py-0.5 text-[13px] font-bold text-[#3A2415]">
                        공식 동시접속 (최대 {item.maxOfficialSeats}인)
                      </span>
                    ) : (
                      <span className="rounded-full bg-[#F1E2C3] px-2.5 py-0.5 text-[13px] font-bold text-[#6B4B2E]">
                        1인 전용 · 공유 불가
                      </span>
                    )}
                    {item.exceedsSeatLimit && (
                      <span className="rounded-full bg-[#F1E2C3] px-2.5 py-0.5 text-[13px] font-bold text-[#6B4B2E]">
                        상한 초과 · {item.maxOfficialSeats}인 기준 고정
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[13px] text-[#6B4B2E] break-keep">
                    {item.policyNote}
                  </p>
                </div>
                <div className="shrink-0 text-left sm:text-right tabular-nums">
                  <p className="text-[13px] text-[#6B4B2E]">
                    원금 {item.singleOptimalKrw.toLocaleString('ko-KR')}원
                  </p>
                  <p
                    className={`font-display text-xl font-bold ${
                      item.policy === 'official_concurrent'
                        ? 'text-[#3A2415]'
                        : 'text-[#3A2415]'
                    }`}
                  >
                    1인 {item.perPersonKrw.toLocaleString('ko-KR')}원
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Copyable settlement text */}
      {split.items.length > 0 && (
        <div className="mt-5 rounded-xl bg-[#3A2415] p-4 text-[#FCF5E3]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] font-bold text-[#B5AEA3]">
              단톡방 정산 문구 미리보기
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="tap-target cursor-pointer rounded-lg bg-[#3A2415] px-4 py-2 text-[13px] font-bold text-[#FCF5E3] transition hover:bg-[#573620]"
            >
              정산 문구 복사
            </button>
          </div>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-sans text-[13px] leading-relaxed text-[#EAE3D7]">
            {split.copyText}
          </pre>
        </div>
      )}
    </section>
  );
}
