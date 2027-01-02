import { MiniPotato } from './MiniPotato';

export interface AnswerPotatoesProps {
  total: number;
  mentioned: number;
  className?: string;
}

/** 감자 한 알이 AI 답변 하나. 껍질이 벗겨진 감자는 공식 할인 상품을 말한 답변이다. */
export function AnswerPotatoes({
  total,
  mentioned,
  className = 'w-[22px] sm:w-8',
}: AnswerPotatoesProps) {
  return (
    <span
      role="img"
      aria-label={`답변 ${total}개 중 ${mentioned}개가 공식 결합 상품을 언급`}
      className="flex shrink-0 gap-[3px] sm:gap-1.5"
    >
      {Array.from({ length: total }, (_, index) => (
        <MiniPotato key={index} peeledPct={index < mentioned ? 100 : 0} className={className} />
      ))}
    </span>
  );
}
