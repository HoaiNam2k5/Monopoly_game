import config from "./blender/config.json";
export const { pitch, cameraTilt, cameraDistance } = config;
// Flat-top track, with the long sides divided into eight streets each.
export const corners = [
  [3.96, 5.35],
  [-3.96, 5.35],
  [-6.98, 0],
  [-3.96, -5.35],
  [3.96, -5.35],
  [6.98, 0],
];
const stops = [0, 8, 14, 20, 28, 34, 40];
export function anchor(i: number) {
  if (!Number.isInteger(i) || i < 0 || i >= 40)
    throw RangeError("Chỉ số ô ngoài bàn");
  const edge = stops.findIndex((n) => n > i) - 1;
  const t = (i - stops[edge]) / (stops[edge + 1] - stops[edge]);
  const [x, z] = corners[edge],
    [u, v] = corners[(edge + 1) % 6];
  return { x: x + (u - x) * t, z: z + (v - z) * t };
}
export const anchors = Array.from({ length: 40 }, (_, i) => anchor(i));
export function rotate({ x, z }: { x: number; z: number }, yaw: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return { x: x * c + z * s, z: z * c - x * s };
}
// Keep the nearest tip clear of the action bar at every pitch and heading.
export function boardScale(tilt: number, yaw: number) {
  const a = (tilt * Math.PI) / 180;
  const near =
    Math.max(...corners.map(([x, z]) => rotate({ x, z }, yaw).z)) * 1.104;
  const limit = frameHeight(tilt) * 0.405;
  return Math.min(
    1,
    limit / (near * (Math.cos(a) + (limit * Math.sin(a)) / cameraDistance)),
  );
}
// Leave the foreground clear for the action bar and bevel.
export const boardOffset = -0.38;
export function worldPoint(
  point: { x: number; z: number },
  yaw: number,
  scale: number,
) {
  const { x, z } = rotate(point, yaw);
  return { x: x * scale, z: z * scale + boardOffset };
}
export function flatPoint(i: number, yaw: number) {
  const { x, z } = rotate(anchors[i], yaw);
  const adjacent = [-1, 1].map((d) => rotate(anchors[(i + d + 40) % 40], yaw));
  const size = Math.min(
    1,
    ...adjacent.map((b) =>
      Math.max(
        (Math.abs(b.x - x) * 6.6) / 6.42,
        (Math.abs(b.z - z) * 6.6) / 5.7,
      ),
    ),
  );
  return {
    left: 50 + x * 6.6 + "%",
    top: 50 + z * 6.6 + "%",
    scale: String(size),
  };
}
export function slot(
  index: number,
  order: number,
  total: number,
  building: boolean,
  yaw = 0,
) {
  const a = anchor(index),
    count = total + Number(building);
  const k = order + Number(building);
  const scale = [0, 1.16, 0.68, 0.47, 0.36, 0.28][count] ?? 0.28;
  // Keep shared occupants side by side in camera space at every heading.

  let lateral = ((k + 0.5) / count - 0.5) * 0.94;
  if (count === 1) {
    // At a diagonal, lean away from the caption immediately behind the pawn.
    // Fade the offset continuously as the edge swings through horizontal.
    const center = rotate(a, yaw);
    for (const j of [-1, 1]) {
      const back = rotate(anchors[(index + j + 40) % 40], yaw);
      const depth = Math.max(0, center.z - back.z);
      const dx = center.x - back.x;
      lateral += Math.max(-0.38, Math.min(0.38, 1.35 * dx * depth ** 4));
    }
  }
  const offset = rotate({ x: lateral, z: 0.1 }, -yaw);
  return { x: a.x + offset.x, z: a.z + offset.z, scale };
}
export const frameWidth = 15.65;

// Allow space for the controls when looking more directly down at the board.
export function frameHeight(tilt: number) {
  return Math.max(11.05, 12.5 - (tilt - 34) * 0.115);
}
// Same pinhole projection as the Three.js camera. Positive z is nearer.
export function magnification(z: number, tilt: number, y = 0) {
  const r = (tilt * Math.PI) / 180;
  return cameraDistance / (cameraDistance - z * Math.sin(r) - y * Math.cos(r));
}
export function project(x: number, z: number, tilt: number, y = 0) {
  const r = (tilt * Math.PI) / 180;
  const scale = magnification(z, tilt, y);
  return {
    left: 50 + (x * scale * 100) / frameWidth + "%",
    top:
      50 +
      ((z * Math.cos(r) - y * Math.sin(r)) * scale * 100) / frameHeight(tilt) +
      "%",
  };
}

// Normals of the six numbered faces in table.py after glTF Y-up conversion.
const faceRotations = [
  [0, 0],
  [-Math.PI / 2, 0],
  [0, Math.PI / 2],
  [0, -Math.PI / 2],
  [Math.PI / 2, 0],
  [Math.PI, 0],
];
export function dieRotation(n: number) {
  return faceRotations[n - 1];
}
