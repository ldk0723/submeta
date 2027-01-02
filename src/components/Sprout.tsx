export type SproutTrend = 'up' | 'flat' | 'down';

/** 지난주와 이번 주 GenRank 순위를 비교해 싹 모양을 정한다. */
export function getSproutTrend(
  rank: number | null | undefined,
  previousRank: number | null | undefined,
): SproutTrend {
  if (!rank || !previousRank || rank === previousRank) return 'flat';
  return rank < previousRank ? 'up' : 'down';
}

export function describeRankMove(
  rank: number | null | undefined,
  previousRank: number | null | undefined,
): string {
  if (!rank) return '이번 주 순위 없음';
  if (!previousRank) return `이번 주 ${rank}위`;
  if (rank === previousRank) return `${rank}위 그대로`;
  return `${previousRank}위에서 ${rank}위`;
}

export interface SproutProps {
  trend: SproutTrend;
  /** 뽑은 구독은 싹 대신 감자로 보인다. */
  picked?: boolean;
  className?: string;
}

export function Sprout({ trend, picked = false, className }: SproutProps) {
  return (
    <svg viewBox="0 0 120 130" aria-hidden="true" className={className}>
      {picked ? (
        <g className="potato-pop">
          <path
            d="M14 84 C12 62 34 50 62 52 C90 50 110 64 108 86 C106 108 84 116 58 116 C32 116 16 106 14 84 Z"
            fill="#DDB27C"
          />
          <path
            d="M20 97 C42 112 86 110 105 94 C100 110 82 116 58 116 C38 116 25 110 20 97 Z"
            fill="#B9854D"
          />
          <path
            d="M34 68 Q44 60 58 60"
            fill="none"
            stroke="#FFE9C4"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <ellipse cx="44" cy="84" rx="6" ry="2.5" fill="#6B4322" />
          <ellipse cx="82" cy="78" rx="6" ry="2.5" fill="#6B4322" />
        </g>
      ) : (
        <>
          <g className="sprout-stem">
            {trend === 'up' && (
              <>
                <path
                  d="M60 104 C58 70 62 46 60 24"
                  fill="none"
                  stroke="#B9D66A"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path d="M60 50 C38 50 30 36 30 24 C50 22 60 34 60 50 Z" fill="#D5EC95" />
                <path d="M60 34 C80 34 90 22 90 8 C70 6 60 18 60 34 Z" fill="#B9D66A" />
              </>
            )}
            {trend === 'flat' && (
              <>
                <path
                  d="M60 104 C60 88 58 76 60 66"
                  fill="none"
                  stroke="#B9D66A"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path d="M60 76 C44 76 38 66 38 56 C52 54 60 64 60 76 Z" fill="#D5EC95" />
                <path d="M60 72 C76 72 82 62 82 52 C68 50 60 60 60 72 Z" fill="#B9D66A" />
              </>
            )}
            {trend === 'down' && (
              <>
                <path
                  d="M60 104 C56 66 76 54 90 66 C96 72 96 78 94 84"
                  fill="none"
                  stroke="#C9B36B"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path d="M93 76 C106 82 108 92 102 100 C92 96 88 88 93 76 Z" fill="#C9B36B" />
              </>
            )}
          </g>
          <path d="M8 112 C24 96 96 96 112 112 C104 122 16 122 8 112 Z" fill="#3A2415" />
        </>
      )}
    </svg>
  );
}
