import type { ReactNode } from 'react';
import { genrankQuestionUrl } from '../engine/aiTax';
import type { SnapshotData } from '../engine/types';

export interface AiMissedFactsProps {
  snapshot: SnapshotData;
  /** 그림 아래에 접어 두는 모델별 비교 */
  children?: ReactNode;
}

export interface AuditedQuestion {
  slug: string;
  text: string;
  isMembership: boolean;
  total: number;
  mentioned: number;
}

/** 답변 원문을 확인한 질문만 모은다. 멤버십을 직접 물은 질문은 맨 아래로 보낸다. */
export function getAuditedQuestions(snapshot: SnapshotData): AuditedQuestion[] {
  return Object.values(snapshot.categories)
    .flatMap((category) =>
      category.questions.flatMap((question) =>
        question.audit && question.audit.totalResponses > 0
          ? [
              {
                slug: question.slug,
                text: question.text,
                isMembership: category.key === 'services-subscription',
                total: question.audit.totalResponses,
                mentioned: question.audit.officialRouteMentions,
              },
            ]
          : [],
      ),
    )
    .sort((a, b) => Number(a.isMembership) - Number(b.isMembership));
}

function AnswerPotato({ peeled }: { peeled: boolean }) {
  return (
    <svg viewBox="0 0 40 32" aria-hidden="true" className="w-[22px] sm:w-8">
      <path
        d="M3 18 C1 7 12 2 21 3 C32 2 39 9 38 18 C37 28 27 31 18 30 C9 30 4 26 3 18 Z"
        fill={peeled ? '#F3CF6B' : '#8A5A33'}
      />
      <path
        d="M9 12 Q14 7 21 8"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.5"
      />
    </svg>
  );
}

export function AiMissedFacts({ snapshot, children }: AiMissedFactsProps) {
  const { totalAuditedResponses: total, officialRouteMentions: mentioned } =
    snapshot.globalAudit;
  const questions = getAuditedQuestions(snapshot);
  const others = questions.filter((question) => !question.isMembership);
  const otherTotal = others.reduce((sum, question) => sum + question.total, 0);
  const otherMentioned = others.reduce((sum, question) => sum + question.mentioned, 0);
  const membershipCount = questions.length - others.length;

  if (total === 0) return null;

  return (
    <section
      id="ai-missed-facts"
      aria-labelledby="ai-missed-heading"
      className="scroll-mt-32 space-y-5 py-4 text-[#3A2415] lg:scroll-mt-20 lg:py-12"
    >
      <div className="grid gap-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14">
        <div>
          <h2
            id="ai-missed-heading"
            className="font-serif-kr text-[28px] leading-tight break-keep sm:text-[36px]"
          >
            AI 답변 {total}개 중 {total - mentioned}개는{' '}
            <span className="inline-block">공식 할인을 안 알려줬어요</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed break-keep">
            감자 한 알이 AI 답변 하나예요. 껍질이 벗겨진 {mentioned}알만 네이버 멤버십, 유독,
            T우주 같은 공식 결합 상품을 말했어요.
          </p>
          {membershipCount > 0 && otherTotal > 0 && (
            <p className="mt-3 text-base leading-relaxed font-semibold break-keep">
              멤버십을 직접 물은 질문 {membershipCount}개를 빼면 {otherTotal}개 중{' '}
              {otherMentioned}개뿐이에요.
            </p>
          )}
          <p className="mt-4 text-sm leading-relaxed text-[#80603F] break-keep">
            GenRank가 공개한 답변 원문에 상품 이름이 나오는지를 감자 깎기가 직접 셌어요.
            질문은 가격이나 구독을 묻는 것부터 GenRank 점수 순으로 분야마다 2개씩 골랐어요.
            <br />
            측정 주: {snapshot.weekStart} (GenRank v{snapshot.methodologyVersion}){' '}
            <a
              href="https://www.genrank.com/ko-kr"
              target="_blank"
              rel="noreferrer"
              className="whitespace-nowrap underline underline-offset-2"
            >
              출처 GenRank.com
            </a>
          </p>
        </div>

        {questions.length > 0 && (
          <ul>
            {questions.map((question) => (
              <li key={question.slug} className="flex items-center justify-between gap-3">
                <a
                  href={genrankQuestionUrl(question.slug)}
                  target="_blank"
                  rel="noreferrer"
                  className="tap-target flex min-w-0 flex-1 items-center py-1 text-[15px] leading-snug break-keep underline decoration-[#CDB48F] underline-offset-4 hover:decoration-[#3A2415]"
                >
                  {question.text}
                </a>
                <span
                  role="img"
                  aria-label={`답변 ${question.total}개 중 ${question.mentioned}개가 공식 결합 상품을 언급`}
                  className="flex shrink-0 gap-[3px] sm:gap-1.5"
                >
                  {Array.from({ length: question.total }, (_, index) => (
                    <AnswerPotato key={index} peeled={index < question.mentioned} />
                  ))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {children}
    </section>
  );
}
