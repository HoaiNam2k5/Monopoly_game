import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import { assetBase } from "./assetBase";
import { useEffect, useMemo, useRef } from "react";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  AnimationMixer,
  DataTexture,
  AdditiveBlending,
  LinearFilter,
  Group,
  InstancedMesh,
  Object3D,
  Color,
} from "three";

import { firefly, fly, orbit, type Flyer } from "./flight";
type Props = {
  theme: string;
  quality: "low" | "medium" | "high";
  reduced: boolean;
};
type Wildlife = Flyer | "lantern";
const { PI, sin, cos } = Math;

function Actor({
  kind,
  index = 0,
  time,
  reduced,
}: {
  kind: Wildlife;
  index?: number;
  time: { current: number };
  reduced: boolean;
}) {
  const { scene, animations } = useGLTF(assetBase + "/models/" + kind + ".glb");
  const model = useMemo(
    () => (kind === "guardian" ? cloneSkeleton(scene) : scene.clone()),
    [kind, scene],
  );
  const mixer = useMemo(() => new AnimationMixer(model), [model]);
  const root = useRef<Group>(null!);
  useEffect(() => {
    for (const clip of animations) mixer.clipAction(clip).play();
    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(model);
    };
  }, [mixer, animations]);
  useFrame(({ camera }, dt) => {
    const obj = root.current;
    if (!reduced && !document.hidden) {
      mixer.update(Math.min(0.06, dt));
    }
    const t = time.current;
    if (kind === "lantern") {
      obj.position.set(-3 + index, 1.1, -2.1);
      obj.rotation.z = 0.18 * sin(t * 1.56 + index);
      obj.scale.setScalar(0.52);
    } else {
      fly(
        obj,
        kind,
        index,
        t,
        Math.atan2(camera.position.z, camera.position.y),
      );
    }
  });
  return (
    <group ref={root}>
      <primitive object={model} dispose={null} />
    </group>
  );
}

// Shared geometry for flower lights, glitter, fog banks, and waterfall spray.
type Kind =
  | "mist"
  | "sun"
  | "lotus"
  | "firefly"
  | "spray"
  | "cloud"
  | "star"
  | "meteor"
  | "rocks"
  | "aura";
function Particles({
  kind,
  count,
  reduced,
}: {
  kind: Kind;
  count: number;
  reduced: boolean;
}) {
  const mesh = useRef<InstancedMesh>(null!);
  const cursor = useMemo(() => new Object3D(), []);
  const clock = useRef(0);
  const palette: Record<Kind, string[]> = {
    mist: ["#fffaff"],
    sun: ["#fff5be"],
    lotus: ["#ff5b9c", "#fff7ae", "#ffb642"],
    firefly: ["#fff092"],
    spray: ["#abfffa", "#f6ffff"],
    cloud: ["#f2fffd"],
    star: ["#fff7ce", "#97ffff", "#ffa8fd"],
    meteor: ["#fff5c0"],
    rocks: ["#9e83c4", "#72678f"],
    aura: ["#fff8ab", "#a6ffe1"],
  };
  useEffect(() => {
    const colors = palette[kind];
    for (let i = 0; i < count; i++)
      mesh.current.setColorAt(i, new Color(colors[i % colors.length]));
    if (mesh.current.instanceColor)
      mesh.current.instanceColor.needsUpdate = true;
  }, [kind, count]);
  useFrame(({ camera }, delta) => {
    if (!reduced && !document.hidden) clock.current += Math.min(delta, 0.06);
    const t = clock.current;
    for (let i = 0; i < count; i++) {
      const { position: p, scale: s, rotation: r } = cursor;
      const a = t + i * 2.39996,
        sign = i % 2 ? 1 : -1;
      r.set(0, 0, 0);
      switch (kind) {
        case "mist":
          p.set(
            2.3 * sin(t * 0.17 + i),
            0.55 + 0.15 * cos(a * 0.5),
            -3.4 + (i % 3) * 0.47,
          );
          s.set(1.23, 0.23, 0.42);
          break;
        case "sun":
          p.set(-3.55 + i * 0.58, 1.28, -2.55 + i * 0.24);
          s.set(0.13, 2 + 0.25 * sin(a * 0.5), 0.12);
          r.z = 0.52;
          break;
        case "firefly":
          firefly(p, i, a);
          s.setScalar(0.027 + 0.017 * sin(a * 1.7));
          break;
        case "lotus": {
          const k = Math.floor(i / 7);
          const petal = i % 7;
          const ang = (petal * PI) / 3;
          const x = ((k * 2 + t * 0.18) % 6) - 2.8;
          const z = k % 2 ? -0.48 : 0.48;
          p.set(
            x + (petal ? 0.097 * cos(ang) : 0),
            petal ? 0.086 : 0.145,
            z + (petal ? 0.097 * sin(ang) : 0),
          );
          s.set(0.07, petal ? 0.04 : 0.088, 0.047);
          r.y = -ang;
          break;
        }
        case "spray": {
          const f = (i * 0.256 + t * 0.93) % 1;
          p.set(
            3.6 * sign + 0.195 * sin(i * 1.35),
            0.87 - 0.77 * f * f,
            -1.65 + f * 0.46,
          );
          s.set(0.035, 0.07 + 0.05 * f, 0.041);
          r.x = -0.48;
          break;
        }
        case "aura":
          p.set(
            3.66 * sin(a * 0.45),
            0.55 + 0.35 * sin(a),
            3.5 * cos(a * 0.45),
          );
          s.setScalar(0.036 + 0.015 * cos(a * 1.5));
          break;
        case "cloud":
          p.set(
            sign * (6.34 + 0.24 * cos(t * 0.25 + i)),
            0.1,
            3.85 * sin(i * 1.31) + 0.46 * sin(t * 0.27 + i),
          );
          s.set(0.49, 0.25, 0.65);
          break;
        case "star":
          orbit(
            p,
            t - 1.02 - i * 0.069,
            Math.atan2(camera.position.z, camera.position.y),
          );
          p.x += 0.16 * sin(i * 12.49);
          p.z += 0.14 * cos(i * 2.7);
          p.y += 0.06 * sin(a * 2);
          s.setScalar((0.056 + 0.013 * sin(a * 1.9)) * (1 - i / count));
          break;
        case "meteor": {
          const f = ((t + 4) % 12) - i * 0.014;
          p.set(-6.72 + f * 0.82, 1, -5.8 + f * 6.2);
          s.setScalar(f > 0 && f < 1 && !reduced ? 0.079 * (1 - i / count) : 0);
          break;
        }
        case "rocks":
          p.set(sign * (6.74 + 0.13 * sin(a * 0.35)), 0.1, 4.3 * sin(i * 1.75));
          s.setScalar(0.095 + (i % 3) * 0.052);
          r.set(a * 0.26, a * 0.34, i);
          break;
      }
      cursor.updateMatrix();
      mesh.current.setMatrixAt(i, cursor.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  const opacity =
    kind === "mist"
      ? 0.125
      : kind === "sun"
        ? 0.09
        : kind === "cloud"
          ? 0.62
          : 1;
  return (
    <instancedMesh
      key={count}
      ref={mesh}
      args={[undefined, undefined, count]}
      frustumCulled={false}
    >
      {kind === "rocks" ? (
        <icosahedronGeometry args={[1, 0]} />
      ) : (
        <sphereGeometry args={[1, 8, 6]} />
      )}
      {kind === "rocks" ? (
        <meshStandardMaterial />
      ) : (
        <meshBasicMaterial
          transparent={opacity < 1}
          opacity={opacity}
          depthWrite={opacity === 1}
          toneMapped={false}
        />
      )}
    </instancedMesh>
  );
}

// Billboard lights share a radial falloff texture. No fullscreen bloom pass.
function Halos({ theme }: { theme: string }) {
  const map = useMemo(() => {
    const pixels = new Uint8Array(64 * 64 * 4);
    for (let i = 0; i < 4096; i++) {
      const d = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32;
      pixels.set(
        [255, 255, 255, Math.round(255 * Math.max(0, 1 - d) ** 2.8)],
        i * 4,
      );
    }
    const tex = new DataTexture(pixels, 64, 64);
    tex.magFilter = LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }, []);
  useEffect(() => () => map.dispose(), [map]);
  const points: [number, number, number, number, string][] = [];
  for (const side of [-1, 1]) {
    if (theme === "hoian") {
      for (const z of [-1.23, 1.41])
        points.push([side * 3.99, 0.92, z, 1.55, "#ffa024"]);
      for (let i = 0; i < 7; i++)
        points.push([side * (0.25 + i * 0.5), 0.4, 4, 0.84, "#ff7925"]);
    } else if (theme === "dalat") {
      points.push(
        [side * 2.94, 0.9, -1.81, 1.24, "#ffb735"],
        [side * 3.22, 0.9, 2.29, 1.24, "#ffb735"],
      );
    } else if (theme === "space") {
      for (const z of [-3.45, 3.45])
        points.push([side * 3.36, 1, z, 1.75, "#6deeff"]);
    } else points.push([side * 3.56, 0.3, -1.2, 1.95, "#80ffff"]);
  }
  if (theme === "hoian")
    for (let i = -3; i <= 3; i++) points.push([i, 1.1, -2.1, 1.32, "#ff931c"]);
  return (
    <>
      {points.map(([x, y, z, size, color], i) => (
        <sprite key={i} position={[x, y, z]} scale={size}>
          <spriteMaterial
            map={map}
            color={color}
            transparent
            blending={AdditiveBlending}
            depthWrite={false}
            depthTest={false}
          />
        </sprite>
      ))}
    </>
  );
}
export default function Effects({ theme, quality, reduced }: Props) {
  // Keep newcomers in formation after changing the quality mid-flight.
  const time = useRef(0);
  useFrame((_, dt) => {
    if (!reduced && !document.hidden) time.current += Math.min(0.06, dt);
  }, -1);
  const n = { low: 1, medium: 2, high: 3 }[quality];
  const actors = (kind: Wildlife, count: number) =>
    Array.from({ length: count }, (_, index) => (
      <Actor
        time={time}
        key={kind + index}
        kind={kind}
        index={index}
        reduced={reduced}
      />
    ));
  const particles = (kind: Kind, count: number) => (
    <Particles key={kind} kind={kind} count={count} reduced={reduced} />
  );
  switch (theme) {
    case "dalat":
      return (
        <>
          <Halos theme={theme} />
          {actors("butterfly", n + 1)}
          {actors("bird", n)}
          {particles("mist", n * 3)}
          {particles("sun", n + 1)}
        </>
      );
    case "hoian":
      return (
        <>
          <Halos theme={theme} />
          {actors("lantern", 7)}
          {particles("lotus", 21)}
          {particles("firefly", n * 9)}
        </>
      );
    case "space":
      return (
        <>
          <Halos theme={theme} />
          {actors("whale", 1)}
          {particles("star", n * 7)}
          {particles("rocks", n * 3)}
          {particles("meteor", n * 5)}
        </>
      );
    case "dragon":
      return (
        <>
          <Halos theme={theme} />
          {actors("guardian", 1)}
          {particles("cloud", n * 4)}
          {particles("spray", n * 14)}
          {particles("aura", n * 8)}
        </>
      );
    default:
      return null;
  }
}
