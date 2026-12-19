import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useRef } from "react";
import type { Group } from "three";
import { usePawnModel } from "./Diorama";
import type { Player } from "./shared";

export type Place = {
  player: Player;
  rank: number;
  x: number;
  height: number;
  tone: string;
  rim: string;
  size: number;
};

function Finalist({ place }: { place: Place }) {
  const { player, rank, size, height, x, tone, rim } = place;
  const { actor, pose } = usePawnModel(player, false, true);
  const model = useRef<Group>(null!);
  const head = actor.getObjectByName("Blink")!.parent!;
  const direction = -Math.sign(x);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    pose(
      t + rank * 0.65,
      null,
      0,
      rank === 1 ? "cheer" : null,
      t % 6,
      false,
      0.105,
      direction,
    );
    head.rotation.x = -0.3 + 0.024 * Math.sin(t * 2 + rank);
    model.current.rotation.y =
      direction * 0.29 + Math.sin(t * 1.2 + rank) * 0.09;
  });
  return (
    <group position={[x, -91, 0]}>
      <mesh rotation-x={-Math.PI / 2} position-y={-1} scale={[1, 0.92, 1]}>
        <circleGeometry args={[56, 64]} />
        <meshBasicMaterial color="#582044" transparent opacity={0.24} />
      </mesh>
      <mesh position-y={height / 2}>
        <cylinderGeometry args={[49, 52, height, 64]} />
        <meshStandardMaterial color={tone} roughness={0.49} metalness={0.18} />
      </mesh>
      {[1, 7, height - 7, height - 2].map((y, i) => (
        <mesh key={i} position-y={y}>
          <cylinderGeometry
            args={[i < 2 ? 53 : 51, i < 2 ? 53 : 51, i % 2 ? 3 : 5, 64]}
          />
          <meshStandardMaterial
            color={i === 0 ? "#602951" : rim}
            roughness={0.4}
            metalness={0.22}
          />
        </mesh>
      ))}
      <mesh position-y={height}>
        <cylinderGeometry args={[46, 46, 2, 64]} />
        <meshStandardMaterial color={tone} />
      </mesh>
      <mesh
        position-y={height + 1.3}
        rotation-x={-Math.PI / 2}
        scale={[1, 0.55, 1]}
      >
        <circleGeometry args={[size * 0.31, 48]} />
        <meshBasicMaterial color="#481537" transparent opacity={0.32} />
      </mesh>
      <group ref={model} position-y={height + 1 - size * 0.076} scale={size}>
        <primitive object={actor} dispose={null} />
      </group>
    </group>
  );
}
function Fourth({ player }: { player: Player }) {
  const { actor, pose } = usePawnModel(player, false, true);
  const head = actor.getObjectByName("Blink")!.parent!;
  const model = useRef<Group>(null!);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const cycle = t % 2.85;
    head.rotation.x = -0.27 + 0.12 * Math.sin(10 * t);
    model.current.rotation.z = 0.06 * Math.sin(t * 7);
    pose(t, null, 0, cycle < 2.15 ? "cry" : null, cycle, false, 0, 0, true);
  });
  return (
    <group position={[-69, -142, 0]} rotation-x={0.2}>
      <mesh rotation-x={-Math.PI / 2} scale={[39, 32, 1]}>
        <circleGeometry args={[1, 40]} />
        <meshBasicMaterial color="#592448" transparent opacity={0.35} />
      </mesh>
      <group ref={model} scale={74} position-y={-20} rotation-y={0.22}>
        <primitive object={actor} dispose={null} />
      </group>
    </group>
  );
}
function Stage({
  places,
  fourth,
  ready,
}: {
  places: Place[];
  fourth?: Player;
  ready: () => void;
}) {
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(ready);
    return () => cancelAnimationFrame(frame);
  }, [ready]);
  return (
    <group
      scale={Math.min(size.width / 360, size.height / (fourth ? 302 : 220))}
    >
      <group position-y={fourth ? 41 : 0} rotation-x={0.18}>
        {places.map((place) => (
          <Finalist key={place.player.id} place={place} />
        ))}
      </group>
      {fourth && <Fourth player={fourth} />}
    </group>
  );
}
export default function PodiumScene({
  places,
  fourth,
  ready,
  fail,
}: {
  places: Place[];
  fourth?: Player;
  ready: () => void;
  fail: () => void;
}) {
  return (
    <Canvas
      orthographic
      flat
      camera={{ position: [0, 0, 900], near: 1, far: 1800, zoom: 1 }}
      dpr={[1, 1.65]}
      gl={{ alpha: true, antialias: true }}
      onCreated={({ gl }) =>
        gl.domElement.addEventListener("webglcontextlost", fail, { once: true })
      }
    >
      <hemisphereLight args={["#fff7ee", "#ffd7f4", 1.55]} />
      <directionalLight
        position={[-4, 5, 4]}
        color="#fff6e6"
        intensity={2.25}
      />
      <directionalLight position={[2, 4, -3]} color="#fff3ba" intensity={2.6} />
      <Suspense fallback={null}>
        <Stage fourth={fourth} places={places} ready={ready} />
      </Suspense>
    </Canvas>
  );
}
