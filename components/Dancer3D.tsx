"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { BEAT } from "@/lib/music";
import Dancer from "./Dancer";

// 3D 대갈장군. 큰 공 머리에 친구 얼굴을 입히고, 콩알 몸통에 흐느적거리는 국수 팔다리를 붙였습니다.
// 배경(무대 이미지)은 CSS로 깔고, 이 캔버스는 투명하게 그려서 캐릭터와 그림자만 위에 얹습니다.
// 춤은 박자(BEAT)에 맞춰 코드로 움직입니다. 동작 이름은 MOVES, 동작은 아래 dance() 안에 있어요.

export const MOVES = ["뽕짝 도리도리", "팔 프로펠러", "게걸음 쿵짝", "빙글빙글 회오리"];

type Props = { face: string; move: number; shirt?: string; offset?: number };

const SKIN = "#f3c39b";
const PANTS = "#2c3150";
const SHOE = "#ffffff";
const SOLE = "#e63946";

// 몸 치수 (단위: 머리 반지름 = 1)
const ARM = 0.62; // 팔 한 마디 길이 (위팔, 아래팔)
const LEG = 0.6; // 다리 한 마디 길이 (허벅지, 정강이)
const LIMB_R = 0.065; // 팔다리 굵기

export default function Dancer3D({ face, move, shirt = "#ff5fa8", offset = 0 }: Props) {
  const mount = useRef<HTMLDivElement>(null);
  const moveRef = useRef(move);
  const [noWebGL, setNoWebGL] = useState(false);

  // 춤만 바뀔 때는 장면을 다시 만들지 않습니다.
  useEffect(() => {
    moveRef.current = move;
  }, [move]);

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
    const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 60);
    const lookAt = new THREE.Vector3(0, 2.05, 0);

    // 무대 크기가 바뀌면 캔버스도 맞춥니다
    function resize() {
      const w = el!.clientWidth;
      const h = el!.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // ---------- 조명: 무대 위 핀 조명 느낌 ----------
    scene.add(new THREE.HemisphereLight("#fff4e0", "#5a2a1a", 1.1));
    const spot = new THREE.SpotLight("#fff1d6", 90, 20, 0.5, 0.6, 1.6);
    spot.position.set(1.5, 8, 5);
    spot.target.position.set(0, 1.4, 0);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    scene.add(spot, spot.target);
    const fill = new THREE.DirectionalLight("#ffd7c2", 0.8);
    fill.position.set(-4, 3, 4);
    scene.add(fill);

    // 바닥은 투명하고 그림자만 보이게 (무대 바닥 이미지 위에 그림자가 떨어집니다)
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 14),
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
        m = new THREE.MeshPhysicalMaterial({
          color,
          roughness: 0.38,
          clearcoat: 0.6,
          clearcoatRoughness: 0.25,
        });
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

    // 두 마디 팔다리: 어깨(또는 엉덩이) 관절 → 한 마디 → 팔꿈치(또는 무릎) 관절 → 한 마디 → 손(또는 신발)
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

    // ---------- 캐릭터 조립 ----------
    const root = new THREE.Group(); // 전체 위치 (게걸음, 회전)
    scene.add(root);
    const HIP_Y = LEG * 2 + 0.2;
    const hips = new THREE.Group(); // 통통 튀는 부분
    hips.position.y = HIP_Y;
    root.add(hips);

    // 몸통: 셔츠 + 반바지
    const torso = part(new THREE.CapsuleGeometry(0.27, 0.3, 8, 18), shirt);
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

    // 머리: 목(neck)을 축으로 흔들립니다
    const neck = new THREE.Group();
    neck.position.y = 0.64;
    hips.add(neck);
    const R = 1.0;
    const head = part(new THREE.SphereGeometry(R, 48, 32), SKIN);
    head.position.y = R * 0.9;
    neck.add(head);

    // 얼굴: 머리 앞쪽을 덮는 둥근 조각에 사진을 입힙니다
    const capW = 2.1; // 얼굴이 덮는 각도(라디안). 키우면 얼굴이 더 넓게 퍼집니다
    const faceGeo = new THREE.SphereGeometry(
      R * 1.004,
      48,
      48,
      Math.PI / 2 - capW / 2,
      capW,
      Math.PI / 2 - capW / 2,
      capW,
    );
    const faceTex = new THREE.TextureLoader().load(face);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    faceTex.anisotropy = 4;
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      transparent: true,
      alphaTest: 0.5,
      roughness: 0.55,
    });
    head.add(new THREE.Mesh(faceGeo, faceMat));
    disposables.push(faceGeo, faceTex, faceMat);

    // ---------- 춤 ----------
    const ease = (x: number) => x * x * (3 - 2 * x); // 부드럽게 시작하고 멈추기
    const snap = (b: number) => Math.floor(b) + ease(Math.min(1, (b % 1) * 4)); // 박마다 딱딱 끊기
    const TAU = Math.PI * 2;

    function dance(b: number) {
      const phase = b % 1;
      const hop = Math.sin(Math.PI * phase); // 0 → 1 → 0, 박마다 한 번 점프
      const land = 1 - hop; // 착지할 때 1
      const m = moveRef.current;
      // 흐느적: 아래 마디가 위 마디보다 살짝 늦게 따라오며 출렁입니다
      const flop = (lag: number, amount: number) => Math.sin(b * Math.PI - lag) * amount;

      // 초기화
      root.position.set(0, 0, 0);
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
        const side = Math.cos(Math.PI * snap(b)); // 1, -1 번갈아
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
        const steps = [-0.55, 0, 0.55, 0];
        const i = Math.floor(b) % 4;
        const from = steps[(i + 3) % 4];
        const to = steps[i];
        root.position.x = from + (to - from) * ease(Math.min(1, phase * 2.5));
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
      dance(Math.max(0, t) / BEAT);
      // 카메라가 캐릭터 앞에서 천천히 좌우로 돌기
      const sway = reduceMotion ? 0 : Math.sin(t * 0.35) * 0.4;
      camera.position.set(Math.sin(sway) * 8.6, 2.5, Math.cos(sway) * 8.6);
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
  }, [face, shirt, offset]);

  // 3D를 못 쓰는 브라우저에서는 2D 캐릭터로 대신 보여 줍니다
  if (noWebGL) return <Dancer face={face} move={move % 3} shirt={shirt} offset={offset} />;

  return <div ref={mount} className="dancer3d" role="img" aria-label="친구 얼굴을 한 3D 캐릭터가 무대에서 춤추는 모습" />;
}
