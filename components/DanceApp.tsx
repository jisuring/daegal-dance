"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import FaceSetup, { type Friend } from "./FaceSetup";
import DanceStage3D, { MOVES, SWEEP, type StageAPI } from "./DanceStage3D";
import { BEAT, Music } from "@/lib/music";

type Screen = "setup" | "dance";

// 친구 순서대로 입는 셔츠 색
const SHIRTS = ["#ff5fa8", "#ffe14a", "#43d6a1", "#7ec8ff", "#ff9a3c", "#c79bff"];
const RECORD_SECONDS = 10;

const randomMove = () => Math.floor(Math.random() * MOVES.length);

type Video = { url: string; file: File };

export default function DanceApp() {
  const [screen, setScreen] = useState<Screen>("setup");
  const [friends, setFriends] = useState<Friend[]>([]);
  const [together, setTogether] = useState(true); // true: 다 같이 같은 춤, false: 각자 막춤
  const [moves, setMoves] = useState<number[]>([]);
  const [offset, setOffset] = useState(0);
  const [muted, setMuted] = useState(false);
  const [show, setShow] = useState(0); // 공연 회차 (커튼을 다시 열 때마다 +1)
  const [centerId, setCenterId] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [finale, setFinale] = useState(false);
  const [recLeft, setRecLeft] = useState<number | null>(null); // 녹화 남은 초
  const [video, setVideo] = useState<Video | null>(null);
  const [message, setMessage] = useState("");
  const [bdayOpen, setBdayOpen] = useState(false); // 생일 축하 입력칸 열림
  const [bdayText, setBdayText] = useState("옥이오빠 생일 축하 ㅋㅋ");
  const [banner, setBanner] = useState<{ text: string; id: number } | null>(null);

  const music = useRef<Music | null>(null);
  const stage = useRef<StageAPI | null>(null);
  const revealTimer = useRef<number | null>(null);

  useEffect(
    () => () => {
      music.current?.stop();
      if (revealTimer.current) window.clearTimeout(revealTimer.current);
    },
    [],
  );

  // 영상 미리보기 주소는 다 쓰면 정리합니다
  useEffect(() => () => {
    if (video) URL.revokeObjectURL(video.url);
  }, [video]);

  const dancers = useMemo(
    () =>
      friends.map((f, i) => ({
        id: f.id,
        name: f.name,
        face: f.face,
        headColor: f.headColor,
        accessory: f.accessory,
        shirt: SHIRTS[i % SHIRTS.length],
      })),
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
    setCenterId(null);
    setHighlightId(null);
    setFinale(false);
    setMessage("");
    setBanner(null);
    setShow((s) => s + 1);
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
    const m = moves[0] ?? 0;
    setMoves(friends.map(() => (t ? m : randomMove())));
  }

  function pickCenter() {
    if (revealTimer.current) window.clearTimeout(revealTimer.current);
    if (centerId) {
      // 다시 다 같이
      setCenterId(null);
      setHighlightId(null);
      return;
    }
    const pool = friends.filter((f) => f.id !== highlightId);
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? friends[0];
    setCenterId(chosen.id);
    setHighlightId(null);
    revealTimer.current = window.setTimeout(() => setHighlightId(chosen.id), SWEEP * 1000);
  }

  function doFinale() {
    setFinale(true);
    setCenterId(null);
    setHighlightId(null);
    music.current?.fadeOut(3);
  }

  // 빵빠레와 함께 축하 문구 띄우기
  function celebrate(e: React.FormEvent) {
    e.preventDefault();
    const text = bdayText.trim() || "생일 축하해!";
    setBanner({ text, id: Date.now() });
    music.current?.fanfare();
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

  async function record() {
    if (!stage.current || recLeft !== null) return;
    setMessage("");
    try {
      const blob = await stage.current.record(RECORD_SECONDS, music.current?.recordStream() ?? null, setRecLeft);
      const ext = blob.type.includes("mp4") ? "mp4" : "webm";
      const file = new File([blob], `daegal-dance.${ext}`, { type: blob.type });
      setVideo({ url: URL.createObjectURL(file), file });
    } catch {
      setMessage("이 브라우저에서는 영상 저장이 안 돼요. 크롬이나 사파리 최신 버전에서 다시 해 보세요.");
    } finally {
      setRecLeft(null);
    }
  }

  async function shareVideo() {
    if (!video) return;
    try {
      await navigator.share({ files: [video.file], title: "대갈장군 단체 댄스" });
    } catch {
      // 공유 창을 닫은 경우는 그냥 둡니다
    }
  }
  const canShare =
    !!video && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [video.file] });

  const beatClock = () => music.current?.beatPosition() ?? null;

  const recording = recLeft !== null;
  const label = finale
    ? "피날레!"
    : centerId
      ? highlightId
        ? `센터: ${friends.find((f) => f.id === highlightId)?.name}`
        : "누가 센터일까…"
      : together
        ? `오늘의 춤: ${MOVES[moves[0] ?? 0]}`
        : "각자 막춤 중";

  return (
    <main className="app">
      <header className="title">
        <h1>
          <span>대갈장군</span>
          <span>선자 부하들의 댄스 타임</span>
        </h1>
        <p>친구 얼굴을 최대 6명까지 넣으면, 다 같이 무대에 올라 춤춥니다. 거부권 없음.</p>
      </header>

      {screen === "setup" && <FaceSetup friends={friends} setFriends={setFriends} onNext={startDance} />}

      {screen === "dance" && (
        <section className="stage" aria-labelledby="stage-title">
          <h2 id="stage-title" className="winner">
            다 같이 춤춰!
          </h2>
          <p className="move-name" aria-live="polite">
            {label}
          </p>

          <div className="theater">
            <DanceStage3D
              dancers={dancers}
              moves={moves}
              offset={offset}
              centerId={centerId}
              highlightId={highlightId}
              clock={beatClock}
              banner={banner}
              finale={finale}
              apiRef={stage}
            />
            <div key={show} className="curtain" aria-hidden="true">
              <span className="curtain-l" />
              <span className="curtain-r" />
            </div>
            {banner && (
              <div key={banner.id} className="bday-banner" role="status">
                <div className="scroll">
                  <span className="scroll-paper">{banner.text}</span>
                  <span className="roller roller-l" aria-hidden="true" />
                  <span className="roller roller-r" aria-hidden="true" />
                </div>
              </div>
            )}
            {recording && (
              <p className="rec-badge" role="status">
                <span className="rec-dot" aria-hidden="true" /> 녹화 중 {recLeft}초
              </p>
            )}
          </div>

          <div className="stage-actions">
            {finale ? (
              <button type="button" className="btn big" onClick={startDance}>
                앙코르
              </button>
            ) : (
              <>
                <button type="button" className="btn big" onClick={changeMove} disabled={!!centerId}>
                  춤 바꾸기
                </button>
                {friends.length > 1 && (
                  <button type="button" className="btn" onClick={pickCenter} aria-pressed={!!centerId}>
                    {centerId ? "다시 다 같이" : "센터 뽑기"}
                  </button>
                )}
                {friends.length > 1 && (
                  <button type="button" className="btn" onClick={toggleTogether} disabled={!!centerId}>
                    {together ? "각자 막춤" : "다 같이 맞춰 추기"}
                  </button>
                )}
                <button type="button" className="btn bday" onClick={() => setBdayOpen((o) => !o)} aria-expanded={bdayOpen}>
                  생일 축하
                </button>
                <button type="button" className="btn" onClick={doFinale}>
                  피날레
                </button>
              </>
            )}
            <button type="button" className="btn rec" onClick={record} disabled={recording}>
              {recording ? `녹화 중 ${recLeft}초` : `영상 저장 (${RECORD_SECONDS}초)`}
            </button>
            <button type="button" className="btn ghost" onClick={toggleMute} aria-pressed={muted}>
              {muted ? "소리 켜기" : "소리 끄기"}
            </button>
            <button type="button" className="btn ghost" onClick={backToSetup} disabled={recording}>
              친구 바꾸러 가기
            </button>
          </div>
          {bdayOpen && (
            <form className="bday-form" onSubmit={celebrate}>
              <label htmlFor="bday-text">축하 문구</label>
              <div className="bday-row">
                <input
                  id="bday-text"
                  value={bdayText}
                  maxLength={30}
                  onChange={(e) => setBdayText(e.target.value)}
                  placeholder="예: 옥이오빠 생일 축하 ㅋㅋ"
                />
                <button type="submit" className="btn big">
                  빵빠레!
                </button>
              </div>
              {banner && (
                <button type="button" className="text-link" onClick={() => setBanner(null)}>
                  문구 내리기
                </button>
              )}
            </form>
          )}
          {message && (
            <p className="error light" role="alert">
              {message}
            </p>
          )}
        </section>
      )}

      {video && (
        <div className="modal-backdrop" onClick={() => setVideo(null)}>
          <div
            className="modal video-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="video-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="video-title">영상이 만들어졌어요</h2>
            <video src={video.url} controls playsInline loop className="video-preview" />
            <p className="hint">영상은 이 기기에만 있어요. 내려받거나 공유해야 남아요.</p>
            <div className="modal-actions">
              <a className="btn" href={video.url} download={video.file.name}>
                내려받기
              </a>
              {canShare && (
                <button type="button" className="btn" onClick={shareVideo}>
                  공유하기
                </button>
              )}
              <button type="button" className="btn ghost" onClick={() => setVideo(null)}>
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
