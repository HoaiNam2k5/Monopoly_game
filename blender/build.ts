import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { anchors, slot } from "../layout";
import { tiles } from "../data";

const exe =
  process.env.BLENDER ||
  (existsSync("D:/Blender/blender.exe") ? "D:/Blender/blender.exe" : "blender");
function run(args: string[]) {
  const result = spawnSync(exe, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("Blender failed: " + args.join(" "));
}
const json = (file: string, data: unknown) =>
  writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
const themes = ["dalat", "space", "hoian", "dragon"];
const inputs = [
  ...["plinth", "tile", "chance", "luck", "die"].map((name) => [
    name,
    "shared",
    "table",
  ]),
  ...Array.from({ length: 8 }, (_, i) => ["pawn" + i, "shared", "figures"]),
  ...["male", "female"].flatMap((g) =>
    Array.from({ length: 8 }, (_, i) => ["pawn" + i + g, "shared", "figures"]),
  ),
  ...themes.map((t) => [t + "-garden", t, "gardens"]),
  ...themes.flatMap((t) =>
    ["", "-house1", "-house2", "-house3"].map((k) => [t + k, t, "landscape"]),
  ),
  ...Object.entries({
    whale: "space",
    guardian: "dragon",
    butterfly: "dalat",
    bird: "dalat",
    lantern: "hoian",
  }).map(([n, t]) => [n, t, n === "guardian" ? "guardian/build" : "creatures"]),
];
json(
  "blender/anchors.json",
  anchors.map((a, i) => ({
    ...a,
    id: i,
    name: tiles[i].name,
    kind: tiles[i].kind,
    solo: slot(i, 0, 1, false),
  })),
);
if (!process.argv.includes("--verify")) {
  run(["--version"]);
  for (const gender of ["male", "female"])
    run([
      "--background",
      "--factory-startup",
      "--python-exit-code",
      "1",
      "--python",
      "blender/figures.py",
      "--",
      gender,
    ]);
  for (const name of [
    "table",
    "figures",
    "landscape",
    "gardens",
    "creatures",
    "guardian/build",
    "assemble",
  ])
    run([
      "--background",
      "--factory-startup",
      "--python-exit-code",
      "1",
      "--python",
      "blender/" + name + ".py",
      ...(name === "guardian/build" ? ["--", "--publish"] : []),
    ]);
}
const files = inputs.map(([id, theme, source]) => {
  const path = "/models/" + id + ".glb",
    raw = readFileSync("public" + path);
  assert.equal(raw.toString("ascii", 0, 4), "glTF");
  assert.equal(raw.readUInt32LE(8), raw.length);
  const gltf = JSON.parse(raw.toString("utf8", 20, 20 + raw.readUInt32LE(12)));
  assert(gltf.meshes.length && gltf.materials.length, id);
  const clips: string[] =
    gltf.animations?.map((a: { name: string }) => a.name) ?? [];
  if (
    id === "guardian" ||
    source === "figures" ||
    (source === "creatures" && id !== "lantern")
  )
    assert(clips.length > 0, id);
  if (["die", "luck", "chance", "plinth"].includes(id))
    assert(
      new Set(
        gltf.materials.map((m: any) =>
          JSON.stringify(m.pbrMetallicRoughness?.baseColorFactor),
        ),
      ).size >= 2,
      id,
    );
  const primitives = gltf.meshes.flatMap((m: any) => m.primitives);
  const triangles = primitives.reduce(
    (n: number, p: any) =>
      n + gltf.accessors[p.indices ?? p.attributes.POSITION].count / 3,
    0,
  );
  return {
    path,
    theme,
    clips,
    bytes: raw.length,
    triangles,
    primitives: primitives.length,
    source: "blender/" + source + ".py",
    blend:
      id === "guardian"
        ? "blender/guardian/guardian.blend"
        : "blender/" + source + ".blend",
    status: id === "guardian" ? "reviewed" : "prototype",
  };
});
json("public/models/manifest.json", {
  source:
    "Original procedural models for this project. No third-party models or textures.",
  units: "metre",
  up: "Y",
  files,
});
console.log(
  files.length,
  "GLBs checked,",
  files.reduce((s, f) => s + f.bytes, 0),
  "bytes",
);
