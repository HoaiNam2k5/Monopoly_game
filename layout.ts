import type { BoardShape } from "./shared";
import config from "./blender/config.json";
export const cornerKinds = ["start", "visit", "park", "jail"] as const;
export const { pitch, cameraTilt, cameraDistance } = config;
function radial(n: number, r: number, offset = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = ((i + offset) * 2 * Math.PI) / n;
    return [-r * Math.sin(a), r * Math.cos(a)];
  });
}
function track(
  corners: number[][],
  sceneryScale = 1,
  sceneryYaw = 0,
  depth = 1,
  gardens = false,
  initialYaw = 0,
) {
  const span = 40 / corners.length;
  const anchors = Array.from({ length: 40 }, (_, i) => {
    const edge = Math.floor(i / span),
      t = (i % span) / span;
    const [x, z] = corners[edge],
      [u, v] = corners[(edge + 1) % corners.length];
    return { x: x + (u - x) * t, z: z + (v - z) * t };
  });
  const clipPath =
    "polygon(" +
    corners
      .map(([x, z]) => 50 + x * 7.13 + "% " + (50 + z * 7.13) + "%")
      .join(",") +
    ")";
  return {
    corners,
    anchors,
    clipPath,
    sceneryScale,
    sceneryYaw,
    depth,
    gardens,
    initialYaw,
  };
}
export const tracks = {
  rectangle: track(
    [
      [6.05, 5.05],
      [-6.05, 5.05],
      [-6.05, -5.05],
      [6.05, -5.05],
    ],
    1.12,
    0,
    0.86,
    false,
    0.085,
  ),
  diamond: track(
    [
      [0, 6.55],
      [-7, 0],
      [0, -6.55],
      [7, 0],
    ],
    1,
    Math.PI / 4,
    6.55 / 7,
  ),
  square: track([
    [5, 5],
    [-5, 5],
    [-5, -5],
    [5, -5],
  ]),
  circle: track(radial(40, 6.35), 0.91, 0, 1, true),
  octagon: track(radial(8, 6.5, 0.5), 0.865, 0, 1, true),
} satisfies Record<BoardShape, ReturnType<typeof track>>;
// Keep the upper silhouette inside the road, clear of the HTML title strips.
export function landmarkPosition(id: number, yaw: number, tilt: number) {
  const a = tracks.rectangle.anchors[id];
  const inset = rotate(
    { x: 0, z: Math.min(0.47, 0.37 * Math.tan((tilt * Math.PI) / 180)) },
    -yaw,
  );
  const lane = 0.794 - 0.038 * Math.sin(yaw) ** 2;
  return { x: a.x * lane + inset.x, z: a.z * 0.735 + inset.z };
}
export const { anchors } = tracks.diamond;
export function anchor(i: number) {
  if (!Number.isInteger(i) || i < 0 || i >= 40)
    throw RangeError("Chỉ số ô ngoài bàn");
  return anchors[i];
}
export function rotate({ x, z }: { x: number; z: number }, yaw: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return { x: x * c + z * s, z: z * c - x * s };
}
// Keep the nearest tip clear of the action bar at every pitch and heading.
export function boardScale(
  tilt: number,
  yaw: number,
  shape: BoardShape = "diamond",
) {
  const { corners } = tracks[shape];
  const a = (tilt * Math.PI) / 180;
  const near =
    Math.max(...corners.map(([x, z]) => rotate({ x, z }, yaw).z)) * 1.104;
  const limit = frameHeight(tilt) * 0.405;
  // Solve the projected width constraint for each outer corner as it rotates.
  const widthLimit = frameWidth * 0.495;
  const fitX =
    shape === "rectangle"
      ? Math.min(
          ...corners.map(([x, z]) => {
            const p = rotate({ x, z }, yaw);
            return (
              widthLimit /
              (1.105 *
                (Math.abs(p.x) +
                  (widthLimit * Math.max(0, p.z) * Math.sin(a)) /
                    cameraDistance))
            );
          }),
        )
      : 1;
  return Math.min(
    1,
    fitX,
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
export function flatPoint(
  i: number,
  yaw: number,
  shape: BoardShape = "diamond",
) {
  const { anchors } = tracks[shape];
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
  shape: BoardShape = "diamond",
) {
  const { anchors } = tracks[shape];
  const a = anchors[index],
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

export const laneRadius = 0.798;

// Clockwise from the upper left. Never change the shared turn order or ownership colours.
export function viewerSeats(
  players: readonly { id: string }[],
  viewer: string,
) {
  const origin = Math.max(
    0,
    players.findIndex((p) => p.id === viewer),
  );
  const order = players.length === 2 ? [3, 1] : [3, 0, 1, 2];
  return players.map(
    (_, i) => order[(i - origin + players.length) % players.length],
  );
}

export function cornerTuck(yaw: number) {
  const t = Math.min(1, Math.abs(Math.sin(yaw * 2)) / 0.65);
  return t * t * (3 - 2 * t);
}
