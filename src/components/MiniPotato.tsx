import { useId } from 'react';
import {
  FLESH_STOPS,
  POTATO_BODY,
  POTATO_EYES,
  SKIN_STOPS,
  unpeeledPath,
} from '../engine/potatoShape';

const BOX = '30 38 340 242';

function Stops({ stops }: { stops: Array<[number, string]> }) {
  return stops.map(([offset, color]) => <stop key={offset} offset={offset} stopColor={color} />);
}

/** 작은 감자들이 나눠 쓰는 원본. 앱 맨 위에 한 번만 그린다. */
export function PotatoSprite() {
  return (
    <svg width="0" height="0" aria-hidden="true" className="absolute">
      <defs>
        <radialGradient id="gp-skin" cx="34%" cy="24%" r="82%">
          <Stops stops={SKIN_STOPS} />
        </radialGradient>
        <radialGradient id="gp-flesh" cx="36%" cy="26%" r="84%">
          <Stops stops={FLESH_STOPS} />
        </radialGradient>
        <symbol id="potato-skin" viewBox={BOX}>
          <path d={POTATO_BODY} fill="url(#gp-skin)" />
          <g fill="#5A361B" opacity="0.62">
            {POTATO_EYES.map(([x, y, rx, ry, tilt]) => (
              <ellipse key={x} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${tilt} ${x} ${y})`} />
            ))}
          </g>
          <g fill="#F3D2A0" opacity="0.5">
            <circle cx="160" cy="118" r="4" />
            <circle cx="262" cy="188" r="4" />
            <circle cx="92" cy="196" r="4" />
            <circle cx="334" cy="196" r="3.5" />
            <circle cx="150" cy="242" r="3.5" />
          </g>
          <ellipse
            cx="136"
            cy="86"
            rx="44"
            ry="16"
            fill="#FFE9C4"
            opacity="0.4"
            transform="rotate(-24 136 86)"
          />
        </symbol>
        <symbol id="potato-flesh" viewBox={BOX}>
          <path d={POTATO_BODY} fill="url(#gp-flesh)" />
          <ellipse
            cx="136"
            cy="88"
            rx="42"
            ry="17"
            fill="#FFFFFF"
            opacity="0.72"
            transform="rotate(-24 136 88)"
          />
        </symbol>
        <symbol id="potato-face" viewBox={BOX}>
          <g fill="#3A2415">
            <ellipse cx="172" cy="152" rx="8" ry="10" />
            <ellipse cx="242" cy="152" rx="8" ry="10" />
          </g>
          <path
            d="M188 174 Q207 197 226 174"
            fill="none"
            stroke="#3A2415"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <g fill="#EE9A6B" opacity="0.55">
            <ellipse cx="146" cy="176" rx="14" ry="8" />
            <ellipse cx="268" cy="176" rx="14" ry="8" />
          </g>
        </symbol>
      </defs>
    </svg>
  );
}

export interface MiniPotatoProps {
  /** 껍질이 벗겨진 정도. 0은 통감자, 100은 다 깎은 감자. */
  peeledPct?: number;
  face?: boolean;
  className?: string;
  style?: { width?: string | number };
}

export function MiniPotato({ peeledPct = 0, face = false, className, style }: MiniPotatoProps) {
  const clipId = `cut${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const isPartial = peeledPct > 1 && peeledPct < 99;
  return (
    <svg viewBox={BOX} aria-hidden="true" className={className} style={style}>
      {isPartial && (
        <clipPath id={clipId}>
          <path d={unpeeledPath(peeledPct)} />
        </clipPath>
      )}
      {peeledPct > 1 && <use href="#potato-flesh" x="30" y="38" width="340" height="242" />}
      {peeledPct < 99 && (
        <g clipPath={isPartial ? `url(#${clipId})` : undefined}>
          <use href="#potato-skin" x="30" y="38" width="340" height="242" />
        </g>
      )}
      {face && <use href="#potato-face" x="30" y="38" width="340" height="242" />}
    </svg>
  );
}
