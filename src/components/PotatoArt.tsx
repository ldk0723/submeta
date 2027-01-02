import { useId } from 'react';
import { getLayerShare } from './peelProgress';

const CX = 204;
const TOP = 27;
const BOTTOM = 291;
const RX = 178;
const RY = 132;

const BODY_PATH =
  'M46 176 C34 112 84 52 160 46 C206 42 232 54 270 52 C330 50 372 100 364 166 C358 226 312 270 240 268 C206 267 184 276 150 272 C92 268 54 230 46 176 Z';

/** 서버와 브라우저가 같은 점을 그리도록 고정 시드를 쓴다. */
function buildDots(count: number, radius: number, seed: number): string {
  let a = seed;
  const rnd = () => (a = (a * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => {
    const x = (40 + rnd() * 330).toFixed(1);
    const y = (44 + rnd() * 232).toFixed(1);
    const r = Number((radius * (0.5 + rnd())).toFixed(1));
    return `M${x} ${y}m-${r} 0a${r} ${r} 0 1 0 ${(r * 2).toFixed(1)} 0a${r} ${r} 0 1 0 -${(r * 2).toFixed(1)} 0`;
  }).join('');
}

const SPECKS = buildDots(120, 1.5, 7);
const LIGHTS = buildDots(60, 1.3, 91);

function arc(v: number, back: boolean): string {
  const rx = Math.max(0.1, Math.abs(v) * RX).toFixed(1);
  return `A${rx} ${RY} 0 0 ${v > 0 !== back ? 1 : 0} ${CX} ${back ? TOP : BOTTOM}`;
}

function band(a: number, b: number): string {
  return `M${CX} ${TOP}${arc(a, false)}${arc(b, true)}Z`;
}

export interface PotatoArtProps {
  /** 0(통감자) ~ 100(알감자) */
  pct: number;
  layerCount: number;
  subscriptionCount: number;
}

export function PotatoArt({ pct, layerCount, subscriptionCount }: PotatoArtProps) {
  const uid = `potato${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const ref = (name: string) => `url(#${uid}-${name})`;

  const p = layerCount > 0 ? pct / 100 : 1;
  const u = p * 2 - 1;
  const done = p >= 1;
  const isRolling = !done && pct > 1;
  const rollEdge = Math.min(1.06, u + 0.05 + 0.2 * Math.sqrt(Math.max(0, 1 - u * u)));
  const scale = Math.min(1.05, 0.84 + 0.03 * subscriptionCount);

  const skinClip =
    p <= 0.01
      ? 'M0 0H420V320H0Z'
      : `M${CX} ${TOP}${arc(u, false)}L420 ${BOTTOM}V${TOP}Z`;

  const curls = Array.from({ length: layerCount }, (_, i) => {
    if (getLayerShare(pct, i, layerCount) < 1) return '';
    const x = layerCount > 1 ? Math.round(26 + (i * 292) / (layerCount - 1)) : 172;
    return `M${x} ${i % 2 ? 314 : 318}c6 -26 46 -28 52 -3c3 18 -25 21 -26 5`;
  }).join('');

  return (
    <svg viewBox="0 0 400 350" aria-hidden="true" className="block h-auto w-full overflow-visible">
      <defs>
        <radialGradient id={`${uid}-skin`} cx="34%" cy="24%" r="82%">
          <stop offset="0" stopColor="#DDB27C" />
          <stop offset="0.42" stopColor="#B9854D" />
          <stop offset="0.8" stopColor="#8A5A33" />
          <stop offset="1" stopColor="#633C20" />
        </radialGradient>
        <radialGradient id={`${uid}-flesh`} cx="36%" cy="26%" r="84%">
          <stop offset="0" stopColor="#FFFBE2" />
          <stop offset="0.5" stopColor="#FBE8A6" />
          <stop offset="0.84" stopColor="#EDCB71" />
          <stop offset="1" stopColor="#D3A64C" />
        </radialGradient>
        <linearGradient id={`${uid}-roll`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#E9CF94" />
          <stop offset="0.3" stopColor="#FFF3CC" />
          <stop offset="0.62" stopColor="#DDB980" />
          <stop offset="1" stopColor="#9A6A3C" />
        </linearGradient>
        <linearGradient id={`${uid}-steel`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F7F4EC" />
          <stop offset="0.5" stopColor="#B9B3A6" />
          <stop offset="1" stopColor="#857E70" />
        </linearGradient>
        <radialGradient id={`${uid}-floor`}>
          <stop offset="0" stopColor="#6B4322" stopOpacity="0.34" />
          <stop offset="0.6" stopColor="#6B4322" stopOpacity="0.13" />
          <stop offset="1" stopColor="#6B4322" stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${uid}-body`}>
          <path d={BODY_PATH} />
        </clipPath>
        <clipPath id={`${uid}-unpeeled`}>
          <path d={skinClip} />
        </clipPath>
      </defs>

      <ellipse cx="206" cy="278" rx="178" ry="24" fill={ref('floor')} />
      <g
        transform={`translate(${(204 * (1 - scale)).toFixed(1)} ${(273 * (1 - scale)).toFixed(1)}) scale(${scale.toFixed(2)})`}
      >
        <g clipPath={ref('body')}>
          <rect x="30" y="30" width="350" height="260" fill={ref('flesh')} />
          <path
            d="M66 232 C130 268 284 268 346 206 L380 290 L40 290 Z"
            fill="#B98630"
            opacity="0.2"
          />
          <ellipse
            cx="136"
            cy="88"
            rx="42"
            ry="17"
            fill="#FFFFFF"
            opacity="0.72"
            transform="rotate(-24 136 88)"
          />
          <g fill="#3A2415">
            <ellipse cx="172" cy="152" rx="6.5" ry="8.5" />
            <ellipse cx="242" cy="152" rx="6.5" ry="8.5" />
          </g>
          <g fill="#FFFFFF">
            <circle cx="174.5" cy="149" r="2.2" />
            <circle cx="244.5" cy="149" r="2.2" />
          </g>
          <path
            d={done ? 'M190 172 Q207 194 224 172' : 'M197 176 Q207 183 217 176'}
            fill="none"
            stroke="#3A2415"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <g fill="#EE9A6B" opacity="0.5">
            <ellipse cx="150" cy="174" rx="13" ry="7" />
            <ellipse cx="264" cy="174" rx="13" ry="7" />
          </g>

          {!done && (
            <g clipPath={ref('unpeeled')}>
              <rect x="30" y="30" width="350" height="260" fill={ref('skin')} />
              <path d={SPECKS} fill="#5A361B" opacity="0.34" />
              <path d={LIGHTS} fill="#F3D2A0" opacity="0.38" />
              <g fill="#5A361B" opacity="0.62">
                <ellipse cx="112" cy="146" rx="13" ry="5.5" transform="rotate(-18 112 146)" />
                <ellipse cx="226" cy="94" rx="12" ry="5" transform="rotate(10 226 94)" />
                <ellipse cx="304" cy="150" rx="13" ry="5.5" transform="rotate(24 304 150)" />
                <ellipse cx="196" cy="214" rx="14" ry="5.5" transform="rotate(-6 196 214)" />
                <ellipse cx="282" cy="224" rx="9" ry="4" transform="rotate(16 282 224)" />
              </g>
              <g
                fill="none"
                stroke="#E6BE88"
                strokeWidth="2.5"
                strokeLinecap="round"
                opacity="0.6"
              >
                <path d="M100 153 Q113 158 125 148" />
                <path d="M215 100 Q227 105 238 99" />
                <path d="M292 151 Q302 162 315 160" />
                <path d="M183 221 Q197 225 210 219" />
              </g>
              <ellipse
                cx="136"
                cy="86"
                rx="44"
                ry="16"
                fill="#FFE9C4"
                opacity="0.34"
                transform="rotate(-24 136 86)"
              />
            </g>
          )}
          {isRolling && (
            <path d={band(u, Math.min(1.1, rollEdge + 0.09))} fill="#3A2415" opacity="0.3" />
          )}
        </g>

        {isRolling && <path d={band(u, rollEdge)} fill={ref('roll')} />}
        {!done && (
          <g
            transform={`translate(${(CX + u * RX).toFixed(1)} 128) rotate(${(-52 - u * 14).toFixed(1)})`}
          >
            <path
              d="M0 -32 C28 -32 34 -13 50 0 C34 13 28 32 0 32"
              fill="none"
              stroke={ref('steel')}
              strokeWidth="7"
              strokeLinecap="round"
            />
            <rect x="-5" y="-35" width="10" height="70" rx="4" fill="#DDD8CC" />
            <rect x="-1" y="-28" width="2.5" height="56" rx="1" fill="#6F6858" />
            <rect x="46" y="-12" width="88" height="24" rx="12" fill="#3A2415" />
            <rect x="56" y="-7" width="62" height="5" rx="2.5" fill="#8A5A33" />
            <circle cx="122" cy="0" r="4" fill="#FCF5E3" />
          </g>
        )}
      </g>

      {curls && (
        <>
          <path d={curls} fill="none" stroke="#8A5A33" strokeWidth="12" strokeLinecap="round" />
          <path
            d={curls}
            fill="none"
            stroke="#F2D89C"
            strokeWidth="5.5"
            strokeLinecap="round"
            transform="translate(0 2.5)"
          />
        </>
      )}
    </svg>
  );
}
