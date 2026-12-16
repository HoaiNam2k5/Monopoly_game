import config from "./blender/config.json";
export const { pitch, cameraTilt, cameraDistance } = config;
// Positive z points to the near edge of the board. One cell = one metre.
export function anchor(i: number) {
  if (!Number.isInteger(i) || i < 0 || i >= 40)
    throw RangeError("Chỉ số ô ngoài bàn");
  const row = i <= 10 ? 10 : i <= 20 ? 20 - i : i <= 30 ? 0 : i - 30;
  const col = i <= 10 ? 10 - i : i <= 20 ? 0 : i <= 30 ? i - 20 : 10;
  return { row, col, x: (col - 5) * pitch, z: (row - 5) * pitch };
}
export const anchors = Array.from({ length: 40 }, (_, i) => anchor(i));
export function slot(
  index: number,
  order: number,
  total: number,
  building: boolean,
) {
  const a = anchor(index);
  const count = total + (building ? 1 : 0);
  const k = order + (building ? 1 : 0);
  const scale =
    count <= 1
      ? Math.abs(a.x) === 5
        ? 1.05
        : 1.24
      : count === 2
        ? 0.69
        : count === 3
          ? 0.47
          : count === 4
            ? 0.36
            : 0.28;
  return {
    x: a.x + (count === 1 ? 0 : ((k + 0.5) / count - 0.5) * 0.96),
    z: a.z + (count === 1 ? (Math.abs(a.x) === 5 ? 0.38 : 0.31) : 0.23),
    scale,
  };
}
export const frameWidth = 14.9;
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
