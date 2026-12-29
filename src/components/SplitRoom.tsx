import { useMemo, useState } from 'react';
import { calculateLegalSplit } from '../engine/splitCalculator';
import type { CatalogLedger, SnapshotData, UserConstraints } from '../engine/types';

interface SplitRoomProps {
  selectedBrandIds: string[];
  constraints: UserConstraints;
  snapshot: SnapshotData | null;
  catalog: CatalogLedger;
  onNotify: (msg: string) => void;
}

const MEMBER_COUNTS = [1, 2, 3, 4] as const;

export function SplitRoom({
  selectedBrandIds,
  constraints,
  snapshot,
  catalog,
  onNotify,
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
      aria-label="07 합법적 1/N 공유 정산기"
      className="gogung-panel rounded-2xl p-5 sm:p-7 2xl:p-9"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-[#C43A24]">07 · 공식 1/N 정산</p>
          <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-[#1C1B19] sm:text-2xl">
            합법적 1/N 공유 정산기
          </h2>
          <p className="mt-1 text-xs text-[#59534B] break-keep sm:text-sm">
            브랜드별 개별 공식 최적가와 동일 가구 동시접속 상한을 기준으로 1인 실부담액을 계산합니다.
          </p>
        </div>

        <div
          className="inline-flex rounded-xl border border-[#DCD5C9] bg-[#F5F1EA] p-1"
          role="group"
          aria-label="정산 인원 선택"
        >
          {MEMBER_COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setMemberCount(n)}
              className={`tap-target cursor-pointer rounded-lg px-3.5 py-1.5 text-xs font-bold tabular-nums transition ${
                memberCount === n
                  ? 'bg-[#1C1B19] text-white shadow-sm'
                  : 'text-[#59534B] hover:text-[#1C1B19]'
              }`}
            >
              {n}인
            </button>
          ))}
        </div>
      </div>

      {/* GenRank /citations Risk Warning Banner */}
      <div className="mt-5 rounded-xl border border-[#E5B0A8] bg-[#FAEAE7] p-4 text-xs text-[#1C1B19]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-[#C43A24] px-2 py-0.5 text-[11px] font-bold text-white">
            비공식 공유 주의
          </span>
          <span className="font-bold text-[#C43A24] tabular-nums">
            AI 인용 중 비공식 계정공유 도메인 {split.unofficialWarning.count}건 확인
            {split.unofficialWarning.domains.length > 0
              ? ` (${split.unofficialWarning.domains.slice(0, 3).join(', ')})`
              : ''}
          </span>
        </div>
        <p className="mt-1.5 leading-relaxed text-[#59534B] break-keep">
          AI 답변이 비공식 계정공유 중개 사이트를 추천하더라도 계정 정지·약관 위반·환불 불가 위험이 있습니다. 구독메타는 공식 동시접속·결합 요금만 계산하며 1인 전용 서비스는 나누지 않습니다.
        </p>
      </div>

      {/* Summary Strip */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[#DCD5C9] bg-white p-4 tabular-nums">
          <p className="text-xs font-semibold text-[#6E6E6E]">개별 최적가 월 합계</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#1C1B19]">
            {split.totalMonthlyKrw.toLocaleString('ko-KR')}원
          </p>
        </div>
        <div className="rounded-xl border border-[#A5D1BE] bg-[#E6F3ED] p-4 tabular-nums">
          <p className="text-xs font-semibold text-[#146B4A]">공유 가능 항목 1인 월 부담</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#146B4A]">
            {split.sharedTotalPerPersonKrw.toLocaleString('ko-KR')}원
          </p>
        </div>
        <div className="rounded-xl border border-[#DCD5C9] bg-[#F7F3EC] p-4 tabular-nums">
          <p className="text-xs font-semibold text-[#59534B]">1인 전용 항목 합계 (공유 불가)</p>
          <p className="font-display mt-1 text-2xl font-bold text-[#1C1B19]">
            {split.singleOnlyTotalKrw.toLocaleString('ko-KR')}원
          </p>
        </div>
      </div>

      {/* Breakdown List */}
      {split.items.length === 0 ? (
        <p className="mt-5 rounded-xl bg-[#F5F1EA] p-4 text-xs text-[#59534B]">
          01 구독 고르기에서 서비스를 선택하면 공식 공유 가능 여부를 바로 계산합니다.
        </p>
      ) : (
        <div className="mt-5 divide-y divide-[#DCD5C9] rounded-xl border border-[#DCD5C9] bg-white">
          {split.items.map((item) => (
            <div
              key={item.brandId}
              className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-extrabold text-[#1C1B19]">
                    {item.brandName}
                  </span>
                  {item.policy === 'official_concurrent' ? (
                    <span className="rounded-full bg-[#E6F3ED] px-2.5 py-0.5 text-[11px] font-bold text-[#146B4A]">
                      공식 동시접속 (최대 {item.maxOfficialSeats}인)
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#F5F1EA] px-2.5 py-0.5 text-[11px] font-bold text-[#59534B]">
                      1인 전용 · 공유 불가
                    </span>
                  )}
                  {item.exceedsSeatLimit && (
                    <span className="rounded-full bg-[#FDF2E0] px-2.5 py-0.5 text-[11px] font-bold text-[#9A5200]">
                      상한 초과 · {item.maxOfficialSeats}인 기준 고정
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-[#59534B] break-keep">
                  {item.policyNote}
                </p>
              </div>
              <div className="shrink-0 text-left sm:text-right tabular-nums">
                <p className="text-xs text-[#6E6E6E]">
                  원금 {item.singleOptimalKrw.toLocaleString('ko-KR')}원
                </p>
                <p
                  className={`font-display text-xl font-bold ${
                    item.policy === 'official_concurrent'
                      ? 'text-[#146B4A]'
                      : 'text-[#1C1B19]'
                  }`}
                >
                  1인 {item.perPersonKrw.toLocaleString('ko-KR')}원
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Copyable settlement text */}
      {split.items.length > 0 && (
        <div className="mt-5 rounded-xl bg-[#1C1B19] p-4 text-[#F7F3EC]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#B5AEA3]">
              단톡방 정산 문구 미리보기
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="tap-target cursor-pointer rounded-lg bg-[#C43A24] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#A9311D]"
            >
              정산 문구 복사
            </button>
          </div>
          <pre className="mt-3 overflow-x-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#EAE3D7]">
            {split.copyText}
          </pre>
        </div>
      )}
    </section>
  );
}
