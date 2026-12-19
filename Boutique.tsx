import { useLayoutEffect, useMemo, useEffect } from "react";
import { useThree } from "@react-three/fiber";
import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  MeshBasicMaterial,
  PlaneGeometry,
  SphereGeometry,
  Shape,
  ExtrudeGeometry,
  SRGBColorSpace,
  Vector3,
  PerspectiveCamera,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { boutiqueProps } from "./BoutiqueProps";

// Batch static decor into a single vertex-coloured mesh. Keep the moving model independent.
function batch(root: Group) {
  const pieces: BufferGeometry[] = [];
  root.updateMatrixWorld();
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    const g: BufferGeometry = obj.geometry.index
      ? obj.geometry.toNonIndexed()
      : obj.geometry.clone();
    g.applyMatrix4(obj.matrixWorld);
    for (const attr of Object.keys(g.attributes))
      if (attr !== "position" && attr !== "normal") g.deleteAttribute(attr);
    const colors = new Float32Array(g.attributes.position.count * 3);
    const tint: Color = obj.material.color;
    for (let i = 0; i < colors.length; i += 3) tint.toArray(colors, i);
    g.setAttribute("color", new BufferAttribute(colors, 3));
    pieces.push(g);
  });
  return new Mesh(
    mergeGeometries(pieces),
    new MeshStandardMaterial({ vertexColors: true, roughness: 0.69 }),
  );
}

function arch(radius: number, stem: number, depth: number) {
  const path = new Shape();
  path.moveTo(-radius, 0);
  path.lineTo(radius, 0);
  path.lineTo(radius, stem);
  path.absarc(0, stem, radius, 0, Math.PI, false);
  path.closePath();
  return new ExtrudeGeometry(path, {
    depth,
    bevelSegments: 3,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    curveSegments: 28,
  });
}

function gradient(glass: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const ramp = glass
    ? ctx.createLinearGradient(60, 0, 150, 256)
    : ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  const stops = glass
    ? [
        "#413573",
        "#6766b8",
        "#82dfea",
        "#e9fcff",
        "#80beda",
        "#ac98ed",
        "#7756aa",
      ]
    : ["#fff", "#ffffff8c", "#ffffff44", "#ffffff14", "#ffffff00"];
  stops.forEach((s, i) => ramp.addColorStop(i / (stops.length - 1), s));
  ctx.fillStyle = ramp;
  ctx.fillRect(0, 0, 256, 256);
  if (glass) {
    ctx.transform(1, 0, -0.65, 1, 0, 0);
    ctx.fillStyle = "#fff5";
    for (const [x, w] of [
      [110, 9],
      [128, 32],
      [275, 17],
      [302, 5],
    ])
      ctx.fillRect(x, 0, w, 256);
  }
  const texture = new CanvasTexture(c);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function buildRoom() {
  const scene = new Group(),
    decor = new Group(),
    bulbs = new Group();
  const cube = new BoxGeometry(),
    sphere = new SphereGeometry(1, 16, 12),
    disc = new CylinderGeometry(1, 1, 1, 64);
  function part(
    g: BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
    parent = decor,
  ) {
    const m = new Mesh(g, new MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  }
  const gold = "#ffc361",
    plum = "#492344";
  const haze = gradient(false);
  function soft(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: string,
    opacity: number,
    floor = false,
  ) {
    const m = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({
        map: haze,
        color,
        opacity,
        transparent: true,
        depthWrite: false,
      }),
    );
    if (floor) m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    scene.add(m);
  }
  // Wainscot, cornices and a staggered walnut floor.
  part(cube, "#462958", 0, 1.55, -1.25, 16, 3.4, 0.13);
  for (let i = -11; i <= 11; i++) {
    const x = i * 0.58;
    part(cube, i % 2 ? "#623975" : "#573468", x, 1.24, -1.17, 0.565, 2.5, 0.04);
    part(cube, gold, x - 0.28, 1.24, -1.14, 0.009, 2.5, 0.018);
    part(cube, "#bb7998", x, 1.86, -1.133, 0.074, 0.074, 0.013).rotation.z =
      0.785;
  }
  for (const y of [0.06, 0.65, 2.12, 2.21]) {
    part(cube, plum, 0, y, -1.105, 14, 0.081, 0.087);
    part(cube, gold, 0, y + 0.023, -1.05, 14, 0.013, 0.012);
  }
  for (let i = 0; i < 23; i++)
    for (let j = -4; j <= 4; j++)
      part(
        cube,
        ["#b35e5d", "#ce8166", "#c57568", "#b46768"][(i + j + 8) % 4],
        j * 1.75 + (i % 2) * 0.875,
        -0.053,
        i * 0.249 - 1.08,
        1.747,
        0.045,
        0.246,
      );
  // Tiered velvet rug, brass edging, raised illuminated turntable.
  for (const [i, c] of [
    plum,
    gold,
    "#b03760",
    "#ffb384",
    "#aa345e",
  ].entries()) {
    part(
      disc,
      c,
      0,
      -0.027 + i * 0.005,
      0.05,
      1.34 - i * 0.045,
      0.012,
      0.85 - i * 0.029,
    );
  }
  for (let i = 0; i < 44; i++) {
    const a = (i * Math.PI) / 22;
    part(
      cube,
      "#ffb973",
      Math.sin(a) * 1.24,
      -0.009,
      0.05 + Math.cos(a) * 0.785,
      0.027,
      0.01,
      0.027,
    ).rotation.y = a + 0.785;
  }
  soft(0, 0.003, 0, 2.05, 1.55, "#300f37", 0.95, true);
  for (const [i, c] of [
    plum,
    gold,
    "#584085",
    gold,
    "#fbe3ac",
    "#8259af",
  ].entries()) {
    const r = [0.605, 0.594, 0.577, 0.571, 0.566, 0.524][i];
    part(
      disc,
      c,
      0,
      [0.015, 0.032, 0.046, 0.066, 0.071, 0.076][i],
      0,
      r,
      [0.031, 0.014, 0.022, 0.014, 0.009, 0.007][i],
      r,
    );
  }
  soft(0, 0.081, 0, 0.87, 0.5, "#35153d", 0.84, true);
  // Layered arched mirror and dressing lights.
  for (const [i, c] of [plum, gold, "#b86044", "#531e48", gold].entries()) {
    part(
      arch([0.815, 0.8, 0.758, 0.732, 0.632][i], 0.94, 0.054),
      c,
      0,
      0,
      -0.905 + i * 0.056,
    );
  }
  const face = arch(0.601, 0.94, 0.018);
  const pos = face.attributes.position,
    uv = face.attributes.uv;
  for (let i = 0; i < pos.count; i++)
    uv.setXY(i, pos.getX(i) / 1.24 + 0.5, pos.getY(i) / 1.58);
  const mirror = new Mesh(face, new MeshBasicMaterial({ map: gradient(true) }));
  mirror.position.z = -0.615;
  scene.add(mirror);
  function lamp(x: number, y: number) {
    part(sphere, "#ce7947", x, y, -0.622, 0.065, 0.065, 0.053);
    part(sphere, "#fffadd", x, y, -0.586, 0.047, 0.047, 0.047, bulbs);
    soft(x, y, -0.531, 0.32, 0.32, "#ffbe53", 0.65);
  }
  for (let i = 0; i <= 12; i++)
    lamp(
      0.689 * Math.cos((Math.PI * i) / 12),
      0.94 + 0.689 * Math.sin((Math.PI * i) / 12),
    );
  for (const sign of [-1, 1])
    for (let i = 1; i <= 5; i++) lamp(sign * 0.689, 0.94 - 0.157 * i);
  // Gold five-point crown above the mirror.
  const crown = new Shape();
  crown.moveTo(-0.152, 0);
  for (const [x, y] of [
    [-0.206, 0.18],
    [-0.08, 0.106],
    [0, 0.236],
    [0.08, 0.106],
    [0.206, 0.18],
    [0.152, 0],
  ])
    crown.lineTo(x, y);
  crown.closePath();
  part(
    new ExtrudeGeometry(crown, {
      depth: 0.04,
      bevelSize: 0.014,
      bevelThickness: 0.012,
      bevelSegments: 3,
    }),
    gold,
    0,
    1.68,
    -0.63,
  );
  part(cube, "#ff3865", 0, 1.759, -0.57, 0.071, 0.071, 0.034).rotation.z =
    0.785;
  for (const sign of [-1, 1]) {
    // Heavy gathered curtains on either wing.
    for (let i = 0; i < 15; i++) {
      const x = sign * (1.88 + 0.117 * i);
      part(
        disc,
        i % 2 ? "#ab164d" : "#d13762",
        x,
        1.36,
        -0.88 + 0.04 * Math.cos(i * 3),
        0.093,
        2.8,
        0.1,
      );
    }
    for (let i = 0; i < 3; i++) {
      const x = sign * (1.65 + i * 0.92);
      part(sphere, "#f7a049", x, 2.43, -0.83, 0.77, 0.5, 0.15);
      part(sphere, "#b11d54", x, 2.48, -0.8, 0.79, 0.51, 0.16);
    }
    soft(sign * 1.35, -0.025, -0.36, 1.99, 1.29, "#1e0832", 0.98, true);
  }
  const furniture = boutiqueProps();
  furniture.position.y = -0.024;
  decor.add(furniture);
  const solid = batch(decor);
  solid.castShadow = true;
  solid.receiveShadow = true;
  scene.add(solid);
  soft(1.08, 1.1, -0.2, 0.8, 0.8, "#ffd67a", 0.51);
  soft(1.1, 0.72, -0.3, 0.65, 0.37, "#ffe9a3", 0.46, true);
  for (const sign of [-1, 1]) {
    soft(sign * 0.68, 1.24, -0.55, 0.62, 2, "#ff8942", 0.24);
    for (const [x, y, r] of [
      [0.486, 1.07, 0.055],
      [0.409, 1.17, 0.025],
      [0.484, 0.5, 0.03],
    ]) {
      for (const side of [-1, 1])
        part(
          cube,
          "#fffad9",
          sign * x,
          y + (sign === 1 ? 0.11 : 0),
          -0.555,
          side === 1 ? 0.012 : r,
          side === 1 ? r * 1.55 : 0.012,
          0.01,
          bulbs,
        ).rotation.z = 0.14;
    }
  }

  const lit = batch(bulbs);
  scene.add(
    new Mesh(lit.geometry, new MeshBasicMaterial({ vertexColors: true })),
  );
  return scene;
}

export function Boutique() {
  const room = useMemo(buildRoom, []);
  const { camera, size, gl } = useThree();
  useLayoutEffect(() => {
    // The decor is stationary. Cache its shadow map for the whole fitting session.
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    if (!(camera instanceof PerspectiveCamera)) return;
    const stage = gl.domElement.closest(".journey-sky")!;
    const frame = () => {
      const rect = stage.getBoundingClientRect();
      const width = size.width,
        height = size.height;
      const centerX = rect.x + rect.width / 2,
        centerY = rect.y + rect.height * 0.475;
      const scale = Math.min(height * 0.382, rect.width * 0.536);
      camera.position.set(0, 1.12, 3.25);
      const target = new Vector3(0, 0.69, 0);
      camera.lookAt(target);
      camera.fov =
        (360 / Math.PI) *
        Math.atan(height / (2 * scale * camera.position.distanceTo(target)));
      camera.setViewOffset(
        width,
        height,
        width / 2 - centerX,
        height / 2 - centerY,
        width,
        height,
      );
      camera.updateProjectionMatrix();
    };
    frame();
    const observer = new ResizeObserver(frame);
    observer.observe(stage);
    window.addEventListener("scroll", frame, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", frame);
    };
  }, [camera, size, gl]);
  useEffect(
    () => () =>
      room.traverse((m) => {
        if (m instanceof Mesh) {
          m.geometry.dispose();
          m.material.map?.dispose();
          m.material.dispose();
        }
      }),
    [room],
  );
  return (
    <>
      <color attach="background" args={["#3b2149"]} />
      <primitive object={room} />
    </>
  );
}
