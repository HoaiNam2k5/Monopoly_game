import { Canvas, createPortal, useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, useMemo, Suspense } from "react";
import {
  Box3,
  Matrix4,
  Mesh,
  Vector3,
  Scene,
  OrthographicCamera,
  type Group,
} from "three";
import { Building, Model, usePawnModel } from "./Diorama";
import { Boutique } from "./Boutique";
import { Vehicle } from "./Vehicle";
import { houses } from "./ui";
import type { Appearance } from "./shared";

type Props = Appearance & {
  face?: string;
  tab: string;
  world: string;
  color: string;
  yaw: React.RefObject<number>;
  ready: () => void;
  shots?: (Appearance & { key: string; kind: string })[];
  capture?: (key: string, url: string) => void;
  still?: boolean;
  boutique?: boolean;
};

function Hero(props: Props) {
  const { actor, pose } = usePawnModel(props, !!props.still, true);
  const seated = props.tab === "ship";
  useFrame(({ clock }) => {
    const t = props.still ? 0 : clock.elapsedTime;
    pose(t, null, 0, null, 0, false, undefined, 0, seated);
    // The in-game head looks up at a high camera. Face the lower fitting mirror.
    const head = actor.getObjectByName("Blink")!.parent!;
    head.rotation.x = -0.3 + Math.sin(t * 1.7) * 0.026;
  });
  const pilot = <primitive object={actor} dispose={null} position-y={0.076} />;
  return seated ? (
    <Vehicle ship={props.look.ship} trim={props.color}>
      {pilot}
    </Vehicle>
  ) : (
    pilot
  );
}

function Accessory({ tab, look, world, color }: Props) {
  const root = useRef<Group>(null);
  useLayoutEffect(() => {
    const group = root.current!;
    // Fit in local units before applying the stage's pixel scale and tilt.
    group.updateWorldMatrix(true, true);
    const inverse = group.matrixWorld.clone().invert();
    const box = new Box3();
    group.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const geometry = object.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      box.union(
        geometry.boundingBox
          .clone()
          .applyMatrix4(
            new Matrix4().multiplyMatrices(inverse, object.matrixWorld),
          ),
      );
    });
    const center = box.getCenter(new Vector3());
    const size = box.getSize(new Vector3());
    const scale =
      (tab === "dice" ? 0.62 : 0.85) / Math.max(size.x, size.y, size.z);
    group.scale.setScalar(scale);
    group.position.set(
      -center.x * scale,
      -box.min.y * scale + 0.076,
      -center.z * scale,
    );
  }, []);
  return (
    <group ref={root}>
      {tab === "dice" ? (
        <Model name="die" skin={look.dice} />
      ) : (
        <Building level={2} theme={houses[look.house] || world} color={color} />
      )}
    </group>
  );
}

function Turntable(props: Props) {
  const model = useRef<Group>(null);
  const size = useThree((s) => s.size);
  const hero = props.tab !== "dice" && props.tab !== "house";
  useFrame(({ clock }) => {
    model.current!.rotation.y =
      props.yaw.current +
      (hero
        ? (props.tab === "ship" ? 0.55 : 0) +
          0.09 * Math.sin(clock.elapsedTime * 1.5)
        : 0.42 + clock.elapsedTime * 0.29);
  });
  useLayoutEffect(() => {
    if (!props.boutique) return props.ready();
    // Let R3F draw the resolved scene before revealing the canvas.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(props.ready);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  if (props.boutique)
    return (
      <group ref={model} scale={1.07} position-y={-0.005}>
        <Hero {...props} />
      </group>
    );
  return (
    <group
      scale={Math.min(
        size.height * (props.tab === "ship" ? 0.72 : 0.78),
        size.width * 0.76,
      )}
      rotation-x={hero ? 0.245 : 0.38}
    >
      <group position-y={hero ? -0.55 : -0.43}>
        {props.tab !== "ship" && (
          <group>
            <mesh position-y={0.02}>
              <cylinderGeometry args={[0.488, 0.49, 0.086, 64]} />
              <meshStandardMaterial color="#7249ce" roughness={0.53} />
            </mesh>
            <mesh position-y={0.066}>
              <cylinderGeometry args={[0.49, 0.49, 0.015, 64]} />
              <meshBasicMaterial color="#ffe483" />
            </mesh>
            <mesh position-y={0.076}>
              <cylinderGeometry args={[0.467, 0.467, 0.008, 64]} />
              <meshBasicMaterial color="#c3a9ff" />
            </mesh>
          </group>
        )}
        <group ref={model}>
          {hero ? (
            <Hero {...props} />
          ) : (
            <Accessory
              {...props}
              key={props.tab + props.look.dice + "-" + props.look.house}
            />
          )}
        </group>
      </group>
    </group>
  );
}

// Reuse the mirror GPU context. R3F renders the live mirror after useFrame;
// copy at most one ready miniature before that pass, then release its scene.
function Snapshot({
  id,
  frame,
  ...props
}: Props & { id: string; frame: React.RefObject<number> }) {
  const scene = useThree((s) => s.scene);
  const done = useRef(false);
  const ship = props.tab === "ship";
  const accessory = props.tab === "dice" || props.tab === "house";
  useFrame(({ gl, clock }) => {
    if (done.current || frame.current === clock.elapsedTime) return;
    const source = gl.domElement;
    const side = Math.min(source.width, source.height);
    if (!side) return;
    frame.current = clock.elapsedTime;
    done.current = true;
    const x = (source.width / side) * 0.62,
      y = (source.height / side) * 0.62;
    const camera = new OrthographicCamera(-x, x, y, -y, 0.01, 20);
    camera.position.z = 5;
    gl.render(scene, camera);
    const copy = document.createElement("canvas");
    copy.width = copy.height = 192;
    copy
      .getContext("2d")!
      .drawImage(
        source,
        (source.width - side) / 2,
        (source.height - side) / 2,
        side,
        side,
        0,
        0,
        192,
        192,
      );
    props.capture!(id, copy.toDataURL());
  });
  return (
    <>
      <ambientLight intensity={1.65} />
      <directionalLight position={[-2, 4, 3]} intensity={2.4} />
      <group rotation-x={accessory ? 0.38 : 0.245}>
        <group
          position-y={accessory ? -0.43 : -0.55}
          rotation-y={ship ? 0.55 : accessory ? 0.46 : 0.24}
        >
          {accessory ? (
            <Accessory {...props} />
          ) : (
            <Hero {...props} still face={undefined} />
          )}
        </group>
      </group>
    </>
  );
}

function Miniature(
  props: Props & { id: string; frame: React.RefObject<number> },
) {
  const scene = useMemo(() => new Scene(), []);
  return createPortal(
    <Suspense fallback={null}>
      <Snapshot {...props} />
    </Suspense>,
    scene,
  );
}

export default function Fitting(props: Props) {
  const frame = useRef(-1);
  return (
    <Canvas
      shadows={!!props.boutique}
      orthographic={!props.boutique}
      camera={
        props.boutique
          ? { position: [0, 1.12, 3.25], near: 0.06, far: 30 }
          : { position: [0, 0, 600], near: 1, far: 1200, zoom: 1 }
      }
      dpr={[1, props.boutique ? 1.5 : 2]}
      flat
      gl={{ antialias: true, alpha: true }}
    >
      {props.boutique ? (
        <>
          <Boutique />
          <hemisphereLight args={["#fff9f5", "#ffbae2", 1.54]} />
          <directionalLight
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-camera-left={-2.6}
            shadow-camera-right={2.6}
            shadow-camera-top={2.6}
            shadow-camera-bottom={-2.6}
            shadow-normalBias={0.009}
            shadow-bias={-0.00015}
            color="#ffebcb"
            position={[-2, 4, 3]}
            intensity={2.25}
          />
          <directionalLight
            color="#a6eaff"
            position={[2, 2, -3]}
            intensity={2.3}
          />
        </>
      ) : (
        <>
          <ambientLight intensity={1.65} />
          <directionalLight position={[-2, 4, 3]} intensity={2.4} />
        </>
      )}
      <Suspense fallback={null}>
        <Turntable {...props} />
      </Suspense>
      {props.shots?.map(({ key, kind, piece, look }) => (
        <Miniature
          {...props}
          key={key}
          id={key}
          tab={kind}
          piece={piece}
          look={look}
          frame={frame}
        />
      ))}
    </Canvas>
  );
}
