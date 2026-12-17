// FFMPEG=/path/to/ffmpeg node film/maps.mjs [preview] [theme]
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
const browser = await chromium.launch({
  channel:
    process.env.BROWSER_CHANNEL ||
    (process.platform === "win32" ? "msedge" : undefined),
});
const preview = process.argv.includes("preview");
const dir = preview ? "test-results/maps" : "public/film/maps";
await mkdir(dir, { recursive: true });
try {
  const page = await browser.newPage();
  await page.addScriptTag({ path: "film/worlds.js" });
  for (const id of ["dalat", "hoian", "space", "dragon"]) {
    if (
      process.argv.slice(2).some((x) => x !== "preview") &&
      !process.argv.includes(id)
    )
      continue;
    await page.evaluate((id) => {
      window.paint = window.drawWorld(id);
    }, id);
    const frame = async (t) =>
      Buffer.from(await page.evaluate((t) => window.paint(t), t), "base64");
    await writeFile(dir + "/" + id + ".jpg", await frame(0));
    if (preview) continue;
    const enc = spawn(
      process.env.FFMPEG || "ffmpeg",
      [
        "-v",
        "error",
        "-y",
        "-f",
        "image2pipe",
        "-framerate",
        "24",
        "-vcodec",
        "mjpeg",
        "-i",
        "pipe:0",
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "17",
        "-maxrate",
        "6200k",
        "-bufsize",
        "12400k",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        dir + "/" + id + ".mp4",
      ],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const done = once(enc, "close");
    try {
      for (let i = 0; i < 288; i++)
        if (!enc.stdin.write(await frame(i / 24)))
          await once(enc.stdin, "drain");
      enc.stdin.end();
      if ((await done)[0]) throw Error("encoding " + id);
      console.log(id, "288 frames");
    } finally {
      enc.kill();
    }
  }
} finally {
  await browser.close();
}
