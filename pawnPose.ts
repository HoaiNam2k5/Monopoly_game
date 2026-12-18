import * as T from "three";
import type { Reaction } from "./pawnReaction";

const tau = Math.PI * 2;
const star = new T.Shape();
for (let i = 0; i < 10; i++) {
  const a = (i * Math.PI) / 5 + Math.PI / 2,
    r = i % 2 ? 0.46 : 1;
  star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
}
star.closePath();
const starShape = new T.ExtrudeGeometry(star, {
  depth: 0.15,
  bevelSize: 0.07,
  bevelThickness: 0.06,
  bevelSegments: 2,
});
const droplet = new T.SphereGeometry(1, 12, 10);
const gold = new T.MeshStandardMaterial({
  color: 0xffb000,
  emissive: 0xff8a00,
  emissiveIntensity: 0.6,
});
const ice = new T.MeshStandardMaterial({
  color: 0x22cbff,
  emissive: 0x007dec,
  emissiveIntensity: 0.55,
  roughness: 0.18,
});
const shine = new T.MeshBasicMaterial({ color: 0xffffff });
export const duration = { cheer: 1.95, cry: 2.15, gain: 0.68 };

export function bindPawn(model: T.Object3D) {
  const joint = (name: string) => {
    const part = model.getObjectByName(name);
    if (!part) throw Error("Missing pawn joint " + name);
    return part;
  };
  const blink = joint("Blink"),
    mouth = joint("Wail");
  const limbs = ["L", "R"].map((s, i) => ({
    arm: joint("Arm" + s),
    leg: joint("Leg" + s),
    eye: joint("Tear" + s),
    side: i ? 1 : -1,
  }));
  const burst = new T.Group(),
    tears = new T.Group();
  for (let i = 0; i < 7; i++) burst.add(new T.Mesh(starShape, gold));
  for (let i = 0; i < 8; i++) {
    const drop = new T.Mesh(droplet, ice);
    const highlight = new T.Mesh(droplet, shine);
    highlight.scale.set(0.26, 0.32, 0.26);
    highlight.position.set(-0.24, 0.49, 0.77);
    drop.add(highlight);
    tears.add(drop);
  }
  burst.visible = tears.visible = false;
  // FX are siblings of the model. Tear anchors carry the animated head pose.
  const actor = new T.Group();
  actor.add(model, burst, tears);
  const origin = new T.Vector3();
  function pose(
    clock: number,
    stride: number | null,
    heading: number,
    kind: Reaction | null,
    t: number,
    reduced = false,
    jumpHeight = 0.48,
    waveSide = 0,
    seated = false,
  ) {
    const running = stride !== null && !reduced;
    if (running || reduced || (kind && t >= duration[kind])) kind = null;
    const u = kind ? t / duration[kind] : 0;
    const envelope = Math.min(1, u * 9, (1 - u) * 7);
    const cheer = kind === "cheer" ? envelope : 0;
    const cry = kind === "cry" ? envelope : 0;
    // A brief two-beat wave. Dice movement and transaction poses take priority.
    const hello =
      !kind && !running && !reduced && waveSide ? (clock % 5.2) / 1.45 : 0;
    const wave =
      hello > 0 && hello < 1 ? Math.min(1, hello * 5, (1 - hello) * 5) : 0;
    const step = running ? Math.PI * stride! : 0;
    const swing = Math.sin(step),
      hop = Math.abs(swing);
    const bounce = Math.abs(Math.sin(u * 3 * Math.PI)) * cheer;
    const sob = Math.sin(t * tau * 5.5) * cry;
    const breathe = reduced ? 0 : Math.sin(clock * 3) * 0.014;
    const cycle = clock % 3.57;
    const lid = Math.min(
      1,
      Math.abs(cycle - 0.24) / 0.112,
      Math.abs(cycle - 2.89) / 0.095,
    );
    blink.scale.y = reduced
      ? 1
      : Math.max(0.065, cry > 0 ? 1 - 0.88 * cry : running ? 1 : lid);
    mouth.scale.setScalar(Math.max(0.0001, cry * (1 + sob * 0.095)));
    actor.position.y =
      0.076 +
      hop * 0.32 +
      bounce * jumpHeight +
      (kind === "gain" ? 0.22 * Math.sin(u * Math.PI) : 0);
    actor.rotation.set(
      running ? 0.12 * hop : 0.085 * cry,
      running ? heading * 0.61 : cheer * 0.46 * Math.sin(t * 10),
      waveSide * wave * 0.075 +
        0.095 * swing +
        0.16 * bounce * Math.sin(t * 10) +
        0.115 * sob,
    );
    const stretch =
      hop * 0.09 + breathe + 0.11 * bounce - 0.14 * cry + 0.05 * sob;
    actor.scale.set(1 - stretch * 0.36, 1 + stretch, 1 - stretch * 0.36);
    for (const { arm, leg, side } of limbs) {
      arm.rotation.set(
        0.97 * side * swing - 0.85 * cry - 0.35 * cheer - (seated ? 0.42 : 0),
        0,
        side *
          (0.09 +
            cheer * (1.5 + 0.3 * Math.sin(t * 19)) +
            cry * (0.56 + 0.22 * sob) +
            (side === waveSide
              ? wave * (1.66 + 0.26 * Math.sin(hello * tau * 2))
              : 0) +
            0.21 * hop),
      );
      leg.rotation.set(
        seated
          ? -1.59 - (reduced ? 0 : side * Math.sin(clock * 3.7) * 0.09)
          : -1.05 * side * swing - 0.22 * bounce,
        0,
        side * (seated ? 0.28 : 0.32 * bounce + 0.09 * hop),
      );
    }
    burst.visible = cheer > 0;
    if (burst.visible)
      burst.children.forEach((m, i) => {
        const a = t * tau * 0.76 + (i * tau) / 7;
        m.position.set(
          0.53 * Math.cos(a),
          1.03 + 0.14 * Math.sin(a * 2 + t * 5),
          0.39 * Math.sin(a),
        );
        m.rotation.set(-0.71, 0, a * 2);
        m.scale.setScalar(cheer * (0.076 + 0.028 * Math.sin(a * 3)));
      });
    tears.visible = cry > 0;
    if (tears.visible)
      for (const [i, { eye, side }] of limbs.entries()) {
        eye.getWorldPosition(origin);
        actor.worldToLocal(origin);
        for (let k = 0; k < 4; k++) {
          const f = (t * 1.87 + k / 4) % 1,
            m = tears.children[k * 2 + i];
          m.position.copy(origin);
          m.position.x += side * (0.035 + 0.42 * f);
          m.position.y += 0.31 * f - 0.91 * f * f;
          m.position.z += 0.034 + 0.28 * f;
          m.rotation.z = side * (0.32 + Math.atan2(0.42, 1.82 * f - 0.31));
          m.scale.set(0.038, 0.088, 0.038).multiplyScalar(cry * (1 - f ** 3));
        }
      }
  }
  return { actor, pose };
}
