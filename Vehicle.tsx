import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, Color, Group, SphereGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// One draw call for each painted hull. The pilot faces +Z with hips at y=.31.
function hull(ship: number, trim: string) {
  const parts: SphereGeometry[] = [];
  function oval(
    paint: string,
    x: number,
    y: number,
    z: number,
    width: number,
    height = width,
    depth = width,
    bank = 0,
    pitch = 0,
  ) {
    const segments = Math.max(width, height, depth) > 0.25 ? 28 : 14;
    const part = new SphereGeometry(1, segments, segments / 2);
    part
      .scale(width, height, depth)
      .rotateZ(bank)
      .rotateX(pitch)
      .translate(x, y, z);
    const tint = new Color(paint);
    const rgb = new Float32Array(part.attributes.position.count * 3);
    for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i);
    part.setAttribute("color", new BufferAttribute(rgb, 3));
    parts.push(part);
  }
  const cream = "#fff5d7",
    ink = "#322451",
    yellow = "#ffbf20",
    coral = "#fa394e";
  oval(ink, 0, 0.235, -0.04, 0.205, 0.055, 0.17);
  oval(trim, 0, 0.305, -0.155, 0.201, 0.126, 0.05);
  if (ship === 1) {
    oval("#a3fff4", 0, 0.052, 0, 0.309, 0.094, 0.309);
    oval("#533591", 0, 0.11, 0, 0.47, 0.112, 0.47);
    oval("#1bc7ad", 0, 0.142, 0, 0.47, 0.104, 0.47);
    oval(cream, 0, 0.195, 0, 0.315, 0.056, 0.315);
    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * i) / 6,
        x = Math.cos(a) * 0.408,
        z = Math.sin(a) * 0.408;
      oval(i % 2 ? "#fff370" : "#baffff", x, 0.193, z, 0.043);
    }
  } else if (ship === 2) {
    oval(cream, 0, 0.117, 0, 0.212, 0.153, 0.488);
    oval("#9653f8", 0, 0.12, 0.32, 0.176, 0.13, 0.214);
    oval(ink, 0, 0.121, -0.39, 0.164, 0.125, 0.09);
    oval("#ff780f", 0, 0.123, -0.49, 0.105, 0.091, 0.17);
    oval("#ffe138", 0, 0.123, -0.59, 0.076, 0.064, 0.169);
    for (const s of [-1, 1]) {
      oval("#9453ee", s * 0.206, 0.11, -0.19, 0.18, 0.046, 0.202, s * 0.39);
      oval("#ff68a3", s * 0.28, 0.169, -0.265, 0.121, 0.048, 0.152, s * 0.39);
      oval(ink, s * 0.201, 0.123, 0.06, 0.026, 0.083, 0.086);
      oval("#34cef4", s * 0.211, 0.123, 0.06, 0.026, 0.069, 0.071);
      oval(cream, s * 0.235, 0.148, 0.079, 0.009, 0.02, 0.021);
    }
    oval("#ff68a3", 0, 0.23, -0.352, 0.04, 0.182, 0.081, 0, -0.55);
  } else if (ship === 3) {
    oval(yellow, 0, 0.132, 0, 0.315, 0.169, 0.384);
    oval("#ffdd34", 0, 0.299, 0.348, 0.169, 0.165, 0.164);
    oval("#ff7419", 0, 0.273, 0.495, 0.12, 0.048, 0.104);
    oval(yellow, 0, 0.22, -0.308, 0.124, 0.085, 0.15, 0, 0.54);
    for (const s of [-1, 1]) {
      oval(cream, s * 0.268, 0.163, 0, 0.098, 0.08, 0.203, 0, 0.28);
      oval(ink, s * 0.089, 0.336, 0.48, 0.022, 0.032, 0.019);
      oval("white", s * 0.091, 0.346, 0.494, 0.008);
      oval("#ff875d", s * 0.124, 0.29, 0.453, 0.029, 0.017, 0.021);
    }
  } else {
    oval(coral, 0, 0.128, 0, 0.194, 0.154, 0.413);
    oval(cream, 0, 0.129, 0.273, 0.168, 0.133, 0.138);
    oval(ink, 0, 0.129, 0.395, 0.122, 0.101, 0.056);
    oval(yellow, 0, 0.129, 0.478, 0.062);
    oval(coral, 0, 0.249, -0.342, 0.034, 0.135, 0.092, 0, -0.34);
    oval(cream, 0, 0.18, -0.318, 0.252, 0.029, 0.083);
    for (const s of [-1, 1]) {
      oval(yellow, s * 0.301, 0.105, 0.082, 0.268, 0.043, 0.137, s * 0.175);
      oval(coral, s * 0.493, 0.139, 0.082, 0.084, 0.034, 0.11, s * 0.2);
      oval(cream, s * 0.392, 0.122, 0.082, 0.027, 0.046, 0.13, s * 0.175);
    }
  }
  return mergeGeometries(parts);
}

export function Vehicle({
  ship = 0,
  trim,
  reduced = false,
  children,
}: {
  ship?: number;
  trim: string;
  reduced?: boolean;
  children: ReactNode;
}) {
  const craft = useRef<Group>(null);
  const rotor = useRef<Group>(null);
  const geometry = useMemo(() => hull(ship, trim), [ship, trim]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(({ clock }) => {
    const t = reduced ? 0 : clock.elapsedTime;
    craft.current!.position.y = 0.035 + Math.sin(t * 2.35) * 0.021;
    craft.current!.rotation.z = Math.sin(t * 1.8) * 0.043;
    if (rotor.current) rotor.current.rotation.z = t * 9 + 0.42;
  });
  return (
    <group ref={craft}>
      <mesh geometry={geometry}>
        <meshStandardMaterial vertexColors roughness={0.54} />
      </mesh>
      {ship === 0 && (
        <group ref={rotor} position={[0, 0.129, 0.468]}>
          <mesh scale={[0.193, 0.032, 0.014]}>
            <sphereGeometry args={[1, 24, 10]} />
            <meshStandardMaterial color="#3d3471" />
          </mesh>
        </group>
      )}
      {children}
    </group>
  );
}
