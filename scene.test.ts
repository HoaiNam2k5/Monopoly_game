import { chromium } from "playwright";
import { createGameServer } from "./server";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdir } from "node:fs/promises";
const app = createGameServer(":memory:");
app.http.listen(0, "127.0.0.1");
await once(app.http, "listening");
const addr = app.http.address();
assert.ok(addr && typeof addr === "object");
const browser = await chromium.launch({
  channel:
    process.env.BROWSER_CHANNEL ||
    (process.platform === "win32" ? "msedge" : undefined),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  await mkdir("test-results", { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const failures: string[] = [];
  page.on("pageerror", (e) => {
    failures.push(e.message);
    console.error(e);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      failures.push(m.text());
      console.error(m.text());
    }
  });
  page.on("response", (r) => {
    if (r.status() >= 400) {
      failures.push(r.url());
      console.error(r.url());
    }
  });
  page.setDefaultTimeout(14000);
  await page.addInitScript(() => {
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop && this.buffer && this.buffer.duration > 30) {
        document.body.dataset.loops = String(
          Number(document.body.dataset.loops || 0) + 1,
        );
      }
      start.apply(this, args);
    };
  });
  await page.goto("http://127.0.0.1:" + addr.port + "/?demo=3d");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const checkLandArt = async () => {
    const art = page.locator(".bp-game > section .miniature");
    assert.equal(await art.count(), 22);
    const conflicts = await art.evaluateAll((nodes) => {
      const labels = Array.from(
        document.querySelectorAll(
          ".tile-caption b,.tile-caption small,.bp-land > b,.bp-land > small",
        ),
      );
      const boxes = labels.map((label) => label.getBoundingClientRect());
      return nodes.flatMap((node) => {
        const model = Number(node.getAttribute("data-model") ?? NaN);
        if (!Number.isInteger(model) || model < 0 || model >= 36)
          return ["missing model"];
        const box = node.getBoundingClientRect();
        if (
          !box.width &&
          node.closest('[data-filled="true"],[data-above-pawn="true"]')
        )
          return [];
        const size = parseFloat(getComputedStyle(node, "::before").width);
        if (
          !(
            size >=
            Math.min(
              node.parentElement!.clientHeight,
              node.parentElement!.clientWidth,
            ) *
              0.25
          )
        )
          return ["tiny " + node.parentElement!.getAttribute("aria-label")];
        return boxes.flatMap((b, i) =>
          Math.min(b.right, box.right) - Math.max(b.left, box.left) > 0.8 &&
          Math.min(b.bottom, box.bottom) - Math.max(b.top, box.top) > 0.8
            ? [
                node.parentElement!.getAttribute("aria-label") +
                  " covers " +
                  labels[i].textContent,
              ]
            : [],
        );
      });
    });
    assert.deepEqual(conflicts, []);
  };
  const checkCaptions = async () => {
    const issues = await page.locator(".tile-caption").evaluateAll((labels) => {
      const boxes = labels.map((label) => label.getBoundingClientRect());
      return labels.flatMap((label, i) => {
        const a = boxes[i];
        const style = getComputedStyle(label);
        if (
          !a.width ||
          !a.height ||
          style.opacity === "0" ||
          style.visibility === "hidden" ||
          a.left < 0 ||
          a.right > innerWidth
        )
          return ["hidden " + i];
        return boxes.flatMap((b, j) =>
          j > i &&
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
            ? [i + " overlaps " + j]
            : [],
        );
      });
    });
    assert.deepEqual(issues, []);
  };
  const snap = async (id: string) => {
    await page.evaluate(
      () =>
        new Promise<void>((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    );
    await checkCaptions();
    await checkLandArt();
    assert.equal(await page.locator(".square3 > .tile-art").count(), 40);
    const small = await page
      .locator('.square3[data-filled="false"][data-above-pawn="false"]')
      .evaluateAll((cells) =>
        cells
          .filter(
            (c) =>
              c.querySelector(".tile-art")!.getBoundingClientRect().height <
              c.clientHeight * 0.15,
          )
          .map((c) => c.getAttribute("title")),
      );
    assert.deepEqual(
      small,
      [],
      id + " illustrations too small: " + small.join(", "),
    );
    // Stress all caption positions without modifying game state.
    const cells = page.locator(".square3");
    const previous = await cells.evaluateAll((nodes) =>
      nodes.map((node) => {
        const original = node.getAttribute("data-filled")!;
        node.setAttribute("data-filled", "true");
        return original;
      }),
    );
    try {
      await checkCaptions();
    } finally {
      await cells.evaluateAll(
        (nodes, values) =>
          nodes.forEach((n, i) => n.setAttribute("data-filled", values[i])),
        previous,
      );
    }
    await page.screenshot({
      path: "test-results/" + id + ".png",
      fullPage: true,
    });
    if (
      process.env.PREVIEWS === "1" &&
      !id.startsWith("angle") &&
      id !== "mobile3d"
    ) {
      const box = await page.locator("canvas").boundingBox();
      assert(box);
      await page.screenshot({
        path: "public/preview/" + id + ".jpg",
        quality: 90,
        clip: {
          x: box.x + 0.069 * box.width,
          y: box.y + 0.105 * box.height,
          width: box.width * 0.862,
          height: box.height * 0.862,
        },
      });
    }
  };
  await page.locator("[data-loaded=dalat]").waitFor({ timeout: 20000 });
  assert.equal(await page.locator(".square3").count(), 40);
  await snap("dalat");
  assert.equal(
    await page
      .locator(".square3")
      .nth(23)
      .locator(".tile-caption small")
      .innerText(),
    "220",
  );
  assert.equal(
    await page
      .locator(".square3")
      .nth(3)
      .locator(".tile-caption small")
      .innerText(),
    "80",
  );
  await page.locator(".square3").nth(3).click();
  await page.locator(".bp-sheet[open] .tile-art").waitFor();
  await page.locator(".bp-sheet").screenshot({
    path: "test-results/tile-detail.png",
    animations: "disabled",
  });
  await page.keyboard.press("Escape");
  await button("Âm thanh").click();
  await page.getByLabel("Nhạc nền", { exact: true }).fill("17");
  await page.getByLabel("Hiệu ứng", { exact: true }).fill("62");
  await button("Đóng âm thanh").click();
  await button("Cài đặt 3D").click();
  await page.getByRole("combobox").selectOption("high");
  await page.getByRole("combobox").selectOption("low");
  await page.getByRole("combobox").selectOption("medium");
  const slider = page.getByRole("slider");
  for (const tilt of ["34", "52"]) {
    await slider.fill(tilt);
    await snap("angle" + tilt);
  }
  await button("Góc mặc định").click();
  assert.equal(await slider.inputValue(), "47");
  await page.getByLabel("Giảm chuyển động").check();
  await page.getByLabel("Hiệu ứng môi trường").uncheck();
  await page.getByLabel("Hiệu ứng môi trường").check();
  await page.getByLabel("Giảm chuyển động").uncheck();
  await button("Cài đặt 3D").click();
  for (const [label, id] of [
    ["Mừng mua đất", "cheer"],
    ["Khóc mất tiền", "cry"],
  ]) {
    await button(label).click();
    await page.waitForTimeout(410);
    await page.screenshot({
      path: "test-results/" + id + ".png",
      fullPage: true,
    });
  }
  await button("Cùng ô").click();
  await checkCaptions();
  for (let level = 2; level <= 5; level++) await button("Đổi nhà ô 03").click();
  const hotel = page.locator(".square3").nth(3);
  assert.equal(await hotel.getAttribute("data-hotel"), "true");
  assert.equal(await hotel.locator(".owner-flag").count(), 1);
  await checkCaptions();
  await page.screenshot({ path: "test-results/hotel.png" });
  await hotel.click();
  await page
    .locator(".deed tr[aria-current=true]")
    .getByText("Khách sạn")
    .waitFor();
  await page.keyboard.press("Escape");
  await button("Đổ xúc xắc").click();
  await button("Kết thúc lượt").click();
  for (const name of ["Cơ Hội", "Khí Vận"]) {
    await page
      .locator(".demo-actions")
      .getByRole("button", { name, exact: true })
      .click();
    await page.locator("button.bp-card").click();
  }
  await page.evaluate(() => {
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (time) {
      if (this.type === "triangle") document.body.dataset.siren = "played";
      start.call(this, time);
    };
  });
  await button("Bị bắt").click();
  const arrest = page.locator(".arrest");
  await arrest.waitFor();
  await page.waitForTimeout(1100);
  assert.equal(await page.locator("body").getAttribute("data-siren"), "played");
  await page.screenshot({ path: "test-results/arrest.png" });
  await arrest.waitFor({ state: "detached" });
  await button("Cài đặt 3D").click();
  await page.getByLabel("Giảm chuyển động").check();
  await button("Cài đặt 3D").click();
  await button("Bị bắt").click();
  await arrest.waitFor();
  assert.equal(
    await arrest.evaluate((el) => el.getAnimations({ subtree: true }).length),
    0,
  );
  await button("Cài đặt 3D").click();
  await page.getByLabel("Giảm chuyển động").uncheck();
  await page.reload();
  await page.locator("[data-loaded=dalat]").waitFor();
  await button("Âm thanh").click();
  assert.equal(
    await page.getByLabel("Nhạc nền", { exact: true }).inputValue(),
    "17",
  );
  assert.equal(
    await page.getByLabel("Hiệu ứng", { exact: true }).inputValue(),
    "62",
  );
  await button("Đóng âm thanh").click();
  await page.locator('body[data-loops="1"]').waitFor();
  for (const [i, id] of ["hoian", "space", "dragon"].entries()) {
    await button("Đổi phong cảnh").click();
    await page
      .locator(".worlds section button")
      .nth(i + 1)
      .click();
    await page.locator("[data-loaded=" + id + "]").waitFor();
    await page.locator('body[data-loops="' + (i + 2) + '"]').waitFor();
    await snap(id);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await snap("mobile3d");
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await button("Phóng to").click();
  await page.locator(".square3").nth(15).click();
  await page.locator(".bp-sheet[open]").waitFor();
  await page.keyboard.press("Escape");
  await button("Thu nhỏ").click();
  await button("Bàn 2D").click();
  await page.locator(".bp-board").waitFor();
  await button("Âm thanh").click();
  await button("Tắt âm").click();
  await button("Đóng âm thanh").click();
  await page.evaluate(() => {
    OscillatorNode.prototype.start = () => {
      throw Error("Muted audio started");
    };
  });
  await button("Bị bắt").click();
  await arrest.waitFor();
  await page.waitForTimeout(1100);
  await page.screenshot({
    path: "test-results/arrest-mobile.png",
    fullPage: true,
  });
  await arrest.waitFor({ state: "detached" });
  assert.equal(await page.locator(".bp-tile > .tile-art").count(), 40);
  await page.screenshot({
    path: "test-results/tiles-2d.png",
    fullPage: true,
    animations: "disabled",
  });
  await checkLandArt();
  await page.setViewportSize({ width: 1440, height: 900 });
  await checkLandArt();
  assert.deepEqual(failures, []);
  console.log(
    "WebGL OK: 40 tiles, desktop + mobile, all four scenes, picker, dice, houses, cards, quality, motion and 2D",
  );
} finally {
  await browser.close();
  await app.close();
}
