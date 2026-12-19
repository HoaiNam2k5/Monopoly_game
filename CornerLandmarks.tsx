import { memo, useMemo, useEffect } from "react";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { cornerKinds, landmarkPosition } from "./layout";

const ink = "#172039",
  steel = "#526580",
  stone = "#abb6cc",
  white = "#fff8df",
  red = "#ec3841",
  blue = "#2178ed",
  gold = "#ffb637";

// Model in local coordinates, facing +Z. Batch the details of each building.
function buildCorner(kind: (typeof cornerKinds)[number]) {
  const parts: T.BufferGeometry[] = [];
  function put(
    source: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: string,
  ) {
    const g = source.toNonIndexed();
    g.translate(x, y, z);
    g.deleteAttribute("uv");
    const paint = new T.Color(color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) paint.toArray(colors, i);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(g);
  }
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
    angle = 0,
  ) {
    put(new T.BoxGeometry(w, h, d).rotateZ(angle), x, y, z, c);
  }
  function lamp(x: number, y: number, z: number, c: string) {
    put(new T.SphereGeometry(0.06, 10, 6), x, y, z, c);
  }
  function tower(x: number, z: number) {
    box(x, 0.32, z, 0.25, 0.55, 0.26, steel);
    for (const side of [-1, 1]) {
      box(x, 0.34, z + side * 0.132, 0.1, 0.19, 0.012, ink);
      box(x, 0.34, z + side * 0.14, 0.026, 0.19, 0.014, stone);
    }
    box(x, 0.57, z, 0.32, 0.07, 0.32, ink);
    box(x, 0.69, z, 0.265, 0.18, 0.265, "#ffcf65");
    for (const i of [-1, 1])
      for (const j of [-1, 1])
        box(x + i * 0.123, 0.69, z + j * 0.123, 0.035, 0.19, 0.035, steel);
    box(x, 0.79, z, 0.36, 0.04, 0.36, ink);
    put(
      new T.CylinderGeometry(0.065, 0.26, 0.13, 4).rotateY(Math.PI / 4),
      x,
      0.87,
      z,
      "#38538a",
    );
  }
  function prison(checkpoint: boolean) {
    box(0, 0.29, -0.085, 0.89, 0.46, 0.36, stone);
    box(0, 0.52, -0.085, 0.94, 0.066, 0.4, steel);
    box(0, 0.57, -0.085, 0.9, 0.036, 0.375, white);
    for (const side of [-1, 1]) {
      const z = -0.085 + side * 0.19;
      box(0, 0.293, z, 0.55, 0.43, 0.028, ink);
      for (let i = -2; i <= 2; i++)
        box(i * 0.102, 0.285, z + side * 0.026, 0.032, 0.41, 0.026, stone);
      for (const y of [0.16, 0.396])
        box(0, y, z + side * 0.045, 0.54, 0.033, 0.03, steel);
      for (const x of [-0.31, 0.31]) box(x, 0.27, z, 0.08, 0.48, 0.066, white);
    }
    tower(-0.385, -0.084);
    if (!checkpoint) {
      tower(0.385, -0.084);
      // Wire coils read against the pale parapet, even at a high camera angle.
      for (let i = -2; i <= 2; i++)
        put(
          new T.TorusGeometry(0.056, 0.01, 5, 12),
          i * 0.088,
          0.646,
          0.055,
          steel,
        );
      for (const x of [-0.31, 0.31]) {
        for (const y of [0.14, 0.26, 0.38])
          box(x, y, 0.14, 0.081, 0.015, 0.01, steel);
      }
      for (const x of [-0.32, 0.32])
        box(x, 0.078, 0.247, 0.29, 0.01, 0.042, gold);
      put(new T.TorusGeometry(0.059, 0.018, 6, 12), 0, 0.335, 0.185, gold);
      box(0, 0.248, 0.185, 0.18, 0.132, 0.058, gold);
      box(0, 0.251, 0.217, 0.03, 0.068, 0.01, ink);
      for (const x of [-0.414, 0.414]) lamp(x, 0.48, 0.108, white);
    } else {
      box(0.385, 0.32, 0.07, 0.18, 0.5, 0.23, red);
      box(0.385, 0.39, 0.192, 0.133, 0.174, 0.02, ink);
      box(0.385, 0.578, 0.07, 0.24, 0.04, 0.28, white);
      lamp(0.385, 0.635, 0.07, blue);
      lamp(0.16, 0.64, -0.065, red);
      box(-0.41, 0.2, 0.265, 0.104, 0.3, 0.102, gold);
      for (let i = 0; i < 9; i++)
        box(
          -0.41 + i * 0.101,
          0.31 + i * 0.023,
          0.28,
          0.105,
          0.09,
          0.06,
          i % 2 ? white : red,
          0.224,
        );
    }
  }
  function parking() {
    for (const x of [-0.12, 0.42]) box(x, 0.076, 0, 0.024, 0.01, 0.6, white);
    box(-0.32, 0.3, 0, 0.056, 0.5, 0.056, stone);
    box(-0.32, 0.58, 0, 0.42, 0.44, 0.082, white);
    box(-0.32, 0.58, 0, 0.38, 0.4, 0.09, blue);
    box(-0.39, 0.58, 0, 0.055, 0.29, 0.105, white);
    for (const y of [0.58, 0.7]) box(-0.32, y, 0, 0.17, 0.05, 0.108, white);
    box(-0.24, 0.64, 0, 0.05, 0.155, 0.104, white);
    for (const x of [-0.035, 0.335])
      for (const z of [-0.155, 0.155])
        put(
          new T.CylinderGeometry(0.083, 0.083, 0.06, 10).rotateZ(Math.PI / 2),
          x,
          0.156,
          z,
          ink,
        );
    box(0.15, 0.228, 0, 0.4, 0.142, 0.57, red);
    box(0.15, 0.34, -0.025, 0.35, 0.14, 0.32, ink);
    box(0.15, 0.426, -0.025, 0.34, 0.05, 0.255, red);
    for (const x of [0.03, 0.27]) box(x, 0.24, 0.29, 0.085, 0.055, 0.02, white);
  }
  function start() {
    for (const i of [-1, 1]) {
      box(i * 0.4, 0.35, 0, 0.104, 0.62, 0.16, red);
      box(i * 0.4, 0.147, 0, 0.16, 0.16, 0.23, gold);
      lamp(i * 0.4, 0.766, 0, gold);
      box(i * 0.084, 0.08, 0.17, 0.222, 0.014, 0.052, gold);
    }
    box(0, 0.61, 0, 1, 0.25, 0.15, gold);
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 2; j++)
        box(
          (i - 4.5) * 0.094,
          0.565 + j * 0.094,
          0,
          0.094,
          0.094,
          0.164,
          (i + j) % 2 ? white : ink,
        );
  }
  box(0, 0.036, 0, 1.06, 0.06, 0.68, ink);
  box(0, 0.068, 0, 1.016, 0.014, 0.636, steel);
  switch (kind) {
    case "visit":
      prison(false);
      break;
    case "jail":
      prison(true);
      break;
    case "park":
      parking();
      break;
    case "start":
      start();
      break;
  }
  return mergeGeometries(parts);
}

const Landmark = memo(function Landmark({
  kind,
}: {
  kind: (typeof cornerKinds)[number];
}) {
  const geometry = useMemo(() => buildCorner(kind), [kind]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.8} />
    </mesh>
  );
});
export function CornerLandmarks({ yaw, tilt }: { yaw: number; tilt: number }) {
  return (
    <>
      {cornerKinds.map((kind, i) => {
        const { x, z } = landmarkPosition(i * 10, yaw, tilt);
        return (
          <group key={kind} position={[x, 0, z]} rotation-y={-yaw} scale={0.92}>
            <Landmark kind={kind} />
          </group>
        );
      })}
    </>
  );
}
