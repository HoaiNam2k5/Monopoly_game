import type { BoardShape } from "./shared";
import { assetBase } from "./assetBase";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF, useAnimations } from "@react-three/drei";
import {
  memo,
  useState,
  useRef,
  useLayoutEffect,
  useMemo,
  useEffect,
  Suspense,
} from "react";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  boardOffset,
  boardScale,
  tracks,
  dieRotation,
  slot,
  frameWidth,
  frameHeight,
} from "./layout";
import type { Player, State } from "./shared";
import { tiles } from "./data";
import { houseGeometry } from "./houseGeometry";
import { colors } from "./ui";
import Effects from "./Effects";
import cfg from "./blender/config.json";
import {
  pawnReaction,
  type PreviewReaction,
  type Reaction,
} from "./pawnReaction";
import { bindPawn, duration } from "./pawnPose";
export type Quality = "low" | "medium" | "high";
type SceneProps = {
  yaw: number;
  preview?: PreviewReaction;
  g: State;
  theme: string;
  tilt: number;
  quality: Quality;
  environment: boolean;
  reduced: boolean;
  focus: number | null;
  onReady: () => void;
};
const path = (name: string) => assetBase + "/models/" + name + ".glb";
function Camera({ tilt }: { tilt: number }) {
  const cam = useThree((s) => s.camera) as T.PerspectiveCamera;
  const width = useThree((s) => s.size.width);
  useLayoutEffect(() => {
    const angle = (tilt * Math.PI) / 180;
    const d = cfg.cameraDistance;
    cam.fov = T.MathUtils.radToDeg(2 * Math.atan(frameHeight(tilt) / (2 * d)));
    cam.position.set(0, d * Math.cos(angle), d * Math.sin(angle));
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
  }, [cam, tilt, width]);
  return null;
}
function Model({ name }: { name: string }) {
  const { scene } = useGLTF(path(name));
  const obj = useMemo(() => {
    const copy = scene.clone();
    copy.traverse((child) => {
      if (child instanceof T.Mesh) {
        child.receiveShadow = true;
        child.castShadow = name !== "plinth";
      }
    });
    return copy;
  }, [scene, name]);
  return <primitive object={obj} dispose={null} />;
}
function Building({
  theme,
  level,
  color,
}: {
  theme: string;
  level: number;
  color: string;
}) {
  const { scene } = useGLTF(path(theme + "-house" + Math.min(3, level)));
  const { geometry, details } = useMemo(() => {
    const model = scene.getObjectByProperty("isMesh", true) as T.Mesh;
    return houseGeometry(model.geometry, theme, level, color);
  }, [scene, theme, level, color]);
  useEffect(
    () => () => {
      geometry.dispose();
      details.dispose();
    },
    [geometry, details],
  );
  return (
    <>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.41} />
      </mesh>
      <mesh geometry={details} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.34} />
      </mesh>
    </>
  );
}
const palette: Record<string, string> = {
  chance: "#ffe19a",
  luck: "#e0cbff",
  tax: "#ffc7ac",
  start: "#9af0bd",
  park: "#b9e5ff",
  visit: "#ffdec2",
  jail: "#ffa995",
  rail: "#e8efff",
  utility: "#c2eeed",
};
// Each cell shares its two radial seams with its neighbours, including
// the six bends. Extrude once and pack all forty solids into one draw.
function slab(points: number[][], depth: number, bevel: number) {
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
  return new T.ExtrudeGeometry(shape, {
    depth,
    bevelSegments: 2,
    bevelSize: bevel,
    bevelThickness: bevel,
  }).rotateX(-Math.PI / 2);
}
const Plinth = memo(function Plinth({
  theme,
  shape,
}: {
  theme: string;
  shape: BoardShape;
}) {
  const { corners } = tracks[shape];
  const floor: Record<string, string> = {
    dalat: "#72b983",
    hoian: "#23678c",
    dragon: "#398e81",
    space: "#34296c",
  };
  return (
    <>
      {(
        [
          [-0.56, 0.24, 1.097, "#733c45"],
          [-0.31, 0.105, 1.106, "#ffa938"],
          [-0.19, 0.11, 1.095, "#864432"],
          [-0.076, 0.04, 1.096, "#ffd074"],
          [-0.032, 0.009, 0.91, floor[theme]],
        ] as const
      ).map(([y, d, k, color]) => (
        <mesh
          key={y}
          position-y={y}
          scale={[k, k, 1]}
          receiveShadow
          rotation-x={-Math.PI / 2}
        >
          <extrudeGeometry
            args={[
              new T.Shape(corners.map(([x, z]) => new T.Vector2(x, -z))),
              {
                depth: d,
                bevelSegments: 2,
                bevelSize: 0.028,
                bevelThickness: 0.012,
              },
            ]}
          />
          <meshStandardMaterial color={color} roughness={0.63} />
        </mesh>
      ))}
    </>
  );
});
function streetGeometry(shape: BoardShape) {
  const { anchors } = tracks[shape];
  const ranges: number[] = [];
  const pieces = anchors.map((a, i) => {
    const point = (j: number, k: number) => {
      const b = anchors[(i + j + 40) % 40];
      return [(a.x + (b.x - a.x) * 0.452) * k, (a.z + (b.z - a.z) * 0.452) * k];
    };
    const piece = slab(
      [
        point(-1, 1.082),
        [a.x * 1.082, a.z * 1.082],
        point(1, 1.082),
        point(1, 0.912),
        [a.x * 0.912, a.z * 0.912],
        point(-1, 0.912),
      ],
      0.135,
      0.034,
    );
    ranges.push(piece.attributes.position.count);
    return piece;
  });
  const geometry = mergeGeometries(pieces);
  pieces.forEach((p) => p.dispose());
  geometry.setAttribute(
    "color",
    new T.BufferAttribute(
      new Float32Array(geometry.attributes.position.count * 3),
      3,
    ),
  );
  return { geometry, ranges };
}
function Rim({ g, focus }: { g: State; focus: number | null }) {
  const { geometry, ranges } = useMemo(
    () => streetGeometry(g.shape ?? "diamond"),
    [g.shape],
  );
  const active = g.players.find((p) => p.id === g.turn)?.pos;
  useLayoutEffect(() => {
    let offset = 0;
    const attr = geometry.attributes.color;
    ranges.forEach((count, i) => {
      const color = new T.Color(
        focus === i
          ? "#fff15f"
          : active === i
            ? "#ffde78"
            : (palette[tiles[i].kind] ?? "#fff8ea"),
      );
      for (let j = 0; j < count; j++)
        attr.setXYZ(offset++, color.r, color.g, color.b);
    });
    attr.needsUpdate = true;
  }, [active, focus, geometry, ranges]);
  return (
    <mesh receiveShadow geometry={geometry} position-y={-0.16}>
      <meshStandardMaterial vertexColors roughness={0.56} />
    </mesh>
  );
}

function Foot({ color, size }: { color: string; size: number }) {
  return (
    <group scale={size}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.009}>
        <circleGeometry args={[0.46, 40]} />
        <meshBasicMaterial
          transparent
          opacity={0.37}
          depthWrite={false}
          color="#431632"
        />
      </mesh>
      <mesh position-y={0.04}>
        <cylinderGeometry args={[0.385, 0.425, 0.058, 40]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position-y={0.071}>
        <ringGeometry args={[0.313, 0.344, 40]} />
        <meshBasicMaterial color="#ffe99d" />
      </mesh>
    </group>
  );
}
function residents(g: State, i: number) {
  return g.players.filter((p) => !p.rank && p.pos === i);
}
function Pawn({
  yaw,
  p,
  g,
  reduced,
  preview,
}: {
  yaw: number;
  p: Player;
  g: State;
  reduced: boolean;
  preview?: PreviewReaction;
}) {
  const { scene, animations } = useGLTF(path("pawn" + p.piece));
  const model = useMemo(() => {
    const copy = scene.clone();
    copy.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = true;
    });
    return copy;
  }, [scene]);
  const { actor, pose } = useMemo(() => bindPawn(model), [model]);
  useLayoutEffect(() => {
    if (!p.face) return;
    const blink = model.getObjectByName("Blink")!,
      mouth = model.getObjectByName("Wail")!;
    const texture = new T.TextureLoader().load(p.face);
    texture.colorSpace = T.SRGBColorSpace;
    const surface = new T.PlaneGeometry(2, 2, 14, 12);
    const vertices = surface.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i),
        y = vertices.getY(i);
      vertices.setZ(i, -0.046 * x * x - 0.032 * y * y);
    }
    const portrait = new T.Mesh(
      surface,
      new T.MeshBasicMaterial({
        map: texture,
        toneMapped: false,
        transparent: true,
        depthWrite: false,
        alphaTest: 0.025,
      }),
    );
    // Local depth just in front of each model's nose or beak.
    const depth = [0.32, 0.322, 0.325, 0.32, 0.366, 0.401, 0.317, 0.314][
      p.piece
    ];
    portrait.position.set(0, p.piece === 6 ? 0.005 : -0.04, depth);
    portrait.scale.set(0.27, 0.24, 1);
    blink.parent!.add(portrait);
    blink.visible = mouth.visible = false;
    return () => {
      blink.visible = mouth.visible = true;
      portrait.removeFromParent();
      texture.dispose();
      portrait.geometry.dispose();
      portrait.material.dispose();
    };
  }, [model, p.face, p.piece]);
  const { actions, names } = useAnimations(animations, model);
  const group = useRef<T.Group>(null!);
  const at = residents(g, p.pos);
  const { anchors } = tracks[g.shape ?? "diamond"];
  const dest = slot(
    p.pos,
    at.indexOf(p),
    at.length,
    !!g.properties[p.pos]?.level,
    yaw,
    g.shape,
  );
  const travel = useRef({
    seq: g.move?.seq,
    time: 0,
    from: dest,
    steps: [] as number[],
  });
  const reaction = useRef({
    previous: g,
    preview,
    kind: null as Reaction | null,
    t: 0,
    clock: p.color * 0.71,
  });
  useEffect(() => {
    const finish = () => {
      if (document.hidden) {
        travel.current.time = Infinity;
        reaction.current.kind = null;
      }
    };
    document.addEventListener("visibilitychange", finish);
    return () => document.removeEventListener("visibilitychange", finish);
  }, []);

  useEffect(() => {
    const clip = actions[names[0]];
    if (!reduced) clip?.play();
    return () => {
      clip?.stop();
    };
  }, [actions, names, reduced]);
  useLayoutEffect(() => {
    const r = reaction.current;
    const event =
      preview && preview !== r.preview && preview.id === p.id
        ? preview.kind
        : pawnReaction(r.previous, g, p);
    r.previous = g;
    r.preview = preview;
    if (event) {
      r.kind = event;
      r.t = 0;
    }
    if (reduced || document.hidden) r.kind = null;
    const a = travel.current;
    if (!g.move) {
      a.steps = [];
      a.seq = undefined;
    } else if (g.move.id === p.id && g.move.seq !== a.seq) {
      a.seq = g.move?.seq;
      // Preserve unfinished steps on quick bonus turns.
      a.steps = reduced
        ? []
        : [
            ...a.steps.slice(
              Math.floor(
                a.time / Math.min(0.15, 1.8 / Math.max(1, a.steps.length)),
              ),
            ),
            ...g.move.path,
          ];
      a.from = {
        x: group.current.position.x,
        z: group.current.position.z,
        scale: dest.scale,
      };
      a.time = document.hidden ? Infinity : 0;
    }
    if (reduced) a.steps = [];
    if (!a.steps.length) group.current.position.set(dest.x, 0.01, dest.z);
  }, [g, p, preview, dest.x, dest.z, reduced]);
  useFrame((_, dt) => {
    const a = travel.current,
      step = Math.min(0.15, 1.8 / Math.max(1, a.steps.length));
    a.time += dt;
    const index = Math.floor(a.time / step);
    let heading = 0;
    if (index < a.steps.length) {
      const from = index ? anchors[a.steps[index - 1]] : a.from;
      const to = index === a.steps.length - 1 ? dest : anchors[a.steps[index]];
      const f = a.time / step - index;
      heading =
        Math.sign(to.x - from.x) * Math.min(1, Math.abs(to.x - from.x) * 1.5);
      group.current.position.set(
        T.MathUtils.lerp(from.x, to.x, f),
        0.01,
        T.MathUtils.lerp(from.z, to.z, f),
      );
    } else if (a.steps.length) {
      a.steps = [];
      group.current.position.set(dest.x, 0.01, dest.z);
    }
    const r = reaction.current;
    // A purchase or rent can arrive while the pawn is still in transit.
    // Start its timer only after the final landing.
    if (!reduced) r.clock += Math.min(dt, 0.1);
    if (!a.steps.length && r.kind) {
      r.t += Math.min(dt, 0.1);
      if (r.t >= duration[r.kind]) r.kind = null;
    }
    pose(
      r.clock,
      a.steps.length ? a.time / step : null,
      heading,
      r.kind,
      r.t,
      reduced,
    );
  });
  return (
    <group ref={group} rotation-y={-yaw} scale={dest.scale}>
      <Foot color={colors[p.color]} size={1} />
      <primitive object={actor} dispose={null} />
    </group>
  );
}

function Die({
  index,
  g,
  reduced,
}: {
  index: number;
  g: State;
  reduced: boolean;
}) {
  const mesh = useRef<T.Group>(null!);
  const roll = useRef({ seq: g.move?.seq, t: 1 });
  const [rx, rz] = dieRotation(g.dice[index] || 1);
  useFrame((_, dt) => {
    const r = roll.current;
    if (r.seq !== g.move?.seq) {
      r.seq = g.move?.seq;
      r.t = 0;
    }
    r.t = reduced ? 1 : Math.min(1, r.t + dt * 1.75);
    const spin = (1 - r.t) ** 2 * Math.PI * 2;
    mesh.current.rotation.set(rx + spin * 2, 0, rz + (index ? spin : -spin));
    mesh.current.position.y =
      cfg.dieSide / 2 +
      0.11 +
      Math.abs(Math.sin(2 * Math.PI * r.t)) * (1 - r.t) * 0.85;
  });
  return (
    <group position-x={index ? 0.58 : -0.58} rotation-y={index ? 0.21 : -0.19}>
      <group ref={mesh}>
        <Model name="die" />
      </group>
    </group>
  );
}
function Loaded({ onReady }: { onReady: () => void }) {
  useEffect(() => {
    onReady();
  }, [onReady]);
  return null;
}
function Scene({
  yaw,
  preview,
  g,
  theme,
  tilt,
  quality,
  environment,
  reduced,
  focus,
  onReady,
}: SceneProps) {
  const shape = g.shape ?? "diamond";
  const { anchors, sceneryScale, sceneryYaw, depth, gardens } = tracks[shape];
  return (
    <>
      <Camera tilt={tilt} />
      <hemisphereLight args={["#fffaff", "#c5acff", 1.31]} />
      <directionalLight
        castShadow
        shadow-mapSize-width={quality === "high" ? 2048 : 1024}
        shadow-mapSize-height={quality === "high" ? 2048 : 1024}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-normalBias={0.024}
        shadow-bias={-0.0003}
        position={[-5, 10, 4]}
        intensity={1.84}
        color={theme === "space" ? "#ffedff" : "#fff0de"}
      />
      <directionalLight
        position={[4, 4, -5]}
        intensity={1.12}
        color={theme === "space" ? "#83dfff" : "#ffdcab"}
      />
      <group
        position-z={boardOffset}
        rotation-y={yaw}
        scale={boardScale(tilt, yaw, shape)}
      >
        <Plinth shape={shape} theme={theme} />
        <Rim g={g} focus={focus} />
        <group rotation-y={sceneryYaw}>
          <group position-y={0.105} position-x={-2.14}>
            <Model name="chance" />
          </group>
          <group position-y={0.105} position-x={2.14}>
            <Model name="luck" />
          </group>
        </group>
        {[0, 1].map((i) => (
          <Die key={i} index={i} g={g} reduced={reduced} />
        ))}
        {g.players
          .filter((p) => !p.rank)
          .map((p) => (
            <Pawn
              yaw={yaw}
              preview={preview}
              key={p.id}
              p={p}
              g={g}
              reduced={reduced}
            />
          ))}
        <Suspense fallback={null}>
          {gardens &&
            [0, Math.PI].map((angle) => (
              <group key={angle} rotation-y={angle}>
                <group scale={0.72} position-x={4.45} position-y={-0.018}>
                  <Model name={theme + "-garden"} />
                </group>
              </group>
            ))}
          <group scale={[sceneryScale, 1, depth * sceneryScale]}>
            <group rotation-y={sceneryYaw}>
              <Model name={theme} />
            </group>
          </group>
          {tiles.map(({ id }) => {
            const item = g.properties[id];
            if (!item?.level) return null;
            const owner = g.players.find((p) => p.id === item.owner);
            if (!owner) return null;
            const occupants = residents(g, id).length;
            const point = occupants
              ? slot(id, 0, occupants + 1, false, yaw, shape)
              : { ...anchors[id], scale: 1 };
            return (
              <group
                key={id}
                rotation-y={-yaw}
                position={[point.x, 0.015, point.z]}
                scale={Math.min(0.72, point.scale * 0.9)}
              >
                <Building
                  theme={theme}
                  level={item.level}
                  color={colors[owner.color]}
                />
              </group>
            );
          })}
        </Suspense>
      </group>
      <Suspense fallback={null}>
        {environment && (
          <Effects theme={theme} quality={quality} reduced={reduced} />
        )}
        <Loaded onReady={onReady} />
      </Suspense>
    </>
  );
}
export default function Diorama(props: SceneProps) {
  const [visible, show] = useState(!document.hidden);
  useEffect(() => {
    const change = () => show(!document.hidden);
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, []);
  return (
    <Canvas
      shadows={props.quality !== "low"}
      camera={{ position: [0, 22, 10], near: 0.1, far: 80 }}
      flat
      style={{ aspectRatio: frameWidth + "/" + frameHeight(props.tilt) }}
      dpr={{ low: 1, medium: 1.6, high: 2 }[props.quality]}
      gl={{ antialias: true, alpha: true }}
      frameloop={!visible ? "never" : props.reduced ? "demand" : "always"}
    >
      <Suspense fallback={null}>
        <Scene {...props} />
      </Suspense>
    </Canvas>
  );
}
