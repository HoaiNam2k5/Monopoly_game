import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AnimationMixer, Box3, Texture, Object3D, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { firefly, fly, orbitPeriod, type Flyer } from "./flight";
import { cameraDistance, frameHeight, frameWidth } from "./layout";
import config from "./blender/config.json";

// Union a complete animation cycle, not just the resting pose. A different
// wing beat or tail phase on a later lap must fit in the same clearance.
async function bounds(name: string) {
  const bytes = readFileSync("public/models/" + name + ".glb");
  // This Node-only test measures deformed vertices. Actual image decoding runs
  // in the WebGL browser check; there is no DOM or ImageBitmap here.
  const loader = new GLTFLoader().register(() => ({
    name: "geometry-only",
    loadTexture: async () => new Texture(),
  }));
  const { scene, animations } = await loader.parseAsync(
    new Uint8Array(bytes).buffer,
    "",
  );
  const result = new Box3().setFromObject(scene, true);
  const mixer = new AnimationMixer(scene);
  for (const clip of animations) {
    mixer.clipAction(clip).play();
    for (let i = 0; i <= 60; i++) {
      mixer.setTime((i * clip.duration) / 60);
      scene.updateMatrixWorld(true);
      result.expandByObject(scene, true);
    }
  }
  return result;
}
function place(
  kind: Flyer,
  index: number,
  t: number,
  pitch: number,
  shape: Box3,
  actor: Object3D,
) {
  fly(actor, kind, index, t, pitch);
  actor.updateMatrix();
  return shape.clone().applyMatrix4(actor.matrix);
}
test("Chim và bướm tránh cây, xúc xắc, thẻ và nhau suốt vòng bay", async () => {
  const [trees, bird, butterfly, die, chance, luck] = await Promise.all(
    ["dalat", "bird", "butterfly", "die", "chance", "luck"].map(bounds),
  );
  const diceTop =
    0.11 + config.dieSide / 2 + 0.85 + die.getSize(new Vector3()).length() / 2;
  const deckTop = 0.105 + Math.max(chance.max.y, luck.max.y);
  const actor = new Object3D();
  let gap = Infinity;
  for (let step = 0; step < 60 * 40; step++) {
    const flock: Box3[] = [];
    for (const kind of ["bird", "butterfly"] as const) {
      for (let i = 0; i < (kind === "bird" ? 3 : 4); i++) {
        const box = place(
          kind,
          i,
          step / 60,
          0.8,
          kind === "bird" ? bird : butterfly,
          actor,
        );
        const obstacle = Math.max(
          trees.max.y,
          deckTop,
          kind === "bird" ? diceTop : 0,
        );
        gap = Math.min(gap, box.min.y - obstacle);
        assert.ok(box.min.y > obstacle + 0.05);
        assert.ok(Math.max(-box.min.x, box.max.x) < 4.35);
        if (kind === "butterfly")
          assert.ok(box.max.x < -2.8 || box.min.x > 2.8);
        for (const other of flock) assert.ok(!other.intersectsBox(box));
        flock.push(box);
      }
    }
  }
  console.log("Minimum garden clearance", gap.toFixed(3));
});
test("Đom đóm tránh mái nhà Hội An và vùng nảy xúc xắc", async () => {
  const roof = (await bounds("hoian")).max.y;
  const p = new Vector3();
  for (let i = 0; i < 27; i++)
    for (let step = 0; step < 640; step++) {
      firefly(p, i, step * 0.05);
      assert.ok(p.y - 0.045 > roof);
      if (Math.abs(p.x) < 1.45 && Math.abs(p.z) < 0.85)
        assert.ok(p.y - 0.045 > 2.25);
    }
});
test("Rồng và cá voi bay ngoài viền, cao hơn nhà và chibi đang nhảy", async () => {
  const actor = new Object3D();
  for (const [kind, map] of [
    ["guardian", "dragon"],
    ["whale", "space"],
  ] as const) {
    const [shape, garden, tower] = await Promise.all(
      [kind, map, map + "-house3"].map(bounds),
    );
    const ceiling = Math.max(2.25, garden.max.y, tower.max.y * 0.72 + 0.015);
    let clearance = Infinity,
      edge = Infinity,
      crop = Infinity;
    const point = new Vector3();
    const corners = Array.from(
      { length: 8 },
      (_, i) =>
        new Vector3(
          (i & 1 ? shape.min : shape.max).x,
          (i & 2 ? shape.min : shape.max).y,
          (i & 4 ? shape.min : shape.max).z,
        ),
    );
    for (let tilt = 34; tilt <= 52; tilt++) {
      const pitch = (tilt * Math.PI) / 180,
        c = Math.cos(pitch),
        s = Math.sin(pitch);
      for (let i = 0; i <= 1800; i++) {
        const b = place(kind, 0, (i * orbitPeriod) / 1800, pitch, shape, actor);
        clearance = Math.min(clearance, b.min.y - ceiling);
        for (const corner of corners) {
          const { x, y, z } = point.copy(corner).applyMatrix4(actor.matrix);
          const depth = 1 - (y * c + z * s) / cameraDistance;
          const u = x / depth,
            v = (z * c - y * s) / depth;
          const ground = 1 + (v * s) / (c * cameraDistance);
          edge = Math.min(
            edge,
            Math.max(
              Math.abs(u) / ground - 5.5,
              Math.abs(v) / ground - 5.5 * c,
            ),
          );
          crop = Math.min(
            crop,
            frameWidth / 2 - Math.abs(u),
            frameHeight(tilt) / 2 - Math.abs(v),
          );
        }
      }
    }
    console.log("frame gap", crop.toFixed(3));
    console.log(
      kind,
      "height gap",
      clearance.toFixed(3),
      "border gap",
      edge.toFixed(3),
    );
    assert.ok(clearance > 0.1 && edge > 0 && crop > 0);
  }
});
