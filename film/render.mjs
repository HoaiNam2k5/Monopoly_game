// Run from repo root: node film/render.mjs [preview]. FFMPEG points to an H.264 encoder.
import { createServer } from "vite";
import { chromium } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { once } from "node:events";
const portraits = process.argv.includes("portraits");
const preview = process.argv.includes("preview"),
  fps = 30;
const server = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false },
  plugins: [
    {
      name: "film",
      configureServer(vite) {
        vite.middlewares.use("/shot", (_, r) => {
          r.setHeader("Content-Type", "text/html");
          r.end(
            '<link rel="icon" href="data:,"><script type="module" src="/film/' +
              (portraits ? "portraits" : "scene") +
              '.js"></script>',
          );
        });
      },
    },
  ],
});
await server.listen();
const browser = await chromium.launch({
  channel:
    process.env.BROWSER_CHANNEL ||
    (process.platform === "win32" ? "msedge" : undefined),
  args: ["--enable-unsafe-swiftshader"],
});
let enc;
try {
  await mkdir("test-results/film", { recursive: true });
  await mkdir("public/film", { recursive: true });
  const page = await browser.newPage();
  page.on("pageerror", console.error);
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  await page.goto(
    "http://127.0.0.1:" + server.httpServer.address().port + "/shot",
  );
  await page.waitForFunction(() => window.frameReady);
  const frame = async (t) =>
    Buffer.from(await page.evaluate((t) => window.frameReady(t), t), "base64");
  if (portraits) {
    await mkdir("public/art/looks", { recursive: true });
    for (const gender of ["default", "male", "female"])
      for (let outfit = 0; outfit < 4; outfit++)
        for (let i = 0; i < 4; i++) {
          if (gender === "default" && !outfit) {
            await writeFile(
              "public/art/" +
                ["pawns", "chaos", "pawns-face", "chaos-face"][i] +
                ".png",
              await frame([i, gender, outfit]),
            );
            continue;
          }
          await writeFile(
            "public/art/looks/" + gender + "-" + outfit + "-" + i + ".webp",
            await frame([i, gender, outfit]),
          );
        }
    await writeFile("public/art/looks/houses.webp", await frame(["houses"]));
  } else if (preview) {
    for (const time of [
      0, 0.76, 1.38, 2.18, 2.95, 3.5, 4.2, 5.6, 6.9, 10.9, 14.9,
    ])
      await writeFile("test-results/film/" + time + ".jpg", await frame(time));
  } else {
    enc = spawn(
      process.env.FFMPEG || "ffmpeg",
      [
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "image2pipe",
        "-framerate",
        String(fps),
        "-vcodec",
        "mjpeg",
        "-i",
        "pipe:0",
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-vf",
        "scale=1920:1080:flags=lanczos",
        "-crf",
        "16",
        "-maxrate",
        "13500k",
        "-bufsize",
        "20250k",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        "public/film/land-rush.mp4",
      ],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const done = once(enc, "close");
    for (let i = 0; i < 16 * fps; i++) {
      const data = await frame(i / fps);
      if (i === 0)
        await writeFile("public/film/land-rush.jpg", await frame(2.95));
      if (!enc.stdin.write(data)) await once(enc.stdin, "drain");
      if (i % fps === 0) console.log(i / fps + "s", new Date().toISOString());
    }
    enc.stdin.end();
    if ((await done)[0]) throw Error("encoding failed");
  }
} finally {
  enc?.kill();
  await browser.close();
  await server.close();
}
