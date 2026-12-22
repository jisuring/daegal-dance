"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import FaceSetup, { type Friend } from "./FaceSetup";
import DanceStage3D, { MOVES } from "./DanceStage3D";
import { BEAT, Music } from "@/lib/music";

type Screen = "setup" | "dance";

// 친구 순서대로 입는 셔츠 색
const SHIRTS = ["#ff5fa8", "#ffe14a", "#43d6a1", "#7ec8ff", "#ff9a3c", "#c79bff"];

const randomMove = () => Math.floor(Math.random() * MOVES.length);

export default function DanceApp() {
  const [screen, setScreen] = useState<Screen>("setup");
  const [friends, setFriends] = useState<Friend[]>([]);
  const [together, setTogether] = useState(true); // true: 다 같이 같은 춤, false: 각자 막춤
  const [moves, setMoves] = useState<number[]>([]);
  const [offset, setOffset] = useState(0);
  const [muted, setMuted] = useState(false);
  const music = useRef<Music | null>(null);

  useEffect(() => () => music.current?.stop(), []);

  const dancers = useMemo(
    () => friends.map((f, i) => ({ id: f.id, face: f.face, headColor: f.headColor, shirt: SHIRTS[i % SHIRTS.length] })),
    [friends],
  );

  // "다 같이 춤추기"를 누른 순간 음악을 틀어야 브라우저가 소리를 허락합니다
  async function startDance() {
    if (!music.current) music.current = new Music();
    music.current.setMuted(muted);
    const at = performance.now();
    const firstBeat = await music.current.play();
    const elapsed = (performance.now() - at) / 1000;
    // 춤의 첫 동작이 음악의 다음 박에 떨어지게 합니다
    setOffset((((firstBeat - elapsed) % BEAT) + BEAT) % BEAT);
    const m = randomMove();
    setMoves(friends.map(() => (together ? m : randomMove())));
    setScreen("dance");
  }

  function changeMove() {
    if (together) {
      const next = ((moves[0] ?? 0) + 1) % MOVES.length;
      setMoves(friends.map(() => next));
    } else {
      setMoves(friends.map(() => randomMove()));
    }
  }

  function toggleTogether() {
    const t = !together;
    setTogether(t);
    if (t) {
      const m = moves[0] ?? 0;
      setMoves(friends.map(() => m));
    } else {
      setMoves(friends.map(() => randomMove()));
    }
  }

  function toggleMute() {
    const m = !muted;
    setMuted(m);
    music.current?.setMuted(m);
  }

  function backToSetup() {
    music.current?.stop();
    setScreen("setup");
  }

  return (
    <main className="app">
      <header className="title">
        <h1>
          <span>대갈장군</span>
          <span>단체 댄스</span>
        </h1>
        <p>친구 얼굴을 최대 6명까지 넣으면, 다 같이 무대에 올라 춤춥니다. 거부권 없음.</p>
      </header>

      {screen === "setup" && <FaceSetup friends={friends} setFriends={setFriends} onNext={startDance} />}

      {screen === "dance" && (
        <section className="stage" aria-labelledby="stage-title">
          <h2 id="stage-title" className="winner">
            다 같이 춤춰!
          </h2>
          <p className="move-name">
            {together ? `오늘의 춤: ${MOVES[moves[0] ?? 0]}` : "각자 막춤 중"}
          </p>

          <div className="theater">
            <DanceStage3D dancers={dancers} moves={moves} offset={offset} />
          </div>
          <p className="cast">출연: {friends.map((f) => f.name).join(", ")}</p>

          <div className="stage-actions">
            <button type="button" className="btn big" onClick={changeMove}>
              춤 바꾸기
            </button>
            {friends.length > 1 && (
              <button type="button" className="btn" onClick={toggleTogether} aria-pressed={!together}>
                {together ? "각자 막춤" : "다 같이 맞춰 추기"}
              </button>
            )}
            <button type="button" className="btn ghost" onClick={toggleMute} aria-pressed={muted}>
              {muted ? "소리 켜기" : "소리 끄기"}
            </button>
            <button type="button" className="btn ghost" onClick={backToSetup}>
              친구 바꾸러 가기
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
