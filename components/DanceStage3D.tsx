"use client";

import { useEffect, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import { BEAT } from "@/lib/music";
import Dancer from "./Dancer";

// 무대 위에 친구들을 세우고 다 같이 춤추게 합니다.
// 캐릭터: 큰 공 머리에 친구 얼굴, 콩알 몸통, 흐느적거리는 국수 팔다리, 머리 위 소품.
// 배경(무대 이미지)은 CSS로 깔고, 이 캔버스는 투명하게 그려서 캐릭터와 그림자만 얹습니다.
// 영상 저장 때는 배경, 캐릭터, 이름표를 한 장면으로 합쳐서 녹화합니다.

export const MOVES = ["뽕짝 도리도리", "팔 프로펠러", "게걸음 쿵짝", "빙글빙글 회오리"];

export const ACCESSORIES = [
  { id: "none", name: "없음" },
  { id: "partyhat", name: "고깔모자" },
  { id: "crown", name: "왕관" },
  { id: "afro", name: "아프로 머리" },
  { id: "shades", name: "선글라스" },
] as const;
export type Accessory = (typeof ACCESSORIES)[number]["id"];

export type StageDancer = {
  id: string;
  name: string;
  face: string;
  headColor: string;
  shirt: string;
  accessory: Accessory;
};

// 바깥(DanceApp)에서 부를 수 있는 기능
export type StageAPI = {
  record: (seconds: number, audio: MediaStream | null, onTick?: (left: number) => void) => Promise<Blob>;
  confetti: () => void;
};

type Props = {
  dancers: StageDancer[];
  moves: number[]; // 친구마다 출 춤 번호 (dancers 와 같은 순서)
  offset?: number; // 첫 박까지 기다릴 시간(초)
  centerId?: string | null; // 센터로 뽑힌 친구 (없으면 null)
  finale?: boolean; // 피날레 포즈
  highlightId?: string | null; // 이름표를 강조할 친구 (센터 발표 후)
  clock?: () => number | null; // 음악의 실제 박 위치 (없으면 시계로 계산)
  banner?: { text: string; id: number } | null; // 생일 축하 문구 (영상에도 들어갑니다)
  apiRef?: MutableRefObject<StageAPI | null>;
};

const SKIN = "#f3c39b";
const PANTS = "#2c3150";
const SHOE = "#ffffff";
const SOLE = "#e63946";

// 몸 치수 (단위: 머리 반지름 = 1)
const ARM = 0.62; // 팔 한 마디 길이 (위팔, 아래팔)
const LEG = 0.6; // 다리 한 마디 길이 (허벅지, 정강이)
const LIMB_R = 0.065; // 팔다리 굵기
const SPACING = 2.5; // 친구 사이 간격
const HIP_Y = LEG * 2 + 0.2;

export const SWEEP = 2.6; // 센터 뽑기 때 조명이 훑고 다니는 시간(초)

const ease = (x: number) => x * x * (3 - 2 * x); // 부드럽게 시작하고 멈추기
const snap = (b: number) => Math.floor(b) + ease(Math.min(1, (b % 1) * 4)); // 박마다 딱딱 끊기
const mix = (a: number, b: number, f: number) => a + (b - a) * f;
const TAU = Math.PI * 2;

// 세로 화면에서 4명 이상이면 두 줄로 세웁니다. 뒷줄은 나무 상자(RISER) 위에 서고, 앞줄과 엇갈려서 얼굴이 다 보이게.
const RISER = 2.5; // 뒷줄이 밟고 올라선 나무 상자 높이
const BACK_Z = -1.9;
function layout(n: number, portrait: boolean) {
  if (!portrait || n <= 3) {
    const half = ((n - 1) * SPACING) / 2;
    return Array.from({ length: n }, (_, i) => ({ x: i * SPACING - half, y: 0, z: 0 }));
  }
  const front = Math.ceil(n / 2);
  const back = n - front;
  const sp = 2.3;
  const shift = front === back ? sp / 4 : 0; // 같은 수면 반 칸씩 엇갈리기
  const spots: { x: number; y: number; z: number }[] = [];
  for (let i = 0; i < back; i++) spots.push({ x: (i - (back - 1) / 2) * sp + shift, y: RISER, z: BACK_Z });
  for (let i = 0; i < front; i++) spots.push({ x: (i - (front - 1) / 2) * sp - shift, y: 0, z: 0.7 });
  return spots;
}

function pickMime() {
  // 휴대폰과 메신저에서 잘 열리는 H.264 MP4를 먼저 고르고, 안 되면 WebM으로 저장합니다
  const types = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4;codecs=avc1,mp4a",
    "video/mp4;codecs=avc1",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm",
  ];
  if (typeof MediaRecorder === "undefined") return "";
  return types.find((t) => MediaRecorder.isTypeSupported(t)) ?? "";
}

export default function DanceStage3D({
  dancers,
  moves,
  offset = 0,
  centerId = null,
  finale = false,
  highlightId = null,
  clock,
  banner = null,
  apiRef,
}: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const tagRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const movesRef = useRef(moves);
  const centerRef = useRef<{ id: string; t0: number } | null>(null);
  const finaleRef = useRef<number | null>(null);
  const clockRef = useRef(clock);
  clockRef.current = clock;
  const bannerRef = useRef(banner);
  bannerRef.current = banner;
  const [noWebGL, setNoWebGL] = useState(false);
  const [portrait, setPortrait] = useState(false);

  useEffect(() => {
    movesRef.current = moves;
  }, [moves]);
  useEffect(() => {
    centerRef.current = centerId ? { id: centerId, t0: performance.now() } : null;
  }, [centerId]);
  useEffect(() => {
    finaleRef.current = finale ? performance.now() : null;
  }, [finale]);

  // 친구 목록이나 화면 방향이 바뀔 때만 장면을 새로 만듭니다
  const castKey = dancers.map((d) => `${d.id}:${d.headColor}:${d.accessory}:${d.face.length}`).join("|");

  useEffect(() => {
    const el = mount.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setNoWebGL(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 80);
    const lookAt = new THREE.Vector3(0, 2.0, 0); // resize() 에서 다시 정합니다
    const spots = layout(dancers.length, portrait);
    const rowHalf = Math.max(0, ...spots.map((s) => Math.abs(s.x)));
    const hasRiser = spots.some((s) => s.y > 0);
    let camDist = 9;

    // 무대 크기가 바뀌면 캔버스를 맞추고 카메라 위치를 다시 정합니다.
    // 1) 모두가 가로로 화면에 들어오고  2) 머리 꼭대기가 잘리지 않으며
    // 3) 캐릭터가 서 있는 바닥이 늘 무대 이미지의 나무 바닥 높이(화면 아래쪽)에 오도록.
    const CAM_H = 2.5; // 카메라 높이
    const FLOOR_AT = portrait ? 0.8 : 0.72; // 바닥이 놓일 위치 (화면 가운데=0, 맨 아래=1)
    const HEAD_TOP = 4.5 + (hasRiser ? RISER : 0); // 점프했을 때 머리 꼭대기(+소품) 높이
    function resize() {
      const w = el!.clientWidth;
      const h = el!.clientHeight;
      if (!w || !h) return;
      // 화면 방향이 바뀌면 줄 배치를 다시 해야 하므로 장면을 새로 만듭니다
      const nowPortrait = w / h < 1;
      if (nowPortrait !== portrait) {
        setPortrait(nowPortrait);
        return;
      }
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const tanH = tanV * camera.aspect;
      let d = Math.max(8, (rowHalf + 2.8) / tanH); // 줄 전체 + 팔 벌린 폭 + 카메라 흔들림 여유
      let look = CAM_H;
      for (let i = 0; i < 40; i++) {
        look = CAM_H - d * Math.tan(Math.atan(CAM_H / d) - Math.atan(FLOOR_AT * tanV));
        if ((HEAD_TOP - look) / (d * tanV) <= 0.9) break;
        d += 0.4;
      }
      camDist = d;
      lookAt.y = look;
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // ---------- 조명 ----------
    const hemi = new THREE.HemisphereLight("#fff4e0", "#5a2a1a", 1.2);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight("#fff1d6", 2.4);
    keyLight.position.set(2, 8, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 1024);
    const sc = keyLight.shadow.camera;
    sc.left = -rowHalf - 3;
    sc.right = rowHalf + 3;
    sc.top = 6;
    sc.bottom = -4;
    scene.add(keyLight);
    const fill = new THREE.DirectionalLight("#ffd7c2", 0.7);
    fill.position.set(-5, 3, 4);
    scene.add(fill);

    // 센터 뽑기용 핀 조명 + 바닥의 밝은 동그라미
    const pin = new THREE.SpotLight("#fff1c9", 0, 22, 0.32, 0.45, 1.2);
    pin.position.set(0, 10, 4);
    pin.castShadow = true;
    pin.shadow.mapSize.set(1024, 1024);
    scene.add(pin, pin.target);
    const poolMat = new THREE.MeshBasicMaterial({
      color: "#fff3c4",
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.01;
    scene.add(pool);

    // 바닥은 투명하고 그림자만 보이게
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.35 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const disposables: { dispose: () => void }[] = [renderer, poolMat, pool.geometry, floor.geometry, floorMat];

    // 뒷줄 친구마다 밟고 올라설 나무 상자
    if (hasRiser) {
      // 상자 무늬(나무판자)를 캔버스로 그려서 입힙니다
      const tex = document.createElement("canvas");
      tex.width = tex.height = 256;
      const g = tex.getContext("2d")!;
      g.fillStyle = "#b07a45";
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = "#6e4523";
      g.lineWidth = 6;
      for (let y = 64; y < 256; y += 64) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(256, y);
        g.stroke();
      }
      g.lineWidth = 22;
      g.strokeRect(11, 11, 234, 234); // 테두리
      g.beginPath();
      g.moveTo(16, 16);
      g.lineTo(240, 240); // 대각선 버팀목
      g.stroke();
      const crateTex = new THREE.CanvasTexture(tex);
      crateTex.colorSpace = THREE.SRGBColorSpace;
      const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.8 });
      const crateGeo = new THREE.BoxGeometry(1.7, RISER, 1.7);
      disposables.push(crateTex, crateMat, crateGeo);
      spots
        .filter((sp) => sp.y > 0)
        .forEach((sp, i) => {
          const crate = new THREE.Mesh(crateGeo, crateMat);
          crate.position.set(sp.x, RISER / 2, sp.z);
          crate.rotation.y = (i % 2 ? 1 : -1) * 0.12; // 살짝 삐뚤게
          crate.castShadow = true;
          crate.receiveShadow = true;
          scene.add(crate);
        });
    }

    // ---------- 장난감 플라스틱 재질 ----------
    const materials = new Map<string, THREE.MeshPhysicalMaterial>();
    function plastic(color: string, rough = 0.38) {
      const k = `${color}:${rough}`;
      let m = materials.get(k);
      if (!m) {
        m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 0.6, clearcoatRoughness: 0.25 });
        materials.set(k, m);
        disposables.push(m);
      }
      return m;
    }
    function part(geo: THREE.BufferGeometry, color: string, rough?: number) {
      const mesh = new THREE.Mesh(geo, plastic(color, rough));
      mesh.castShadow = true;
      disposables.push(geo);
      return mesh;
    }

    // 두 마디 팔다리: 관절 → 한 마디 → 팔꿈치(무릎) → 한 마디 → 손(신발)
    function limb(seg: number, color: string, end: THREE.Object3D) {
      const top = new THREE.Group();
      const upper = part(new THREE.CapsuleGeometry(LIMB_R, seg, 6, 12), color);
      upper.position.y = -seg / 2;
      top.add(upper);
      const joint = new THREE.Group();
      joint.position.y = -seg;
      top.add(joint);
      const lower = part(new THREE.CapsuleGeometry(LIMB_R, seg, 6, 12), color);
      lower.position.y = -seg / 2;
      joint.add(lower);
      end.position.y = -seg - LIMB_R * 0.5;
      joint.add(end);
      return { top, joint };
    }
    function hand() {
      const g = new THREE.SphereGeometry(0.13, 20, 14);
      g.scale(1, 1.15, 0.8);
      return part(g, SKIN);
    }
    function shoe() {
      const group = new THREE.Group();
      const upperGeo = new THREE.SphereGeometry(0.16, 20, 14);
      upperGeo.scale(1, 0.62, 1.55);
      upperGeo.translate(0, 0.02, 0.08);
      group.add(part(upperGeo, SHOE));
      const soleGeo = new THREE.CylinderGeometry(0.15, 0.16, 0.05, 20);
      soleGeo.scale(1, 1, 1.6);
      soleGeo.translate(0, -0.06, 0.08);
      group.add(part(soleGeo, SOLE));
      return group;
    }

    // ---------- 소품 (머리 반지름 1 기준, 머리 중심이 원점) ----------
    function accessory(kind: Accessory, color: string) {
      const g = new THREE.Group();
      if (kind === "partyhat") {
        const hat = new THREE.Group();
        const cone = part(new THREE.ConeGeometry(0.42, 1.05, 28), color);
        cone.position.y = 0.48;
        const pom = part(new THREE.SphereGeometry(0.13, 16, 12), "#ffffff");
        pom.position.y = 1.02;
        hat.add(cone, pom);
        hat.position.set(0.18, 0.86, 0);
        hat.rotation.z = -0.28;
        g.add(hat);
      } else if (kind === "crown") {
        const gold = "#ffc400";
        const crown = new THREE.Group();
        const band = part(new THREE.CylinderGeometry(0.52, 0.56, 0.28, 32, 1, true), gold, 0.25);
        (band.material as THREE.Material).side = THREE.DoubleSide;
        crown.add(band);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU;
          const spike = part(new THREE.ConeGeometry(0.1, 0.28, 10), gold, 0.25);
          spike.position.set(Math.sin(a) * 0.52, 0.27, Math.cos(a) * 0.52);
          const gem = part(new THREE.SphereGeometry(0.05, 10, 8), i % 2 ? "#e63946" : "#3a86ff", 0.2);
          gem.position.set(Math.sin(a) * 0.57, 0, Math.cos(a) * 0.57);
          crown.add(spike, gem);
        }
        crown.position.y = 0.88;
        crown.rotation.z = 0.12;
        g.add(crown);
      } else if (kind === "afro") {
        // 얼굴 앞쪽은 비우고 머리 위와 뒤를 뽀글뽀글 공으로 덮습니다
        let seed = 7;
        const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
        for (let i = 0; i < 46; i++) {
          const theta = rand() * 1.45; // 정수리에서부터의 각도
          const phi = rand() * TAU;
          const dir = new THREE.Vector3(Math.sin(theta) * Math.sin(phi), Math.cos(theta), Math.sin(theta) * Math.cos(phi));
          if (dir.z > 0.45 && dir.y < 0.75) continue; // 얼굴 자리
          const ball = part(new THREE.SphereGeometry(0.3 + rand() * 0.18, 14, 10), "#2a1d17", 0.8);
          ball.position.copy(dir.multiplyScalar(1.02));
          g.add(ball);
        }
      } else if (kind === "shades") {
        // 얼굴 사진의 눈 높이쯤에 씌웁니다 (사진을 자른 위치에 따라 살짝 어긋나는 게 포인트)
        const y = 0.2;
        [-0.31, 0.31].forEach((x) => {
          const geo = new THREE.CylinderGeometry(0.27, 0.27, 0.07, 28);
          geo.rotateX(Math.PI / 2);
          const lens = part(geo, "#111111", 0.1);
          lens.position.set(x, y, Math.sqrt(1 - x * x - y * y) + 0.03);
          lens.lookAt(lens.position.clone().multiplyScalar(2));
          g.add(lens);
        });
        const bridge = part(new THREE.BoxGeometry(0.2, 0.05, 0.05), "#111111", 0.1);
        bridge.position.set(0, 0.24, 0.99);
        g.add(bridge);
      }
      return g;
    }

    // ---------- 캐릭터 한 명 만들기 ----------
    function makeCharacter(d: StageDancer, spot: { x: number; y: number; z: number }, i: number) {
      const root = new THREE.Group();
      root.position.set(spot.x, spot.y, spot.z);
      scene.add(root);
      const hips = new THREE.Group();
      hips.position.y = HIP_Y;
      root.add(hips);

      const torso = part(new THREE.CapsuleGeometry(0.27, 0.3, 8, 18), d.shirt);
      torso.position.y = 0.28;
      hips.add(torso);
      const shorts = part(new THREE.CylinderGeometry(0.29, 0.3, 0.2, 20), PANTS);
      shorts.position.y = 0.02;
      hips.add(shorts);

      const armL = limb(ARM, SKIN, hand());
      const armR = limb(ARM, SKIN, hand());
      armL.top.position.set(-0.27, 0.46, 0);
      armR.top.position.set(0.27, 0.46, 0);
      hips.add(armL.top, armR.top);

      const legL = limb(LEG, PANTS, shoe());
      const legR = limb(LEG, PANTS, shoe());
      legL.top.position.set(-0.14, -0.02, 0);
      legR.top.position.set(0.14, -0.02, 0);
      hips.add(legL.top, legR.top);

      const neck = new THREE.Group(); // 머리 흔들기 축
      neck.position.y = 0.64;
      hips.add(neck);
      const headBody = new THREE.Group(); // 젤리처럼 늘었다 줄었다 하는 부분
      headBody.position.y = 0.9;
      neck.add(headBody);
      headBody.add(part(new THREE.SphereGeometry(1, 48, 32), d.headColor)); // 머리통 색

      // 얼굴: 머리 앞쪽을 덮는 둥근 조각에 사진을 입힙니다
      const capW = 2.1; // 얼굴이 덮는 각도(라디안). 키우면 얼굴이 더 넓게 퍼집니다
      const faceGeo = new THREE.SphereGeometry(1.004, 48, 48, Math.PI / 2 - capW / 2, capW, Math.PI / 2 - capW / 2, capW);
      const faceTex = new THREE.TextureLoader().load(d.face);
      faceTex.colorSpace = THREE.SRGBColorSpace;
      faceTex.anisotropy = 4;
      const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, transparent: true, alphaTest: 0.5, roughness: 0.55 });
      headBody.add(new THREE.Mesh(faceGeo, faceMat));
      disposables.push(faceGeo, faceTex, faceMat);

      headBody.add(accessory(d.accessory, d.shirt));

      return { id: d.id, index: i, base: spot, root, hips, neck, headBody, armL, armR, legL, legR, focus: 0 };
    }

    const cast = dancers.map((d, i) => makeCharacter(d, spots[i], i));
    type Char = (typeof cast)[number];

    // ---------- 꽃가루 ----------
    const CONFETTI = 320;
    const confGeo = new THREE.PlaneGeometry(0.11, 0.19);
    const confMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const conf = new THREE.InstancedMesh(confGeo, confMat, CONFETTI);
    conf.frustumCulled = false;
    scene.add(conf);
    disposables.push(confGeo, confMat, conf);
    const palette = ["#ff5fa8", "#ffe14a", "#43d6a1", "#7ec8ff", "#ff9a3c", "#c79bff", "#ffffff"].map(
      (c) => new THREE.Color(c),
    );
    const bits = Array.from({ length: CONFETTI }, (_, i) => {
      conf.setColorAt(i, palette[i % palette.length]);
      return { p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), alive: false };
    });
    const dummy = new THREE.Object3D();
    let nextBit = 0;
    function burst() {
      // 무대 양옆에서 대포처럼 쏘아 올립니다
      for (let k = 0; k < 150; k++) {
        const q = bits[nextBit];
        nextBit = (nextBit + 1) % CONFETTI;
        const side = k % 2 ? 1 : -1;
        q.p.set(side * (rowHalf + 2.6), 0.4, 0.6 + Math.random());
        q.v.set(-side * (1.5 + Math.random() * 3.8), 7 + Math.random() * 4, (Math.random() - 0.5) * 2);
        q.r.set(Math.random() * TAU, Math.random() * TAU, 0);
        q.w.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, 0);
        q.alive = true;
      }
    }
    function updateConfetti(dt: number) {
      for (let i = 0; i < CONFETTI; i++) {
        const q = bits[i];
        if (q.alive) {
          q.v.y -= 7.5 * dt;
          q.v.multiplyScalar(1 - 1.6 * dt); // 공기 저항: 팔랑팔랑 천천히 떨어지기
          q.p.addScaledVector(q.v, dt);
          q.r.x += q.w.x * dt;
          q.r.y += q.w.y * dt;
          if (q.p.y < 0.02) q.alive = false;
        }
        dummy.position.copy(q.p);
        dummy.rotation.copy(q.r);
        dummy.scale.setScalar(q.alive ? 1 : 0);
        dummy.updateMatrix();
        conf.setMatrixAt(i, dummy.matrix);
      }
      conf.instanceMatrix.needsUpdate = true;
      if (conf.instanceColor) conf.instanceColor.needsUpdate = true;
    }

    // ---------- 춤 ----------
    function dance(c: Char, b: number, m: number) {
      const { root, hips, neck, headBody, armL, armR, legL, legR } = c;
      const phase = b % 1;
      const hop = Math.sin(Math.PI * phase); // 0 → 1 → 0, 박마다 한 번 점프
      const land = 1 - hop; // 착지할 때 1
      // 흐느적: 아래 마디가 위 마디보다 살짝 늦게 따라오며 출렁입니다
      const flop = (lag: number, amount: number) => Math.sin(b * Math.PI - lag) * amount;

      root.position.set(c.base.x, c.base.y, c.base.z);
      root.rotation.set(0, 0, 0);
      neck.rotation.set(0, 0, 0);
      for (const l of [armL, armR, legL, legR]) {
        l.top.rotation.set(0, 0, 0);
        l.joint.rotation.set(0, 0, 0);
      }

      // 공통: 통통 튀고, 착지할 때 무릎 굽히며 찌그러지기
      hips.position.y = HIP_Y + hop * 0.28 - land * 0.12;
      const squash = 1 - land * 0.1;
      hips.scale.set(2 - squash, squash, 2 - squash);
      legL.top.rotation.x = -land * 0.35;
      legR.top.rotation.x = -land * 0.35;
      legL.joint.rotation.x = land * 0.7;
      legR.joint.rotation.x = land * 0.7;

      // 젤리 머리: 착지하면 찌그러졌다가 출렁출렁 돌아오고, 4박마다 한 번 쭉 늘어나기
      const jelly = Math.exp(-5 * phase) * Math.cos(12 * phase);
      let sy = 1 - 0.14 * jelly;
      let sxz = 1 + 0.1 * jelly;
      if (Math.floor(b) % 4 === 3) {
        const s = Math.sin(Math.PI * phase);
        sy *= 1 + 0.3 * s;
        sxz *= 1 - 0.08 * s;
      }
      let pop = 1;

      if (m === 0) {
        // 뽕짝 도리도리: 박마다 머리를 좌우로 휙, 긴 팔을 번갈아 하늘로
        const side = Math.cos(Math.PI * snap(b));
        neck.rotation.z = side * 0.4;
        neck.rotation.y = side * 0.3;
        armL.top.rotation.z = side > 0 ? -2.6 : -0.5;
        armR.top.rotation.z = side > 0 ? 0.5 : 2.6;
        armL.joint.rotation.z = flop(0.6, 0.7) - 0.3;
        armR.joint.rotation.z = flop(0.6, 0.7) + 0.3;
      } else if (m === 1) {
        // 팔 프로펠러: 긴 팔이 빙글빙글, 다리는 번갈아 하이킥
        const spin = b * Math.PI;
        armL.top.rotation.x = spin;
        armR.top.rotation.x = -spin;
        armL.top.rotation.z = -1.4;
        armR.top.rotation.z = 1.4;
        armL.joint.rotation.x = flop(0.9, 0.9);
        armR.joint.rotation.x = -flop(0.9, 0.9);
        const kicker = Math.floor(b) % 2 === 0 ? legL : legR;
        kicker.top.rotation.x = -hop * 1.3;
        kicker.joint.rotation.x = 0.2;
        pop = 1 + hop * 0.08;
        neck.rotation.x = -hop * 0.18;
      } else if (m === 2) {
        // 게걸음 쿵짝: 다리 쩍 벌리고 옆으로 왔다 갔다, 팔은 흐느적 브이
        const steps = [-0.5, 0, 0.5, 0];
        const i = Math.floor(b) % 4;
        const from = steps[(i + 3) % 4];
        const to = steps[i];
        root.position.x = c.base.x + from + (to - from) * ease(Math.min(1, phase * 2.5));
        neck.rotation.z = -to * 0.6;
        armL.top.rotation.z = -2.3 + hop * 0.4;
        armR.top.rotation.z = 2.3 - hop * 0.4;
        armL.joint.rotation.z = flop(0.4, 0.8);
        armR.joint.rotation.z = flop(0.4, 0.8);
        legL.top.rotation.z = -0.35 - land * 0.1;
        legR.top.rotation.z = 0.35 + land * 0.1;
        legL.joint.rotation.z = 0.3;
        legR.joint.rotation.z = -0.3;
      } else {
        // 빙글빙글 회오리: 4박에 한 바퀴, 팔은 옆으로 펄럭, 머리는 반대로 흔들
        root.rotation.y = ((b / 4) * TAU) % TAU;
        neck.rotation.z = Math.sin(b * Math.PI) * 0.32;
        neck.rotation.y = -Math.sin(b * Math.PI * 0.5) * 0.45;
        armL.top.rotation.z = -1.55 + Math.sin(b * TAU) * 0.35;
        armR.top.rotation.z = 1.55 - Math.sin(b * TAU) * 0.35;
        armL.joint.rotation.z = flop(1.2, 1.0);
        armR.joint.rotation.z = -flop(1.2, 1.0);
        legL.top.rotation.x += Math.sin(b * Math.PI) * 0.5;
        legR.top.rotation.x -= Math.sin(b * Math.PI) * 0.5;
      }

      // 센터: 무대 가운데 앞으로 나오고 머리가 커지기
      const f = ease(c.focus);
      const big = 1 + 0.65 * f;
      root.position.x -= c.base.x * f;
      root.position.z = c.base.z + (2.3 - c.base.z) * f;
      root.position.y = c.base.y * (1 - f); // 계단에서 내려오기
      headBody.scale.set(sxz * pop * big, sy * pop * big, sxz * pop * big);
      headBody.position.y = 0.9 + (sy * pop * big - 1) * 0.9; // 늘어나도 목에 붙어 있게
    }

    // 피날레 포즈: 두 팔 번쩍, 다리 쩍, 고개 갸웃
    function finalePose(c: Char, f: number) {
      const { root, hips, neck, armL, armR, legL, legR } = c;
      const lean = c.index % 2 ? 1 : -1;
      const ry = root.rotation.y > Math.PI ? root.rotation.y - TAU : root.rotation.y;
      root.rotation.y = mix(ry, 0, f);
      hips.position.y = mix(hips.position.y, HIP_Y - 0.05, f);
      hips.scale.set(mix(hips.scale.x, 1, f), mix(hips.scale.y, 1, f), mix(hips.scale.z, 1, f));
      const set = (o: THREE.Object3D, x: number, y: number, z: number) =>
        o.rotation.set(mix(o.rotation.x, x, f), mix(o.rotation.y, y, f), mix(o.rotation.z, z, f));
      set(neck, -0.1, 0, lean * 0.35);
      set(armL.top, 0, 0, -2.55);
      set(armR.top, 0, 0, 2.55);
      set(armL.joint, 0, 0, -0.35);
      set(armR.joint, 0, 0, 0.35);
      set(legL.top, 0, 0, -0.32);
      set(legR.top, 0, 0, 0.32);
      set(legL.joint, 0, 0, 0.15);
      set(legR.joint, 0, 0, -0.15);
    }

    // ---------- 이름표 위치 (3D 발밑 → 화면 좌표) ----------
    const tmp = new THREE.Vector3();
    const tagPos = cast.map(() => ({ x: 0, y: 0 }));
    function placeTags() {
      const w = el!.clientWidth;
      const h = el!.clientHeight;
      cast.forEach((c, i) => {
        // 앞줄은 발밑, 계단 위 뒷줄은 머리 위에 이름표를 붙입니다
        const above = c.base.y > 0 && c.focus < 0.5;
        const p = c.root.position;
        if (above) tmp.set(p.x, p.y + HIP_Y + 0.64 + 2.4, p.z);
        else tmp.set(p.x, p.y, p.z + 0.35);
        tmp.project(camera);
        const x = (tmp.x * 0.5 + 0.5) * w;
        const y = (-tmp.y * 0.5 + 0.5) * h + (above ? -28 : 6);
        tagPos[i] = { x, y };
        const tag = tagRefs.current[i];
        if (tag) tag.style.transform = `translate(${x}px, ${y}px) translateX(-50%)`;
      });
    }

    // ---------- 영상 녹화: 배경 + 3D + 이름표를 한 캔버스에 합칩니다 ----------
    let bannerStart = 0; // 현수막이 펼쳐지기 시작한 시각
    const stageImg = new Image();
    stageImg.src = "/stage.jpg";
    let rec: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;
    function composite() {
      if (!rec) return;
      const { canvas, ctx } = rec;
      const W = canvas.width;
      const H = canvas.height;
      const k = W / el!.clientWidth;
      if (stageImg.complete && stageImg.naturalWidth) {
        const s = Math.max(W / stageImg.naturalWidth, H / stageImg.naturalHeight);
        const iw = stageImg.naturalWidth * s;
        const ih = stageImg.naturalHeight * s;
        ctx.drawImage(stageImg, (W - iw) / 2, (H - ih) / 2, iw, ih);
      } else {
        ctx.fillStyle = "#2a0b0b";
        ctx.fillRect(0, 0, W, H);
      }
      const vg = ctx.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.75);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(0,0,0,0.55)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(renderer.domElement, 0, 0, W, H);
      // 이름표
      ctx.font = `800 ${Math.round(14 * k)}px "Pretendard Variable", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      dancers.forEach((d, i) => {
        const { x, y } = tagPos[i];
        const tw = ctx.measureText(d.name).width + 16 * k;
        const th = 22 * k;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#000000";
        ctx.lineWidth = 2.5 * k;
        ctx.fillRect(x * k - tw / 2, y * k, tw, th);
        ctx.strokeRect(x * k - tw / 2, y * k, tw, th);
        ctx.fillStyle = "#000000";
        ctx.fillText(d.name, x * k, y * k + 4 * k);
      });
      // 생일 축하 현수막 (화면과 같은 타이밍으로 펼쳐집니다)
      const bn = bannerRef.current;
      if (bn) {
        const el2 = (performance.now() - bannerStart) / 1000 - 0.6;
        const x = Math.min(1, Math.max(0, el2 / 0.9));
        const open = 1 - Math.pow(1 - x, 3); // 빠르게 펼치다가 천천히 멈추기
        let size = Math.round(Math.min(W, H) * 0.085);
        ctx.font = `400 ${size}px "Black Han Sans", sans-serif`;
        while (ctx.measureText(bn.text).width + size * 3 > W * 0.9 && size > 12) {
          size -= 2;
          ctx.font = `400 ${size}px "Black Han Sans", sans-serif`;
        }
        const pw = ctx.measureText(bn.text).width + size * 3; // 다 펼친 폭
        const ph = size * 1.64;
        const cy = H * 0.09 + ph / 2 + size * 0.32;
        const half = (pw / 2) * open;
        ctx.save();
        ctx.translate(W / 2, cy);
        ctx.rotate(Math.sin(performance.now() / 380) * 0.025);
        if (half > 1) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(-half, -ph / 2, half * 2, ph + 8 * k);
          ctx.clip();
          ctx.fillStyle = "rgba(0,0,0,0.35)";
          ctx.fillRect(-pw / 2, -ph / 2 + 6 * k, pw, ph);
          const grad = ctx.createLinearGradient(0, -ph / 2, 0, ph / 2);
          grad.addColorStop(0, "#f2262a");
          grad.addColorStop(1, "#d81418");
          ctx.fillStyle = grad;
          ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
          ctx.fillStyle = "#ffcc4d";
          ctx.fillRect(-pw / 2, -ph / 2 + size * 0.22, pw, 2 * k);
          ctx.fillRect(-pw / 2, ph / 2 - size * 0.22 - 2 * k, pw, 2 * k);
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.lineJoin = "round";
          ctx.lineWidth = Math.max(3, size * 0.1);
          ctx.strokeStyle = "#6b0000";
          ctx.strokeText(bn.text, 0, size * 0.04);
          ctx.fillStyle = "#fff3c4";
          ctx.fillText(bn.text, 0, size * 0.04);
          ctx.restore();
        }
        // 양쪽 막대와 금색 손잡이
        const rw = size * 0.5;
        const rh = ph + size * 0.64;
        for (const side of [-1, 1]) {
          const rx = side * half - rw / 2;
          const rg = ctx.createLinearGradient(rx, 0, rx + rw, 0);
          rg.addColorStop(0, "#8c0a0d");
          rg.addColorStop(0.4, "#e8262b");
          rg.addColorStop(0.55, "#ff6b6b");
          rg.addColorStop(1, "#b31014");
          ctx.fillStyle = rg;
          ctx.fillRect(rx, -rh / 2, rw, rh);
          ctx.fillStyle = "#ffb02e";
          ctx.fillRect(rx + rw * 0.3, -rh / 2 - size * 0.26, rw * 0.4, size * 0.28);
          ctx.fillRect(rx + rw * 0.3, rh / 2 - size * 0.02, rw * 0.4, size * 0.28);
        }
        ctx.restore();
      }
      // 워터마크
      ctx.font = `400 ${Math.round(22 * k)}px "Black Han Sans", sans-serif`;
      ctx.textAlign = "left";
      ctx.lineWidth = 4 * k;
      ctx.strokeStyle = "#000000";
      ctx.fillStyle = "#ffe14a";
      ctx.strokeText("대갈장군 단체 댄스", 14 * k, 12 * k);
      ctx.fillText("대갈장군 단체 댄스", 14 * k, 12 * k);
    }

    if (apiRef) {
      apiRef.current = {
        confetti: burst,
        record(seconds, audio, onTick) {
          return new Promise<Blob>((resolve, reject) => {
            const mime = pickMime();
            const w = el!.clientWidth;
            const h = el!.clientHeight;
            const scale = Math.min(2, 1280 / Math.max(w, h));
            const canvas = document.createElement("canvas");
            canvas.width = Math.round((w * scale) / 2) * 2;
            canvas.height = Math.round((h * scale) / 2) * 2;
            const ctx = canvas.getContext("2d");
            if (!ctx || !mime || typeof canvas.captureStream !== "function") {
              reject(new Error("unsupported"));
              return;
            }
            rec = { canvas, ctx };
            composite();
            const stream = canvas.captureStream(30);
            audio?.getAudioTracks().forEach((t) => stream.addTrack(t));
            const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
            const chunks: Blob[] = [];
            recorder.ondataavailable = (e) => {
              if (e.data.size) chunks.push(e.data);
            };
            recorder.onstop = () => {
              rec = null;
              resolve(new Blob(chunks, { type: mime.split(";")[0] }));
            };
            recorder.onerror = () => {
              rec = null;
              reject(new Error("record failed"));
            };
            recorder.start(250);
            let left = seconds;
            onTick?.(left);
            const timer = window.setInterval(() => {
              left -= 1;
              onTick?.(left);
              if (left <= 0) {
                window.clearInterval(timer);
                recorder.stop();
              }
            }, 1000);
          });
        },
      };
    }

    // 센터 뽑기 때 조명이 지나갈 순서: 왼쪽 → 오른쪽 → 왼쪽 → 뽑힌 친구
    function sweepPath(target: number) {
      if (cast.length === 1) return [0];
      const order = [...cast.keys()].sort((a, b) => spots[a].x - spots[b].x || spots[a].z - spots[b].z);
      const path = [...order, ...order.slice().reverse().slice(1)];
      const to = order.indexOf(target);
      for (let i = 1; i <= to; i++) path.push(order[i]);
      return path;
    }

    // ---------- 그리기 ----------
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let last = start;
    let frame = 0;
    let dim = 0; // 센터 뽑기 때 무대 어둡게 (0~1)
    let lastBurstBeat = 0;
    let lastFinale: number | null = null;
    let revealed: string | null = null;
    let lastBanner = 0;
    const firstBurst = window.setTimeout(burst, 1300); // 커튼이 열릴 때 한 번 펑

    function render(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - start) / 1000 - offset;
      const fromMusic = clockRef.current?.();
      const b = fromMusic ?? Math.max(0, t) / BEAT;

      // 16박마다 꽃가루
      if (b < lastBurstBeat) lastBurstBeat = Math.floor(b / 16) * 16; // 앙코르로 처음부터 다시
      if (b - lastBurstBeat >= 16) {
        lastBurstBeat = Math.floor(b / 16) * 16;
        burst();
      }

      // 센터 뽑기 진행
      const center = centerRef.current;
      let winner = -1;
      let pinX = 0;
      let pinZ = 0;
      if (center) {
        const target = cast.findIndex((c) => c.id === center.id);
        const e = Math.max(0, (now - center.t0) / 1000); // 화면 그리기 시각이 살짝 앞설 수 있어서 0 아래는 막기
        if (e < SWEEP) {
          // 처음엔 빠르게, 점점 느려지며 뽑힌 친구에게 멈추기
          const path = sweepPath(target);
          const f = 1 - Math.pow(1 - e / SWEEP, 3);
          const pos = f * (path.length - 1);
          const a = cast[path[Math.floor(pos)]];
          const z = cast[path[Math.min(path.length - 1, Math.floor(pos) + 1)]];
          pinX = mix(a.root.position.x, z.root.position.x, pos % 1);
          pinZ = mix(a.root.position.z, z.root.position.z, pos % 1);
        } else {
          winner = target;
          if (revealed !== center.id) {
            revealed = center.id;
            burst(); // 발표 순간 펑
          }
          pinX = 0;
          pinZ = 2.3;
        }
      } else {
        revealed = null;
      }
      const pinOn = center ? 1 : 0;
      dim += (pinOn - dim) * Math.min(1, dt * 5);
      hemi.intensity = mix(1.2, 0.3, dim);
      keyLight.intensity = mix(2.4, 0.45, dim);
      pin.intensity = mix(pin.intensity, pinOn * 260, Math.min(1, dt * 8));
      pin.position.set(pinX, 10, pinZ + 4);
      pin.target.position.set(pinX, 0, pinZ);
      pool.position.set(pinX, 0.01, pinZ);
      poolMat.opacity = mix(poolMat.opacity, pinOn * 0.28, Math.min(1, dt * 8));

      // 생일 축하: 빵빠레 순간에 꽃가루 세 번 연속 펑펑펑
      const bn = bannerRef.current;
      if (bn && bn.id !== lastBanner) {
        lastBanner = bn.id;
        bannerStart = performance.now();
        [700, 1150, 1600].forEach((ms) => window.setTimeout(burst, ms));
      }

      // 피날레
      const fin = finaleRef.current;
      if (fin !== lastFinale) {
        if (fin) burst();
        lastFinale = fin;
      }
      const finF = fin ? ease(Math.min(1, Math.max(0, (now - fin) / 1000 / 0.4))) : 0;

      cast.forEach((c, i) => {
        c.focus += ((i === winner ? 1 : 0) - c.focus) * Math.min(1, dt * 4);
        dance(c, b, movesRef.current[i] ?? 0);
        if (finF > 0) finalePose(c, finF);
      });
      updateConfetti(dt);

      // 카메라가 앞에서 천천히 좌우로 돌기
      const sway = reduceMotion ? 0 : Math.sin(t * 0.35) * 0.3;
      camera.position.set(Math.sin(sway) * camDist, CAM_H, Math.cos(sway) * camDist);
      camera.lookAt(lookAt);
      renderer.render(scene, camera);
      placeTags();
      composite();
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(firstBurst);
      ro.disconnect();
      if (apiRef) apiRef.current = null;
      disposables.forEach((d) => d.dispose());
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [castKey, offset, portrait]);

  // 3D를 못 쓰는 브라우저에서는 2D 캐릭터들로 대신 보여 줍니다
  if (noWebGL) {
    return (
      <div className="row2d">
        {dancers.map((d, i) => (
          <Dancer key={d.id} face={d.face} move={(moves[i] ?? 0) % 3} shirt={d.shirt} offset={offset} />
        ))}
      </div>
    );
  }

  return (
    <div className="dancer3d">
      <div ref={mount} className="gl" role="img" aria-label={`친구 ${dancers.length}명이 무대에서 춤추는 모습`} />
      <div className="tags" aria-hidden="true">
        {dancers.map((d, i) => (
          <span
            key={d.id}
            ref={(node) => {
              tagRefs.current[i] = node;
            }}
            className={`tag${d.id === highlightId ? " is-center" : ""}`}
          >
            {d.name}
          </span>
        ))}
      </div>
    </div>
  );
}
