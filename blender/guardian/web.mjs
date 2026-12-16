// Run from the repository root. Same Three, SkeletonUtils, lights and flat output as the game.
import { chromium } from "playwright";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const root = "blender/guardian/";
const browser = await chromium.launch({
  channel:
    process.env.BROWSER_CHANNEL ||
    (process.platform === "win32" ? "msedge" : undefined),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 490 } });
  await page.route("http://dragon.local/**", (r) => {
    const f = new URL(r.request().url()).pathname.slice(1);
    if (!f)
      return r.fulfill({
        contentType: "text/html",
        body: '<body style="margin:0"><script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script></body>',
      });
    if (f.endsWith(".glb"))
      return r.fulfill({
        path:
          f === "before.glb"
            ? root + "original/guardian.glb"
            : "public/models/guardian.glb",
        contentType: "model/gltf-binary",
      });
    if (f.endsWith(".js"))
      return r.fulfill({
        path: "node_modules/three/" + f,
        contentType: "text/javascript",
      });
    return r.abort();
  });
  await page.goto("http://dragon.local/");
  const report = {};
  for (const id of ["before", "after", "motion"]) {
    report[id] = await page.evaluate(async (id) => {
      const T = await import("three"),
        { GLTFLoader } = await import("/examples/jsm/loaders/GLTFLoader.js"),
        { clone } = await import("/examples/jsm/utils/SkeletonUtils.js");
      const gltf = await new GLTFLoader().loadAsync("/" + id + ".glb");
      const sc = new T.Scene(),
        group = clone(gltf.scene);
      const mix = new T.AnimationMixer(group),
        clip = gltf.animations[0];
      mix.clipAction(clip).play();
      sc.add(group);
      const c = new T.OrthographicCamera(-1.7, 1.7, 0.8677, -0.8677, 0.1, 50);
      c.position.set(2 - 0.12, 5.6, 5);
      c.lookAt(-0.12, 0, 0);
      sc.background = new T.Color("#293747");
      sc.add(new T.HemisphereLight("#fffaff", "#c5acff", 1.31));
      for (const [color, i, pos] of [
        ["#fff0de", 1.84, [-5, 10, 4]],
        ["#ffdcab", 1.12, [4, 4, -5]],
      ]) {
        const l = new T.DirectionalLight(color, i);
        l.position.set(...pos);
        sc.add(l);
      }
      const renderer = new T.WebGLRenderer({
        antialias: true,
        preserveDrawingBuffer: true,
      });
      renderer.setSize(960, 490);
      document.body.replaceChildren(renderer.domElement);
      let skinned = 0,
        joints = 0,
        bad = 0,
        images = [],
        body;
      group.traverse((m) => {
        if (!m.isMesh) return;
        if (m.material.map) {
          body = m;
          for (const img of [m.material.map, m.material.roughnessMap])
            images.push([img.image.width, img.image.height, img.colorSpace]);
        }
        if (!m.isSkinnedMesh) return;
        skinned++;
        joints = m.skeleton.bones.length;
        const { skinIndex, skinWeight } = m.geometry.attributes;
        for (let v = 0; v < skinIndex.count; v++) {
          let sum = 0;
          for (let i = 0; i < 4; i++) {
            sum += skinWeight.getComponent(v, i);
            if (skinIndex.getComponent(v, i) >= joints) bad++;
          }
          if (Math.abs(sum - 1) > 0.001) bad++;
        }
      });
      const sample = (t) => {
        mix.setTime(t);
        sc.updateMatrixWorld(true);
        return body
          ? body.getVertexPosition(0, new T.Vector3())
          : new T.Vector3();
      };
      const a = sample(0),
        b = sample(clip.duration / 4),
        end = sample(clip.duration - 0.0001);
      sample(id === "motion" ? clip.duration / 4 : 0);
      renderer.render(sc, c);
      return {
        seconds: clip.duration,
        skinned,
        joints,
        bad,
        images,
        travel: a.distanceTo(b),
        seam: a.distanceTo(end),
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      };
    }, id);
    await page.screenshot({ path: root + "web-" + id + ".png" });
  }
  const m = report.after;
  assert.equal(m.skinned, 4);
  assert.equal(m.joints, 12);
  assert.equal(m.bad, 0);
  assert.equal(m.images.length, 2);
  assert.ok(m.travel > 0.01 && m.seam < 0.001);
  assert.ok(Math.abs(m.seconds - report.before.seconds) < 0.001);
  console.log(report.after);
  await writeFile(root + "web.json", JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
