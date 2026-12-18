import { openingMs, type BoardShape } from "./shared";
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
import { StreetDistrict } from "./StreetDistrict";
import { paintBoard, boardSpan } from "./boardPaint";
import {
  boardOffset,
  cornerTuck,
  boardScale,
  tracks,
  dieRotation,
  rotate,
  laneRadius,
  frameWidth,
  frameHeight,
} from "./layout";
import type { Player, State } from "./shared";
import { tiles } from "./data";
import { houseGeometry } from "./houseGeometry";
import { colors, houses, diceStyles, diceSkin } from "./ui";
import Effects from "./Effects";
import cfg from "./blender/config.json";
import {
  pawnReaction,
  type PreviewReaction,
  type Reaction,
} from "./pawnReaction";
import { cel } from "./pawnStyle";
import { bindPawn, duration } from "./pawnPose";
export type Quality = "low" | "medium" | "high";
type SceneProps = {
  hideCast?: boolean;
  openingStart: number | null;
  seats: number[];
  yaw: number;
  preview?: PreviewReaction;
  g: State;
  theme: string;
  tilt: number;
  quality: Quality;
  environment: boolean;
  reduced: boolean;

  onReady: () => void;
};
const path = (name: string) => assetBase + "/models/" + name + ".glb";
function pawnPath(p: Pick<Player, "look" | "piece">) {
  return path(
    "pawn" +
      p.piece +
      (p.look && p.look.gender !== "default" ? p.look.gender : ""),
  );
}
// Warm the same loader cache that the scene will read after matchmaking.
export function preloadMatch(g: State) {
  if (g.world) {
    useGLTF.preload(path(g.world));
    if (tracks[g.shape ?? "diamond"].gardens)
      useGLTF.preload(path(g.world + "-garden"));
  }
  for (const name of ["chance", "luck", "die"]) useGLTF.preload(path(name));
  for (const p of g.players) useGLTF.preload(pawnPath(p));
}
function Camera({
  tilt,
  openingStart,
  shape,
}: Pick<SceneProps, "tilt" | "openingStart"> & { shape: BoardShape }) {
  const cam = useThree((s) => s.camera) as T.PerspectiveCamera;
  const width = useThree((s) => s.size.width);
  const height = useThree((s) => s.size.height);
  const canvas = useThree((s) => s.gl.domElement);
  const labels = useRef<
    { el: HTMLElement; point: T.Vector3; x: number; y: number }[]
  >([]);
  const screen = useMemo(() => new T.Vector3(), []);
  useLayoutEffect(() => {
    const angle = (tilt * Math.PI) / 180;
    const d = cfg.cameraDistance;
    cam.zoom = 1;
    // Portrait phones extend the canvas vertically for the two rows of heroes.
    // Preserve the original projection of the central board and its DOM labels.
    const boardHeight = frameHeight(tilt);
    const tall =
      shape === "rectangle" && height / width > boardHeight / frameWidth + 0.15;
    const viewHeight = tall ? (frameWidth * height) / width : boardHeight;
    cam.fov = T.MathUtils.radToDeg(2 * Math.atan(viewHeight / (2 * d)));
    cam.position.set(0, d * Math.cos(angle), d * Math.sin(angle));
    cam.lookAt(0, 0, 0);
    cam.updateProjectionMatrix();
    if (openingStart === null) return;
    // Resolve the normal screen anchors back onto the tabletop once.
    // Project them through the moving camera without triggering React renders.
    cam.updateMatrixWorld();
    const ray = new T.Raycaster();
    const stage = canvas.closest(".table-stage")!;
    labels.current = Array.from(
      stage.querySelectorAll<HTMLElement>(".plot-label, .deck3"),
      (el) => {
        const x = parseFloat(el.style.left) / 100;
        const y = parseFloat(el.style.top) / 100;
        const nx = ((x * 2 - 1) * frameWidth) / (viewHeight * cam.aspect);
        const ny = ((1 - y * 2) * boardHeight) / viewHeight;
        ray.setFromCamera(new T.Vector2(nx, ny), cam);
        const level = el.classList.contains("deck3")
          ? 0.45 * boardScale(tilt, 0, shape)
          : 0;
        const plane = new T.Plane(new T.Vector3(0, 1, 0), -level);
        const point = ray.ray.intersectPlane(plane, new T.Vector3())!;
        return {
          el,
          point,
          x: ((1 + nx) * width) / 2,
          y: ((1 - ny) * height) / 2,
        };
      },
    );
    return () => {
      labels.current.forEach(({ el }) => el.style.removeProperty("transform"));
      labels.current = [];
    };
  }, [cam, tilt, width, height, canvas, openingStart, shape]);
  useFrame(() => {
    if (openingStart === null) return;
    const progress = (performance.now() - openingStart) / openingMs;
    const close = 1 - T.MathUtils.smoothstep(progress, 0.31, 0.735);
    const a = tracks[shape].anchors[0];
    const focus = close * boardScale(tilt, 0, shape) * 0.66;
    const x = a.x * focus;
    const z = a.z * focus + boardOffset * close;
    const pitch = T.MathUtils.degToRad(tilt + close * 8);
    const orbit = -0.24 * close;
    const radius = cfg.cameraDistance * Math.sin(pitch);
    cam.zoom = 1 + close * 0.52;
    cam.position.set(
      x + radius * Math.sin(orbit),
      cfg.cameraDistance * Math.cos(pitch),
      z + radius * Math.cos(orbit),
    );
    cam.lookAt(x, 0, z);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    for (const label of labels.current) {
      screen.copy(label.point).project(cam);
      const dx = ((1 + screen.x) * width) / 2 - label.x;
      const dy = ((1 - screen.y) * height) / 2 - label.y;
      label.el.style.transform = `translate(${dx}px,${dy}px) scale(${1 + close * 0.34})`;
    }
  });
  return null;
}

const dieMaterials = diceStyles.map((pair) =>
  pair.map((color) => new T.MeshStandardMaterial({ color, roughness: 0.37 })),
);
export function Model({ name, skin = 0 }: { name: string; skin?: number }) {
  const { scene } = useGLTF(path(name));
  const obj = useMemo(() => {
    const copy = scene.clone();
    copy.traverse((child) => {
      if (child instanceof T.Mesh) {
        if (skin)
          child.material =
            dieMaterials[skin][/porcelain/i.test(child.material.name) ? 0 : 1];
        child.receiveShadow = true;
        child.castShadow = name !== "plinth";
      }
    });
    return copy;
  }, [scene, name, skin]);
  return <primitive object={obj} dispose={null} />;
}
export function Building({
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
const Plinth = memo(function Plinth({
  theme,
  shape,
}: {
  theme: string;
  shape: BoardShape;
}) {
  const { corners } = tracks[shape];
  const texture = useMemo(() => {
    const map = new T.CanvasTexture(paintBoard(theme, shape, 2048));
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }, [theme, shape]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <>
      {(
        [
          [-0.47, 0.25, 1.089, "#163650"],
          [-0.205, 0.065, 1.093, "#ecc077"],
          [-0.13, 0.1, 1.099, "#295572"],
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
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[boardSpan, boardSpan]} />
        <meshBasicMaterial map={texture} alphaTest={0.5} toneMapped={false} />
      </mesh>
    </>
  );
});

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
export function usePawnModel(
  p: Pick<Player, "look" | "piece" | "face">,
  reduced: boolean,
  onStage = false,
) {
  const { scene, animations } = useGLTF(pawnPath(p));
  const model = useMemo(() => {
    const copy = scene.clone();
    copy.traverse((o) => {
      if (o instanceof T.Mesh) o.castShadow = !onStage;
    });
    cel(copy, p.look?.outfit);
    return copy;
  }, [scene, p.look?.outfit, onStage]);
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
    const depth = [0.297, 0.297, 0.297, 0.297, 0.366, 0.401, 0.317, 0.314][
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

  useEffect(() => {
    const clip = actions[names[0]];
    if (!reduced) clip?.play();
    return () => {
      clip?.stop();
    };
  }, [actions, names, reduced]);

  return { actor, pose };
}

// A camera-relative layer keeps the large players facing inwards while the board turns.
function Seat({
  p,
  seat,
  g,
  preview,
  reduced,
  tilt,
  yaw,
}: Pick<SceneProps, "g" | "preview" | "reduced" | "tilt" | "yaw"> & {
  p: Player;
  seat: number;
}) {
  const { actor, pose } = usePawnModel(p, reduced, true);
  const mobile = useThree((state) => state.size.width <= 600);
  const active = p.id === g.turn;
  const right = seat === 1 || seat === 2;
  const top = seat < 2;
  const edge = g.shape === "rectangle";
  const tall = useThree(
    (state) =>
      state.size.height / state.size.width >
      frameHeight(tilt) / frameWidth + 0.15,
  );
  const turn = cornerTuck(yaw);
  const tuck = g.shape === "square" ? 1 : g.shape === "diamond" ? turn : 0;
  const wide = g.shape === "octagon" || g.shape === "circle";
  const inset = T.MathUtils.lerp(
    wide ? 0.097 : mobile ? 0.145 : 0.163,
    0.059,
    tuck,
  );
  const x =
    (right ? 1 : -1) * (edge ? (tall ? 0.4 : 0.575) : 0.5 - inset) * frameWidth;
  const y = edge
    ? tall
      ? top
        ? frameHeight(tilt) / 2 + 0.035 * frameWidth
        : -frameHeight(tilt) / 2 - 0.173 * frameWidth
      : (top ? 0.235 : -0.245) * frameHeight(tilt)
    : (top ? (mobile ? 0.19 : 0.216) : mobile ? -0.311 : -0.348) *
      frameHeight(tilt);
  const size = edge
    ? frameWidth * (tall ? 0.14 : 0.116)
    : frameWidth *
      T.MathUtils.lerp(wide ? 0.09 : mobile ? 0.094 : 0.102, 0.079, tuck);
  const reaction = useRef({
    previous: g,
    preview,
    kind: null as Reaction | null,
    t: 0,
    clock: p.color * 0.71,
  });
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
  }, [g, p, preview, reduced]);
  useFrame((_, dt) => {
    const r = reaction.current;
    if (!reduced) r.clock += Math.min(dt, 0.1);
    if (r.kind) {
      r.t += dt;
      if (r.t >= duration[r.kind]) r.kind = null;
    }
    // Leave room for the nameplates above the two far pedestals.
    pose(
      r.clock,
      null,
      0,
      r.kind,
      r.t,
      reduced,
      edge || top ? 0.14 : undefined,
      edge && active ? (right ? 1 : -1) : 0,
    );
  });
  // Bring the layer in front of airborne scenery, preserving its projected size.
  const z = 10,
    k = 1 - z / cfg.cameraDistance;
  const color = p.rank ? "#80788c" : colors[p.color];
  return (
    <group rotation-x={T.MathUtils.degToRad(tilt - 90)}>
      <group
        name={"Seat-" + p.color}
        position={[x * k, y * k, z]}
        scale={size * k}
        rotation-x={edge ? (top ? 0.59 : 0.485) : top ? 0.46 : 0.37}
      >
        <mesh rotation-x={-Math.PI / 2} position-y={-0.06}>
          <circleGeometry args={[0.49, 40]} />
          <meshBasicMaterial
            transparent
            opacity={0.18}
            depthWrite={false}
            color="#391734"
          />
        </mesh>
        <mesh position-y={-0.022}>
          <cylinderGeometry args={[0.39, 0.44, 0.072, 40]} />
          <meshStandardMaterial
            color="#ffd876"
            roughness={0.38}
            metalness={0.25}
          />
        </mesh>
        <Foot color={color} size={1} />
        {active && (
          <mesh rotation-x={-Math.PI / 2} position-y={0.012}>
            <ringGeometry args={[0.45, 0.478, 48]} />
            <meshBasicMaterial color="#fffa94" />
          </mesh>
        )}
        <group
          rotation-y={(right ? -1 : 1) * (edge ? 0.46 : top ? 0.46 : 0.76)}
          scale={p.rank ? 0.75 : 1}
        >
          <primitive object={actor} dispose={null} />
        </group>
        {!edge && p.cash > 0 && tuck < 1 && (
          <group
            scale={1 - tuck}
            position-x={(right ? 1 : -1) * 0.6}
            rotation-y={right ? -0.5 : 0.5}
          >
            {Array.from(
              { length: Math.min(4, Math.ceil(p.cash / 600)) },
              (_, i) => (
                <group key={i} position-y={i * 0.048}>
                  <mesh>
                    <boxGeometry args={[0.32, 0.045, 0.16]} />
                    <meshStandardMaterial color="#4acd8b" />
                  </mesh>
                  <mesh>
                    <boxGeometry args={[0.08, 0.048, 0.165]} />
                    <meshStandardMaterial color="#fff1b5" />
                  </mesh>
                </group>
              ),
            )}
            {[0, 1, 2, 3].map((i) => (
              <mesh
                key={i}
                position={[right ? -0.085 : 0.085, i * 0.039, 0.15]}
              >
                <cylinderGeometry args={[0.081, 0.085, 0.036, 16]} />
                <meshStandardMaterial
                  color={i % 2 ? "#ffd04a" : "#ffa930"}
                  roughness={0.38}
                />
              </mesh>
            ))}
          </group>
        )}
      </group>
    </group>
  );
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
  const { actor, pose } = usePawnModel(p, reduced);
  const group = useRef<T.Group>(null!);
  const at = residents(g, p.pos);

  const anchors = useMemo(
    () =>
      tracks[g.shape ?? "diamond"].anchors.map(({ x, z }) => ({
        x: x * laneRadius,
        z: z * laneRadius,
      })),
    [g.shape],
  );
  const point = anchors[p.pos];
  // Raise the far-side pawn a little towards the camera so the face clears the caption.
  const far = T.MathUtils.smoothstep(-rotate(point, yaw).z, 0, 2.6);
  const offset = rotate(
    {
      x: ((at.indexOf(p) + 0.5) / at.length - 0.5) * 0.74,
      z: 0.07 + far * 0.38,
    },
    -yaw,
  );
  const dest = {
    x: point.x * 0.973 + offset.x,
    z: point.z * 0.973 + offset.z,
    scale: [0, 0.69 - 0.055 * far, 0.47, 0.35, 0.28][at.length],
  };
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
    if (!a.steps.length) group.current.position.set(dest.x, 0.035, dest.z);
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
        0.035,
        T.MathUtils.lerp(from.z, to.z, f),
      );
    } else if (a.steps.length) {
      a.steps = [];
      group.current.position.set(dest.x, 0.035, dest.z);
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
        <Model name="die" skin={diceSkin(g)} />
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
  hideCast,
  openingStart,
  yaw,
  seats,
  preview,
  g,
  theme,
  tilt,
  quality,
  environment,
  reduced,
  onReady,
}: SceneProps) {
  const shape = g.shape ?? "diamond";
  const cast = useRef<T.Group>(null!);
  useFrame(() => {
    cast.current.visible =
      openingStart === null ||
      performance.now() - openingStart > openingMs * 0.71;
  });
  const { anchors, sceneryScale, sceneryYaw, depth, gardens } = tracks[shape];
  return (
    <>
      <Camera tilt={tilt} openingStart={openingStart} shape={shape} />
      <group ref={cast}>
        {!hideCast &&
          g.players.map((p, i) => (
            <Seat
              seat={seats[i]}
              key={p.id}
              {...{ p, g, preview, reduced, tilt, yaw }}
            />
          ))}
      </group>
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
        {shape === "rectangle" && <StreetDistrict theme={theme} />}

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
                <group scale={0.5} position-x={3.12} position-y={-0.018}>
                  <Model name={theme + "-garden"} />
                </group>
              </group>
            ))}
          <group
            scale={[sceneryScale * 0.69, 0.87, depth * sceneryScale * 0.69]}
          >
            <group rotation-y={sceneryYaw}>
              <Model name={theme} />
            </group>
          </group>
          {tiles.map(({ id }) => {
            const item = g.properties[id];
            if (!item?.level) return null;
            const owner = g.players.find((p) => p.id === item.owner);
            if (!owner) return null;
            const point = anchors[id];
            const shift = rotate({ x: 0, z: 0.24 }, -yaw);
            const radius =
              shape === "rectangle"
                ? 0.76
                : residents(g, id).length
                  ? 0.86
                  : 0.79;
            return (
              <group
                key={id}
                rotation-y={-yaw}
                position={[
                  point.x * radius + shift.x,
                  0.015,
                  point.z * radius + shift.z,
                ]}
                scale={0.56}
              >
                <Building
                  theme={houses[owner.look?.house ?? 0] || theme}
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
      className="game-scene"
      resize={{ offsetSize: true }}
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
