// 친구 사진 없이 바로 해볼 수 있게, 캔버스로 그린 예시 얼굴을 만듭니다.

const LOOKS = [
  { skin: "#f6c9a0", bg: "#ff5fa8", mouth: "o", brow: "up" },
  { skin: "#e8b48a", bg: "#ffe14a", mouth: "grin", brow: "flat" },
  { skin: "#c98d63", bg: "#43d6a1", mouth: "tongue", brow: "angry" },
  { skin: "#fbd7b5", bg: "#7ec8ff", mouth: "o", brow: "angry" },
  { skin: "#a8714d", bg: "#ff9a3c", mouth: "grin", brow: "up" },
  { skin: "#f1bd94", bg: "#c79bff", mouth: "tongue", brow: "flat" },
];

export function makeSampleFaces(): string[] {
  return LOOKS.map((look, i) => {
    const S = 512;
    const c = document.createElement("canvas");
    c.width = S;
    c.height = S;
    const x = c.getContext("2d")!;
    x.beginPath();
    x.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2);
    x.clip();
    x.fillStyle = look.bg;
    x.fillRect(0, 0, S, S);

    // 얼굴
    x.fillStyle = look.skin;
    x.beginPath();
    x.ellipse(256, 280, 190, 215, 0, 0, Math.PI * 2);
    x.fill();

    // 머리카락 (번호마다 다르게)
    x.fillStyle = "#1e1b18";
    if (i % 3 === 0) {
      for (let k = 0; k < 9; k++) {
        x.beginPath();
        x.moveTo(110 + k * 36, 130);
        x.lineTo(128 + k * 36, 30 + (k % 2) * 30);
        x.lineTo(146 + k * 36, 130);
        x.fill();
      }
    } else if (i % 3 === 1) {
      x.beginPath();
      x.ellipse(256, 110, 200, 80, 0, Math.PI, 0);
      x.fill();
    } else {
      x.beginPath();
      x.arc(256, 70, 40, 0, Math.PI * 2);
      x.fill();
    }

    // 눈
    x.fillStyle = "#fff";
    [178, 334].forEach((ex) => {
      x.beginPath();
      x.arc(ex, 250, 42, 0, Math.PI * 2);
      x.fill();
    });
    x.fillStyle = "#111";
    [190, 322].forEach((ex) => {
      x.beginPath();
      x.arc(ex, 258, 18, 0, Math.PI * 2);
      x.fill();
    });

    // 눈썹
    x.strokeStyle = "#111";
    x.lineWidth = 14;
    x.lineCap = "round";
    const tilt = look.brow === "angry" ? 22 : look.brow === "up" ? -22 : 0;
    x.beginPath();
    x.moveTo(140, 190 - tilt);
    x.lineTo(215, 190 + tilt);
    x.moveTo(297, 190 + tilt);
    x.lineTo(372, 190 - tilt);
    x.stroke();

    // 입
    x.fillStyle = "#5a1a1a";
    x.beginPath();
    if (look.mouth === "o") {
      x.ellipse(256, 390, 48, 62, 0, 0, Math.PI * 2);
      x.fill();
    } else if (look.mouth === "grin") {
      x.arc(256, 360, 100, 0.1 * Math.PI, 0.9 * Math.PI);
      x.closePath();
      x.fill();
      x.fillStyle = "#fff";
      x.fillRect(185, 372, 142, 22);
    } else {
      x.arc(256, 370, 80, 0, Math.PI);
      x.closePath();
      x.fill();
      x.fillStyle = "#ff6b81";
      x.beginPath();
      x.ellipse(256, 430, 38, 34, 0, 0, Math.PI * 2);
      x.fill();
    }

    // 볼터치
    x.fillStyle = "rgba(255, 90, 110, 0.35)";
    [130, 382].forEach((cx) => {
      x.beginPath();
      x.ellipse(cx, 340, 34, 22, 0, 0, Math.PI * 2);
      x.fill();
    });

    return c.toDataURL("image/png");
  });
}
