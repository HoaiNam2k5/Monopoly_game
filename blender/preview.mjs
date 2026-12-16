// Inspect the actual exported GLBs without installing another Blender add-on.
import { chromium } from "playwright";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  channel:
    process.env.BROWSER_CHANNEL ||
    (process.platform === "win32" ? "msedge" : undefined),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  await mkdir("test-results", { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 640 },
  });
  const before = process.argv.includes("--before");
  await page.route("http://preview.local/**", async (r) => {
    const file = new URL(r.request().url()).pathname.slice(1);
    if (file === "pose.js") {
      const ts = await import("typescript");
      const body = ts.transpileModule(await readFile("pawnPose.ts", "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.ESNext,
          target: ts.ScriptTarget.ES2022,
        },
      }).outputText;
      return r.fulfill({ contentType: "text/javascript", body });
    }
    if (file === "motion.mjs")
      return r.fulfill({
        path: "blender/motion.mjs",
        contentType: "text/javascript",
      });
    if (!file)
      return r.fulfill({
        contentType: "text/html",
        body: '<body style="margin:0"><script type="importmap">{"imports":{"three":"/build/three.module.js"}}</script></body>',
      });
    if (/^[a-z0-9-]+\.glb$/.test(file))
      return r.fulfill({
        path: (before ? "dist/" : "public/") + "models/" + file,
      });
    if (/^(build|examples\/jsm)\/[a-zA-Z0-9./]+\.js$/.test(file))
      return r.fulfill({ path: "node_modules/three/" + file });
    return r.abort();
  });
  await page.goto("http://preview.local/");
  if (process.argv.includes("--motion")) {
    await page.setViewportSize({ width: 1120, height: 336 });
    await page.evaluate(async () => {
      await import("/motion.mjs");
    });
    await page.screenshot({ path: "test-results/poses.png" });
    const data = await page.evaluate(async () =>
      (await import("/motion.mjs")).record(),
    );
    await writeFile(
      "test-results/chibi-motion.webm",
      Buffer.from(data, "base64"),
    );
    console.log("8 rigs OK, video decoded");
  } else
    for (const group of ["houses", "chibis"]) {
      await page.setViewportSize({
        width: 1280,
        height: group === "houses" ? 960 : 640,
      });
      await page.evaluate(async (group) => {
        const T = await import("three");
        const { GLTFLoader } =
          await import("/examples/jsm/loaders/GLTFLoader.js");
        const loader = new GLTFLoader();
        const renderer = new T.WebGLRenderer({
          antialias: true,
          preserveDrawingBuffer: true,
        });
        renderer.setSize(innerWidth, innerHeight);
        document.body.replaceChildren(renderer.domElement);
        renderer.setScissorTest(true);
        const houses = group === "houses";
        const items = houses
          ? [1, 2, 3].flatMap((level) =>
              ["dalat", "hoian", "space", "dragon"].map(
                (t) => t + "-house" + level,
              ),
            )
          : Array.from({ length: 8 }, (_, i) => "pawn" + i);
        for (const [i, id] of items.entries()) {
          const { scene } = await loader.loadAsync("/" + id + ".glb");
          const x = 320 * (i % 4),
            y = innerHeight - 320 * (1 + Math.floor(i / 4));
          renderer.setScissor(x, y, 320, 320);
          renderer.setViewport(x, y, 320, 320);
          renderer.setClearColor(
            new T.Color(
              houses
                ? ["#e4daf6", "#ffe6bf", "#ccd8ff", "#c9f2eb"][i % 4]
                : i < 4
                  ? "#ffe7d8"
                  : "#d1eeff",
            ),
          );
          const sun = new T.DirectionalLight("#fff0de", 1.84);
          sun.position.set(-5, 10, 4);
          const rim = new T.DirectionalLight("#ffdcab", 1.12);
          rim.position.set(4, 4, -5);
          const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 30);
          const target = new T.Box3()
            .setFromObject(scene)
            .getCenter(new T.Vector3());
          scene.rotation.y = houses ? (i % 2 ? 0.28 : -0.14) : 0;
          camera.position.set(0, houses ? 3.1 : 4.65, 5).add(target);
          camera.lookAt(target);
          camera.zoom = houses ? 1.32 : 1.64;
          camera.updateProjectionMatrix();
          scene.add(
            sun,
            rim,
            new T.HemisphereLight("#fffaff", "#c5acff", 1.31),
          );
          renderer.render(scene, camera);
        }
        renderer.dispose();
      }, group);
      await page.screenshot({
        path: "test-results/" + group + (before ? "-before" : "") + ".png",
      });
    }
} finally {
  await browser.close();
}
