import { Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { Group } from "three";
import type { Player } from "./shared";
import { colors } from "./ui";
import { usePawnModel } from "./Diorama";
import { Vehicle } from "./Vehicle";

type Ready = (player: Player) => void;

function Pilot({
  player,
  index,
  ready,
}: {
  player: Player;
  index: number;
  ready: Ready;
}) {
  const { actor, pose } = usePawnModel(player, false, true);
  const head = actor.getObjectByName("Blink")!.parent!;
  const group = useRef<Group>(null!);
  const size = useThree((s) => s.size);
  // The matching CSS container switches to the two-row stage at the same ratio.
  const cols = size.width < size.height * 1.42 ? 2 : 4;
  const width = size.width / cols,
    height = size.height / (4 / cols);
  const column = index % cols;
  const direction = column < cols / 2 ? 1 : -1;
  const unit = Math.min(width * 0.75, height * 0.555);
  useLayoutEffect(() => {
    const frame = requestAnimationFrame(() => ready(player));
    return () => cancelAnimationFrame(frame);
  }, [ready, actor, player.id]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + index * 1.8;
    pose(t, null, 0, null, 0, false, 0.12, player.ready ? direction : 0, true);
    head.rotation.x = -0.3 + 0.034 * Math.sin(t * 1.8);
    group.current.rotation.y = direction * (0.36 + 0.17 * Math.sin(t * 1.17));
  });
  return (
    <group
      position={[
        (column + 0.5) * width - size.width / 2,
        size.height / 2 - (Math.floor(index / cols) + 0.685) * height,
        0,
      ]}
      rotation-x={0.255}
      scale={unit}
    >
      <group ref={group}>
        <Vehicle ship={player.look?.ship} trim={colors[player.color]}>
          <primitive object={actor} dispose={null} />
        </Vehicle>
      </group>
    </group>
  );
}

// All four players share a single renderer. A slow skin never blocks a neighbour.
export default function RoomCast({
  players,
  ready,
  fail,
}: {
  players: (Player | undefined)[];
  ready: Ready;
  fail: () => void;
}) {
  const [hidden, hide] = useState(document.hidden);
  useEffect(() => {
    const onVisibility = () => hide(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);
  return (
    <Canvas
      className="room-cast"
      orthographic
      flat
      camera={{ position: [0, 0, 900], near: 1, far: 1800, zoom: 1 }}
      frameloop={hidden ? "never" : "always"}
      dpr={[1, 1.65]}
      gl={{ antialias: true, alpha: true }}
      onCreated={({ gl }) =>
        gl.domElement.addEventListener("webglcontextlost", fail, { once: true })
      }
    >
      <hemisphereLight args={["#fff8fd", "#eccbff", 1.65]} />
      <directionalLight
        position={[-3, 5, 4]}
        intensity={2.35}
        color="#fff6e0"
      />
      <directionalLight position={[2, 3, -4]} intensity={2.5} color="#94ecff" />
      {players.map(
        (p, i) =>
          p &&
          p.piece >= 0 && (
            <Suspense key={p.id} fallback={null}>
              <Pilot player={p} index={i} ready={ready} />
            </Suspense>
          ),
      )}
    </Canvas>
  );
}
