import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, Suspense } from "react";
import { Box3, Matrix4, Mesh, Vector3, type Group } from "three";
import { Building, Model, usePawnModel } from "./Diorama";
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
};

function Hero(props: Props) {
  const { actor, pose } = usePawnModel(props, false, true);
  const seated = props.tab === "ship";
  useFrame(({ clock }) => {
    pose(clock.elapsedTime, null, 0, null, 0, false, undefined, 0, seated);
    // The in-game head looks up at a high camera. Face the lower fitting mirror.
    const head = actor.getObjectByName("Blink")!.parent!;
    head.rotation.x = -0.3 + Math.sin(clock.elapsedTime * 1.7) * 0.026;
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
  useLayoutEffect(props.ready, []);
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

export default function Fitting(props: Props) {
  return (
    <Canvas
      orthographic
      camera={{ position: [0, 0, 600], near: 1, far: 1200, zoom: 1 }}
      dpr={[1, 2]}
      flat
      gl={{ antialias: true, alpha: true }}
    >
      <ambientLight intensity={1.65} />
      <directionalLight position={[-2, 4, 3]} intensity={2.4} />
      <Suspense fallback={null}>
        <Turntable {...props} />
      </Suspense>
    </Canvas>
  );
}
