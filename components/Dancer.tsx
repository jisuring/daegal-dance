import type { CSSProperties } from "react";
import { BEAT } from "@/lib/music";

// 대갈장군 캐릭터. 머리는 친구 얼굴, 몸은 아주 작게.
// 춤 동작은 globals.css 의 .move-0 ~ .move-2 에 있습니다.

export const MOVES = ["뽕짝 도리도리", "팔 프로펠러", "게걸음 쿵짝"];

type Props = { face: string; move: number; shirt?: string; dancing?: boolean; offset?: number };

export default function Dancer({ face, move, shirt = "#ff5fa8", dancing = true, offset = 0 }: Props) {
  const style = { "--beat": `${BEAT}s`, "--shirt": shirt, "--offset": `${offset}s` } as CSSProperties;
  return (
    <div className={`dancer move-${move}${dancing ? "" : " paused"}`} style={style}>
      <div className="dancer-inner">
        <div className="head">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={face} alt="" draggable={false} />
        </div>
        <svg className="body" viewBox="0 0 200 220" aria-hidden="true">
          <g className="leg leg-l">
            <path d="M84 120 L78 190" />
            <ellipse cx="70" cy="196" rx="20" ry="11" className="shoe" />
          </g>
          <g className="leg leg-r">
            <path d="M116 120 L122 190" />
            <ellipse cx="130" cy="196" rx="20" ry="11" className="shoe" />
          </g>
          <g className="arm arm-l">
            <path d="M66 42 L12 92" />
            <circle cx="10" cy="94" r="11" className="hand" />
          </g>
          <g className="arm arm-r">
            <path d="M134 42 L188 92" />
            <circle cx="190" cy="94" r="11" className="hand" />
          </g>
          <g className="torso">
            <rect x="60" y="22" width="80" height="104" rx="26" className="shirt" />
            <path d="M84 22 L100 46 L116 22" className="collar" />
            <circle cx="100" cy="66" r="4" className="button" />
            <circle cx="100" cy="88" r="4" className="button" />
          </g>
        </svg>
      </div>
      <div className="shadow" />
    </div>
  );
}
