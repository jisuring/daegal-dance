"use client";

import { useRef, useState } from "react";
import Cropper from "./Cropper";
import { makeSampleFaces } from "@/lib/sampleFaces";
import { ACCESSORIES, type Accessory } from "./DanceStage3D";

export type Friend = {
  id: string;
  name: string;
  face: string;
  raw: string;
  headColor: string;
  accessory: Accessory;
};

// 머리통 색 견본. 맨 앞이 기본값(살색)입니다.
export const HEAD_COLORS = [
  { name: "살색", value: "#f3c39b" },
  { name: "외계인 초록", value: "#7ee35b" },
  { name: "스머프 파랑", value: "#5aa9ff" },
  { name: "가지 보라", value: "#9b5de5" },
  { name: "황금", value: "#ffc93c" },
  { name: "딸기 우유", value: "#ff8fc7" },
];

export const MAX_FRIENDS = 6;

type Props = {
  friends: Friend[];
  setFriends: (f: Friend[]) => void;
  onNext: () => void;
};

export default function FaceSetup({ friends, setFriends, onNext }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  // 자르는 중인 사진: 새로 넣는 사진이면 id 없음, 다시 자르기면 그 친구 id
  const [cropping, setCropping] = useState<{ raw: string; id?: string } | null>(null);
  const [error, setError] = useState("");

  function pickFile() {
    setError("");
    fileRef.current?.click();
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("사진 파일만 넣을 수 있어요. JPG나 PNG로 골라 주세요.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setCropping({ raw: String(reader.result) });
    reader.readAsDataURL(file);
  }

  function onCropped(face: string) {
    if (!cropping) return;
    if (cropping.id) {
      setFriends(friends.map((f) => (f.id === cropping.id ? { ...f, face } : f)));
    } else {
      setFriends([
        ...friends,
        {
          id: crypto.randomUUID(),
          name: `친구 ${friends.length + 1}`,
          face,
          raw: cropping.raw,
          headColor: HEAD_COLORS[0].value,
          accessory: "none",
        },
      ]);
    }
    setCropping(null);
  }

  function useSamples() {
    const faces = makeSampleFaces();
    const names = ["김대갈", "박짱구", "이머리", "최두통", "정이마", "한뚝배기"];
    setFriends(
      faces.map((face, i) => ({
        id: crypto.randomUUID(),
        name: names[i],
        face,
        raw: face,
        headColor: HEAD_COLORS[i % HEAD_COLORS.length].value,
        accessory: ACCESSORIES[i % ACCESSORIES.length].id,
      })),
    );
  }

  function setColor(id: string, headColor: string) {
    setFriends(friends.map((x) => (x.id === id ? { ...x, headColor } : x)));
  }
  function setAccessory(id: string, accessory: Accessory) {
    setFriends(friends.map((x) => (x.id === id ? { ...x, accessory } : x)));
  }

  const slots = Array.from({ length: MAX_FRIENDS }, (_, i) => friends[i]);

  return (
    <section className="panel" aria-labelledby="setup-title">
      <div className="panel-head">
        <h2 id="setup-title">오늘의 희생자 등록</h2>
        <p>최대 {MAX_FRIENDS}명. 사진은 이 브라우저 밖으로 나가지 않아요.</p>
      </div>

      <ul className="slots">
        {slots.map((f, i) =>
          f ? (
            <li key={f.id} className="slot filled">
              <div className="slot-head" style={{ background: f.headColor }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.face} alt={`${f.name} 얼굴`} className="slot-face" />
              </div>
              <input
                className="slot-name"
                value={f.name}
                maxLength={10}
                aria-label={`${i + 1}번 친구 이름`}
                onChange={(e) =>
                  setFriends(friends.map((x) => (x.id === f.id ? { ...x, name: e.target.value } : x)))
                }
              />
              <fieldset className="slot-colors">
                <legend>머리통 색</legend>
                {HEAD_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    className="swatch"
                    style={{ background: c.value }}
                    aria-label={c.name}
                    aria-pressed={f.headColor === c.value}
                    onClick={() => setColor(f.id, c.value)}
                  />
                ))}
                <label className="swatch custom" title="직접 고르기">
                  <span className="sr-only">직접 고르기</span>
                  <input type="color" value={f.headColor} onChange={(e) => setColor(f.id, e.target.value)} />
                </label>
              </fieldset>
              <label className="slot-acc">
                <span>소품</span>
                <select value={f.accessory} onChange={(e) => setAccessory(f.id, e.target.value as Accessory)}>
                  {ACCESSORIES.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="slot-actions">
                <button type="button" onClick={() => setCropping({ raw: f.raw, id: f.id })}>
                  다시 자르기
                </button>
                <button type="button" onClick={() => setFriends(friends.filter((x) => x.id !== f.id))}>
                  빼기
                </button>
              </div>
            </li>
          ) : (
            <li key={`empty-${i}`} className="slot">
              <button
                type="button"
                className="slot-add"
                onClick={pickFile}
                disabled={i !== friends.length}
                aria-label={`${i + 1}번 자리에 얼굴 넣기`}
              >
                <span className="plus" aria-hidden="true">+</span>
                <span>얼굴 넣기</span>
              </button>
            </li>
          ),
        )}
      </ul>

      <input ref={fileRef} type="file" accept="image/*" hidden onChange={onFile} />
      {error && <p className="error" role="alert">{error}</p>}

      <div className="panel-foot">
        <button type="button" className="btn ghost" onClick={useSamples}>
          예시 얼굴로 해보기
        </button>
        <button type="button" className="btn big" onClick={onNext} disabled={friends.length === 0}>
          다 같이 춤추기
        </button>
      </div>
      {friends.length === 0 && <p className="hint center">얼굴을 한 명 이상 넣어야 무대에 올릴 수 있어요.</p>}

      {cropping && (
        <Cropper src={cropping.raw} onDone={onCropped} onCancel={() => setCropping(null)} />
      )}
    </section>
  );
}
