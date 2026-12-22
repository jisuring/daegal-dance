"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { BEAT } from "@/lib/music";
import Dancer from "./Dancer";

// 무대 위에 친구들을 한 줄로 세우고 다 같이 춤추게 합니다.
// 캐릭터: 큰 공 머리에 친구 얼굴, 콩알 몸통, 흐느적거리는 국수 팔다리.
// 배경(무대 이미지)은 CSS로 깔고, 이 캔버스는 투명하게 그려서 캐릭터와 그림자만 얹습니다.

export const MOVES = ["뽕짝 도리도리", "팔 프로펠러", "게걸음 쿵짝", "빙글빙글 회오리"];

export type StageDancer = { id: string; face: string; headColor: string; shirt: string };

type Props = {
  dancers: StageDancer[];
  moves: number[]; // 친구마다 출 춤 번호 (dancers 와 같은 순서)
  offset?: number; // 첫 박까지 기다릴 시간(초)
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

const ease = (x: number) => x * x * (3 - 2 * x); // 부드럽게 시작하고 멈추기
const snap = (b: number) => Math.floor(b) + ease(Math.min(1, (b % 1) * 4)); // 박마다 딱딱 끊기
const TAU = Math.PI * 2;

export default function DanceStage3D({ dancers, moves, offset = 0 }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const movesRef = useRef(moves);
  const [noWebGL, setNoWebGL] = useState(false);

  // 춤만 바뀔 때는 장면을 다시 만들지 않습니다.
  useEffect(() => {
    movesRef.current = moves;
  }, [moves]);

  // 친구 목록이 바뀔 때만 장면을 새로 만듭니다
  const key = dancers.map((d) => `${d.id}:${d.headColor}:${d.face.length}`).join("|");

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
    const n = dancers.length;
    const rowHalf = ((n - 1) * SPACING) / 2;
    let camDist = 9;

    // 무대 크기가 바뀌면 캔버스를 맞추고, 카메라 위치를 다시 정합니다.
    // 1) 모두가 가로로 화면에 들어오고  2) 머리 꼭대기가 잘리지 않으며
    // 3) 캐릭터가 서 있는 바닥이 늘 무대 이미지의 나무 바닥 높이(화면 아래쪽)에 오도록.
    const CAM_H = 2.5; // 카메라 높이
    const FLOOR_AT = 0.72; // 바닥이 놓일 위치 (화면 가운데=0, 맨 아래=1)
    const HEAD_TOP = 4.3; // 점프했을 때 머리 꼭대기 높이
    function resize() {
      const w = el!.clientWidth;
      const h = el!.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const tanH = tanV * camera.aspect;
      let d = Math.max(8, (rowHalf + 2.8) / tanH); // 줄 전체 + 팔 벌린 폭 + 카메라 흔들림 여유
      let look = CAM_H;
      for (let i = 0; i < 40; i++) {
        // 바닥(높이 0)이 FLOOR_AT 위치에 오도록 바라보는 높이를 계산
        look = CAM_H - d * Math.tan(Math.atan(CAM_H / d) - Math.atan(FLOOR_AT * tanV));
        // 머리 꼭대기가 화면 위쪽 90% 안에 들어오면 끝, 아니면 조금 뒤로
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
    scene.add(new THREE.HemisphereLight("#fff4e0", "#5a2a1a", 1.2));
    const keyLight = new THREE.DirectionalLight("#fff1d6", 2.4);
    keyLight.position.set(2, 8, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 1024);
    const sc = keyLight.shadow.camera;
    sc.left = -rowHalf - 3;
    sc.right = rowHalf + 3;
    sc.top = 6;
    sc.bottom = -3;
    scene.add(keyLight);
    const fill = new THREE.DirectionalLight("#ffd7c2", 0.7);
    fill.position.set(-5, 3, 4);
    scene.add(fill);

    // 바닥은 투명하고 그림자만 보이게
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 20),
      new THREE.ShadowMaterial({ opacity: 0.35 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // ---------- 장난감 플라스틱 재질 ----------
    const disposables: { dispose: () => void }[] = [renderer];
    const materials = new Map<string, THREE.MeshPhysicalMaterial>();
    function plastic(color: string) {
      let m = materials.get(color);
      if (!m) {
        m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25 });
        materials.set(color, m);
        disposables.push(m);
      }
      return m;
    }
    function part(geo: THREE.BufferGeometry, color: string) {
      const mesh = new THREE.Mesh(geo, plastic(color));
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

    // ---------- 캐릭터 한 명 만들기 ----------
    function makeCharacter(d: StageDancer, x: number) {
      const root = new THREE.Group();
      root.position.x = x;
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

      const neck = new THREE.Group();
      neck.position.y = 0.64;
      hips.add(neck);
      const R = 1.0;
      const head = part(new THREE.SphereGeometry(R, 48, 32), d.headColor); // 머리통 색
      head.position.y = R * 0.9;
      neck.add(head);

      // 얼굴: 머리 앞쪽을 덮는 둥근 조각에 사진을 입힙니다
      const capW = 2.1; // 얼굴이 덮는 각도(라디안). 키우면 얼굴이 더 넓게 퍼집니다
      const faceGeo = new THREE.SphereGeometry(R * 1.004, 48, 48, Math.PI / 2 - capW / 2, capW, Math.PI / 2 - capW / 2, capW);
      const faceTex = new THREE.TextureLoader().load(d.face);
      faceTex.colorSpace = THREE.SRGBColorSpace;
      faceTex.anisotropy = 4;
      const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, transparent: true, alphaTest: 0.5, roughness: 0.55 });
      head.add(new THREE.Mesh(faceGeo, faceMat));
      disposables.push(faceGeo, faceTex, faceMat);

      return { x, root, hips, neck, head, armL, armR, legL, legR };
    }

    const cast = dancers.map((d, i) => makeCharacter(d, i * SPACING - rowHalf));

    // ---------- 춤 ----------
    function dance(c: (typeof cast)[number], b: number, m: number) {
      const { root, hips, neck, head, armL, armR, legL, legR } = c;
      const phase = b % 1;
      const hop = Math.sin(Math.PI * phase); // 0 → 1 → 0, 박마다 한 번 점프
      const land = 1 - hop; // 착지할 때 1
      // 흐느적: 아래 마디가 위 마디보다 살짝 늦게 따라오며 출렁입니다
      const flop = (lag: number, amount: number) => Math.sin(b * Math.PI - lag) * amount;

      root.position.set(c.x, 0, 0);
      root.rotation.set(0, 0, 0);
      neck.rotation.set(0, 0, 0);
      head.scale.setScalar(1);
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
        head.scale.setScalar(1 + hop * 0.08);
        neck.rotation.x = -hop * 0.18;
      } else if (m === 2) {
        // 게걸음 쿵짝: 다리 쩍 벌리고 옆으로 왔다 갔다, 팔은 흐느적 브이
        const steps = [-0.5, 0, 0.5, 0];
        const i = Math.floor(b) % 4;
        const from = steps[(i + 3) % 4];
        const to = steps[i];
        root.position.x = c.x + from + (to - from) * ease(Math.min(1, phase * 2.5));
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
        root.rotation.y = (b / 4) * TAU;
        neck.rotation.z = Math.sin(b * Math.PI) * 0.32;
        neck.rotation.y = -Math.sin(b * Math.PI * 0.5) * 0.45;
        armL.top.rotation.z = -1.55 + Math.sin(b * TAU) * 0.35;
        armR.top.rotation.z = 1.55 - Math.sin(b * TAU) * 0.35;
        armL.joint.rotation.z = flop(1.2, 1.0);
        armR.joint.rotation.z = -flop(1.2, 1.0);
        legL.top.rotation.x += Math.sin(b * Math.PI) * 0.5;
        legR.top.rotation.x -= Math.sin(b * Math.PI) * 0.5;
      }
    }

    // ---------- 그리기 ----------
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let frame = 0;

    function render(now: number) {
      const t = (now - start) / 1000 - offset;
      const b = Math.max(0, t) / BEAT;
      cast.forEach((c, i) => dance(c, b, movesRef.current[i] ?? 0));
      // 카메라가 앞에서 천천히 좌우로 돌기
      const sway = reduceMotion ? 0 : Math.sin(t * 0.35) * 0.3;
      camera.position.set(Math.sin(sway) * camDist, CAM_H, Math.cos(sway) * camDist);
      camera.lookAt(lookAt);
      renderer.render(scene, camera);
      frame = requestAnimationFrame(render);
    }
    frame = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      disposables.forEach((d) => d.dispose());
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, offset]);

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
    <div
      ref={mount}
      className="dancer3d"
      role="img"
      aria-label={`친구 ${dancers.length}명이 무대에서 한 줄로 서서 춤추는 모습`}
    />
  );
}
