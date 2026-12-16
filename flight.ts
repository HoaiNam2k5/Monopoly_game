import type { Object3D, Vector3 } from "three";
import { cameraDistance, frameHeight, frameWidth } from "./layout";

export type Flyer = "bird" | "butterfly" | "whale" | "guardian";
const { PI, cos, sin } = Math;
const straight = 5.05,
  radius = 1.37,
  quarter = 2 * straight + (radius * PI) / 2;
export const orbitPeriod = (4 * quarter) / 1.28;

// Trace a rounded rectangle on the camera's focal plane, then intersect
// its viewing ray with a flight plane above the highest jumping pawn.
// This keeps both the physical clearance and the visible border at any tilt.
export function orbit(out: Vector3, t: number, pitch: number) {
  const distance =
    (((straight + 1.28 * t) % (4 * quarter)) + 4 * quarter) % (4 * quarter);
  const side = Math.floor(distance / quarter);
  const rem = distance - side * quarter;
  const angle = (side * PI) / 2;
  const turn = Math.max(0, rem - 2 * straight) / radius;
  const a = straight + radius * cos(turn);
  const b = rem < 2 * straight ? rem - straight : straight + radius * sin(turn);
  const height =
    (frameHeight((pitch * 180) / PI) / 2 - 0.7) / (straight + radius);
  const v = (a * sin(angle) + b * cos(angle)) * height;
  // The nearest row projects wider than the back row. Follow its slanted
  // sides rather than crossing the corner tiles when turning.
  const slope = (5.5 * Math.tan(pitch)) / (2 * cameraDistance);
  const width = (frameWidth / 4 + 5.5 / 2 + slope * v) / (straight + radius);
  const lateral = a * cos(angle) - b * sin(angle);
  const u = lateral * width;
  const altitude = 3.35 + 0.09 * sin(2 * t);
  const denominator = cos(pitch) + (v * sin(pitch)) / cameraDistance;
  const scale = (cos(pitch) - altitude / cameraDistance) / denominator;
  out.set(
    u * scale,
    altitude,
    (v * scale + altitude * sin(pitch)) / cos(pitch),
  );
  // Heading follows the tangent after perspective correction.
  const dv = cos(turn + angle) * height;
  const du =
    -sin(turn + angle) * width + (lateral * slope * dv) / (straight + radius);
  return Math.atan2(
    -dv,
    du * denominator - (u * dv * sin(pitch)) / cameraDistance,
  );
}

export function firefly(out: Vector3, index: number, phase: number) {
  const x = 3.85 * sin(index * 14.7),
    z = 3.3 * sin(index * 102.4);
  const aboveDice = Math.abs(x) < 1.7 && Math.abs(z) < 1.1;
  out.set(
    x + 0.21 * cos(phase),
    (aboveDice ? 2.55 : 1.83) + 0.16 * sin(phase * 0.6),
    z + 0.23 * sin(phase),
  );
}

export function fly(
  obj: Object3D,
  kind: Flyer,
  index: number,
  t: number,
  pitch: number,
) {
  if (kind === "butterfly") {
    const a = t * 1.8 + index * 2;
    // Four distinct patches, clear of the pines even at the bottom of a dip.
    obj.position.set(
      (index % 2 ? 1 : -1) * 3.4 + 0.32 * cos(a),
      1.87 + 0.12 * sin(a * 1.45),
      (index < 2 ? -1.3 : 1.65) + 0.39 * sin(a),
    );
    obj.rotation.set(0, Math.atan2(-0.39 * cos(a), -0.32 * sin(a)), 0);
    obj.scale.setScalar(0.4);
  } else if (kind === "bird") {
    // Stagger birds by a third of the loop so the wings never meet on turns.
    const a = t * 0.39 + (index * 2 * PI) / 3;
    obj.position.set(
      2.4 * sin(a),
      2.67 + 0.1 * cos(2 * a),
      -0.33 + 0.84 * cos(a),
    );
    obj.rotation.set(
      0,
      Math.atan2(0.84 * sin(a), 2.4 * cos(a)),
      0.06 * sin(2 * a),
    );
    obj.scale.setScalar(0.49);
  } else {
    const yaw = orbit(obj.position, t, pitch);
    const { y, z } = obj.position;
    const depth = 1 - (y * cos(pitch) + z * sin(pitch)) / cameraDistance;
    const edge = frameHeight((pitch * 180) / PI) / 2 - 0.7;
    const lane = Math.min(
      1,
      Math.abs(z * cos(pitch) - y * sin(pitch)) / (depth * edge),
    );
    const side = kind === "whale" ? 0.84 : 0.82;
    // Tuck the long tail into the bend before reaching the narrow end lanes.
    const size = side - (side - 0.43) * lane ** 1.15;
    obj.scale.setScalar(size * depth);
    obj.rotation.set(0.12 * sin(t * 1.7), yaw, 0);
  }
}
