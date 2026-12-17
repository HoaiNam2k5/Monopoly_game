import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import type { Group } from "three";
import { assetBase } from "./assetBase";

function Model({ id }: { id: string }) {
  const { scene } = useGLTF(assetBase + "/models/" + id + ".glb");
  const copy = useMemo(() => scene.clone(), [scene]);
  return <primitive object={copy} dispose={null} />;
}
function Island({ theme }: { theme: string }) {
  const grass =
    theme === "space" ? "#8a87ee" : theme === "hoian" ? "#ffbc68" : "#82da91";
  return (
    <group rotation={[0.31, -0.27, 0]}>
      {[
        [2.48, 2.34, 0.16, -0.08, grass],
        [2.42, 2.32, 0.12, -0.21, "#ffc054"],
        [2.34, 1.68, 0.54, -0.54, "#a25c73"],
        [1.7, 0.6, 0.56, -1.08, "#603c6b"],
      ].map(([a, b, h, y, color]) => (
        <mesh key={String(y)} position-y={+y}>
          <cylinderGeometry args={[+a, +b, +h, 12]} />
          <meshStandardMaterial color={String(color)} flatShading />
        </mesh>
      ))}
      {[
        [0, -0.67, 3, 1.65],
        [-1.23, 0.12, 2, 1.4],
        [1.15, 0.26, 1, 1.55],
      ].map(([x, z, n, k]) => (
        <group key={x} position={[x, 0, z]} scale={k} rotation-y={-x * 0.28}>
          <Model id={theme + "-house" + n} />
        </group>
      ))}
      {Array.from({ length: 13 }, (_, i) => {
        const a = i * 0.46 + 0.2;
        return (
          <group
            key={i}
            position={[2.04 * Math.cos(a), 0, 2.04 * Math.sin(a)]}
            scale={0.66 + 0.25 * Math.sin(i * 17)}
          >
            <mesh position-y={0.21}>
              <cylinderGeometry args={[0.046, 0.068, 0.42, 7]} />
              <meshStandardMaterial color="#924348" />
            </mesh>
            <mesh position-y={0.52}>
              <icosahedronGeometry args={[0.34, 1]} />
              <meshStandardMaterial
                flatShading
                color={
                  theme === "space" ? "#8dfbff" : i % 3 ? "#28bba1" : "#ff87aa"
                }
              />
            </mesh>
          </group>
        );
      })}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[0, 0.025, 0.4 + i * 0.42]}>
          <boxGeometry args={[0.58, 0.04, 0.31]} />
          <meshStandardMaterial color="#fff2c4" />
        </mesh>
      ))}
    </group>
  );
}
function Scene({ theme }: { theme: string }) {
  const root = useRef<Group>(null!),
    dice = useRef<Group>(null!),
    coins = useRef<Group>(null!);
  const { width: w, height: h } = useThree((s) => s.viewport);
  const u = Math.min(w, h),
    mobile = useThree((s) => s.size.width <= 840);
  const pointer = useRef({ x: 0, y: 0 }).current;
  useEffect(() => {
    const move = (event: PointerEvent) => {
      pointer.x = (event.clientX / innerWidth) * 2 - 1;
      pointer.y = 1 - (event.clientY / innerHeight) * 2;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [pointer]);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 2);
    root.current.position.x +=
      (pointer.x * u * 0.023 - root.current.position.x) * k;
    root.current.position.y +=
      (pointer.y * u * 0.012 +
        Math.sin(t * 0.76) * u * 0.009 -
        root.current.position.y) *
      k;
    dice.current.rotation.y = t * 0.46;
    dice.current.rotation.z = 0.38 + Math.sin(t * 0.64) * 0.22;
    coins.current.children.forEach(
      (coin, i) => (coin.rotation.y = t * 1.06 + i * 1.9),
    );
  });
  return (
    <>
      <hemisphereLight args={["#fffaff", "#ffafd7", 1.65]} />
      <directionalLight
        position={[-4, 7, 4]}
        intensity={2.15}
        color="#fff3c8"
      />
      <group ref={root}>
        <Suspense fallback={null}>
          <group
            position={[
              -w * (mobile ? 0.44 : 0.21),
              -h * (mobile ? 0.4 : 0.435),
              0,
            ]}
            scale={u * 0.131}
          >
            <Island theme={theme} />
          </group>
          <group
            position={[w * 0.46, h * (mobile ? 0.35 : 0.294), -2]}
            scale={u * 0.073}
          >
            <Island theme={theme} />
          </group>
        </Suspense>
        <group
          ref={dice}
          rotation-x={0.42}
          position={[-w * 0.438, h * (mobile ? 0.39 : 0.17), 1]}
          scale={u * 0.11}
        >
          <Suspense fallback={null}>
            <Model id="die" />
          </Suspense>
        </group>
        <group ref={coins}>
          {[
            [-0.27, 0.404, 0.032],
            [-0.015, 0.356, 0.048],
            [0.43, -0.36, 0.08],
            [-0.447, -0.16, 0.047],
            [0.18, 0.418, 0.032],
          ].map(([x, y, r]) => (
            <group
              key={x}
              position={[x * w, y * h, 1]}
              scale={r * u}
              rotation-x={0.35}
            >
              <mesh rotation-x={Math.PI / 2}>
                <cylinderGeometry args={[1, 1, 0.26, 32]} />
                <meshStandardMaterial color="#ffad15" />
              </mesh>
              {[-1, 1].map((n) => (
                <group key={n} position-z={n * 0.15}>
                  <mesh>
                    <torusGeometry args={[0.83, 0.072, 8, 32]} />
                    <meshStandardMaterial color="#fff39a" />
                  </mesh>
                  <mesh rotation-z={0.785}>
                    <boxGeometry args={[0.64, 0.64, 0.11]} />
                    <meshStandardMaterial color="#fff097" />
                  </mesh>
                </group>
              ))}
            </group>
          ))}
        </group>
      </group>
    </>
  );
}
export default function SkyTown({ theme }: { theme: string }) {
  return (
    <Canvas
      orthographic
      camera={{ position: [0, 0, 10], zoom: 70, near: 0.01, far: 55 }}
      dpr={[1, 1.4]}
      gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
    >
      <Scene theme={theme} />
    </Canvas>
  );
}
