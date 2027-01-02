import { useMemo, useState } from 'react';
import { calculateLegalSplit } from '../engine/splitCalculator';
import type { CatalogLedger, SnapshotData, UserConstraints } from '../engine/types';
import { buildBrandPath } from '../router';
import { handleNavClick } from './navClick';

interface SplitRoomProps {
  selectedBrandIds: string[];
  constraints: UserConstraints;
  snapshot: SnapshotData | null;
  catalog: CatalogLedger;
  onNotify: (msg: string) => void;
  onNavigate?: (href: string) => void;
}

const MEMBER_COUNTS = [1, 2, 3, 4] as const;

const won = (value: number) => `월 ${value.toLocaleString('ko-KR')}원`;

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
      onNotify('정산 문구를 복사했어요.');
    } catch {
      onNotify('복사하지 못했어요. 글을 길게 눌러 직접 복사해 주세요.');
    }
  };

  if (split.items.length === 0) {
    return (
      <section id="split-room" aria-label="나눠 내기" className="section-rule text-base">
        <p>아직 고른 구독이 없어요. 감자밭에서 쓰는 구독을 먼저 뽑아 주세요.</p>
        <a href="/" onClick={(e) => handleNavClick(e, '/', onNavigate)} className="btn mt-4">
          내 구독 고르기
        </a>
      </section>
    );
  }

  return (
    <section id="split-room" aria-label="나눠 내기" className="text-base">
      <div className="section-rule">
        <div className="flex flex-wrap items-center gap-3" role="group" aria-label="몇 명이 낼까요">
          <span className="font-semibold">몇 명이 낼까요?</span>
          {MEMBER_COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={memberCount === n}
              onClick={() => setMemberCount(n)}
              className="chip"
            >
              {n}명
            </button>
          ))}
        </div>
        <p className="mt-6">함께 보는 구독, 한 사람이 낼 돈</p>
        <p className="font-jua text-[40px] leading-tight tabular-nums sm:text-[52px]">
          {won(split.sharedTotalPerPersonKrw)}
        </p>
        {split.singleOnlyTotalKrw > 0 && (
          <p className="text-[15px] text-[#6B4B2E]">
            혼자 쓰는 구독 {won(split.singleOnlyTotalKrw)}은 나누지 않고 각자 내요.
          </p>
        )}
      </div>

      <ul className="mt-6 divide-y divide-[#E6D6B8] border-y border-[#CDB48F]">
        {split.items.map((item) => {
          const href = buildBrandPath(item.brandId);
          return (
            <li key={item.brandId} className="flex items-center justify-between gap-5 py-4">
              <div className="min-w-0 break-keep">
                <a
                  href={href}
                  onClick={(e) => handleNavClick(e, href, onNavigate)}
                  className="font-semibold hover:underline hover:underline-offset-4"
                >
                  {item.brandName}
                </a>
                <p className="text-[15px] text-[#6B4B2E]">{item.policyNote}</p>
                {item.bundle && (
                  <p className="text-[15px] text-[#6B4B2E]">
                    {item.bundle.name}, {won(item.bundle.priceKrw)}을 정가 비율로 나눈 값이에요.
                  </p>
                )}
                {item.exceedsSeatLimit && (
                  <p className="text-[15px] text-[#A9311D]">
                    동시에 {item.maxOfficialSeats}명까지라 {item.maxOfficialSeats}명으로 나눴어요.
                  </p>
                )}
              </div>
              <p className="shrink-0 text-right tabular-nums">
                <span className="font-jua block text-xl">{won(item.perPersonKrw)}</span>
                {item.effectiveDivisor > 1 && (
                  <span className="text-sm text-[#6B4B2E]">
                    {won(item.monthlyKrw)} ÷ {item.effectiveDivisor}
                  </span>
                )}
              </p>
            </li>
          );
        })}
      </ul>

      <div className="mt-8 grid gap-x-14 gap-y-8 lg:grid-cols-2">
        <div>
          <h2 className="font-serif-kr text-2xl">가족 단톡방에 보낼 글</h2>
          <pre className="mt-3 rounded-2xl bg-[#F1E2C3] p-5 font-sans text-[15px] leading-relaxed break-keep whitespace-pre-wrap">
            {split.copyText}
          </pre>
          <button type="button" onClick={handleCopy} className="btn mt-4">
            글 복사하기
          </button>
        </div>
        <div>
          <h2 className="font-serif-kr text-2xl">계정 공유 사이트는 넣지 않았어요</h2>
          <p className="mt-3 leading-relaxed break-keep">
            {split.unofficialWarning.count > 0 &&
              `이번 주 AI 답변 중 ${split.unofficialWarning.count}개가 공식 판매처가 아닌 ${split.unofficialWarning.domains.slice(0, 3).join(', ')}를 근거로 들었어요. `}
            모르는 사람과 계정을 나눠 쓰면 계정이 정지되거나 돈을 돌려받지 못할 수 있어요. 여기서는
            공식으로 함께 볼 수 있는 인원까지만 나눠요.
          </p>
        </div>
      </div>
    </section>
  );
}
