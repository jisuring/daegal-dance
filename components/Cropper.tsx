"use client";

import { useEffect, useRef, useState } from "react";

// 사진을 끌어서 옮기고 크기를 조절해 동그란 얼굴로 잘라 주는 창.
// 사진은 이 브라우저 안에서만 처리되고 어디에도 올라가지 않습니다.

const VIEW = 280; // 화면에 보이는 동그라미 지름(px)
const OUT = 512; // 저장할 얼굴 이미지 크기(px)

type Props = {
  src: string;
  onDone: (face: string) => void;
  onCancel: () => void;
};

export default function Cropper({ src, onDone, onCancel }: Props) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  useEffect(() => {
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = src;
  }, [src]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  // 사진의 짧은 변이 동그라미를 꽉 채우는 크기를 1배로 봅니다.
  const base = img ? VIEW / Math.min(img.width, img.height) : 1;
  const scale = base * zoom;
  const w = img ? img.width * scale : 0;
  const h = img ? img.height * scale : 0;

  function onPointerDown(e: React.PointerEvent) {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag.current) return;
    setPos({
      x: drag.current.px + e.clientX - drag.current.x,
      y: drag.current.py + e.clientY - drag.current.y,
    });
  }
  function onPointerUp() {
    drag.current = null;
  }
  function onWheel(e: React.WheelEvent) {
    setZoom((z) => Math.min(5, Math.max(0.5, z - e.deltaY * 0.0015)));
  }
  function onKeyMove(e: React.KeyboardEvent) {
    const step = e.shiftKey ? 20 : 5;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const m = moves[e.key];
    if (m) {
      e.preventDefault();
      setPos((p) => ({ x: p.x + m[0], y: p.y + m[1] }));
    }
  }

  function save() {
    if (!img) return;
    const c = document.createElement("canvas");
    c.width = OUT;
    c.height = OUT;
    const ctx = c.getContext("2d")!;
    const k = OUT / VIEW;
    ctx.beginPath();
    ctx.arc(OUT / 2, OUT / 2, OUT / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(
      img,
      (VIEW / 2 - w / 2 + pos.x) * k,
      (VIEW / 2 - h / 2 + pos.y) * k,
      w * k,
      h * k,
    );
    onDone(c.toDataURL("image/png"));
  }

  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="crop-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="crop-title">얼굴을 동그라미에 맞춰 주세요</h2>
        <p className="hint">끌어서 옮기고, 아래 막대로 크기를 바꿔요. 삐뚤어져도 웃기니까 괜찮아요.</p>
        <div
          className="crop-view"
          style={{ width: VIEW, height: VIEW }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
          onKeyDown={onKeyMove}
          tabIndex={0}
          aria-label="얼굴 위치. 화살표 키로 옮길 수 있어요"
        >
          {img && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt=""
              draggable={false}
              style={{
                width: w,
                height: h,
                transform: `translate(${VIEW / 2 - w / 2 + pos.x}px, ${VIEW / 2 - h / 2 + pos.y}px)`,
              }}
            />
          )}
        </div>
        <label className="zoom">
          <span>크기</span>
          <input
            type="range"
            min={0.5}
            max={5}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onCancel}>
            취소
          </button>
          <button type="button" className="btn" onClick={save} disabled={!img}>
            이 얼굴로 하기
          </button>
        </div>
      </div>
    </div>
  );
}
