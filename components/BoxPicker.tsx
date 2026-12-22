"use client";

import { useState } from "react";

type Props = {
  count: number;
  onChoose: () => void; // 상자를 누른 순간 (여기서 음악을 틀어야 브라우저가 소리를 허락합니다)
  onPick: () => void; // 흔들림이 끝나면 부릅니다
  onBack: () => void;
  note?: string;
};

const SHAKE_MS = 1400;

export default function BoxPicker({ count, onChoose, onPick, onBack, note }: Props) {
  const [chosen, setChosen] = useState<number | null>(null);

  function choose(i: number) {
    if (chosen !== null) return;
    setChosen(i);
    onChoose();
    window.setTimeout(onPick, SHAKE_MS);
  }

  return (
    <section className="panel" aria-labelledby="box-title">
      <div className="panel-head">
        <h2 id="box-title">운명의 상자</h2>
        <p>{chosen === null ? "하나만 고르세요. 무르기 없음." : "두구두구두구두구…"}</p>
      </div>
      {note && <p className="note">{note}</p>}

      <ul className={`boxes count-${count}`}>
        {Array.from({ length: count }, (_, i) => (
          <li key={i}>
            <button
              type="button"
              className={`box${chosen === i ? " shaking" : ""}${chosen !== null && chosen !== i ? " faded" : ""}`}
              onClick={() => choose(i)}
              disabled={chosen !== null && chosen !== i}
              aria-label={`${i + 1}번 상자 열기`}
            >
              <span className="box-lid" aria-hidden="true" />
              <span className="box-body" aria-hidden="true">
                <span className="box-q">?</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="panel-foot">
        <button type="button" className="btn ghost" onClick={onBack} disabled={chosen !== null}>
          얼굴 바꾸러 가기
        </button>
      </div>
    </section>
  );
}
