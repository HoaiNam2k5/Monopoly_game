import { chromium } from "playwright";
import { createServer } from "vite";
import assert from "node:assert/strict";

import { mkdir } from "node:fs/promises";
// The fixture is only mounted by this local test server.
const app = await createServer({
  server: { host: "127.0.0.1", port: 0, hmr: false, open: false },
  plugins: [
    {
      name: "test-board",
      transformIndexHtml: {
        order: "pre",
        handler(html) {
          return html.replace("/main.tsx", "/sceneHarness.tsx");
        },
      },
    },
  ],
});
await app.listen();
const addr = app.httpServer!.address();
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
      if (
        !this.loop &&
        this.buffer &&
        this.buffer.duration > 1 &&
        this.buffer.duration < 6
      )
        document.body.dataset.spoken = String(
          Number(document.body.dataset.spoken ?? 0) + 1,
        );
      if (this.loop && this.buffer && this.buffer.duration > 30) {
        document.body.dataset.loops = String(
          Number(document.body.dataset.loops || 0) + 1,
        );
      }
      start.apply(this, args);
    };
  });
  await page.goto("http://127.0.0.1:" + addr.port + "/", { timeout: 60000 });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const menuAction = async (name: string) => {
    await button("Mở menu ván chơi").click();
    await page
      .locator(".arena-menu")
      .getByRole("button", { name, exact: true })
      .click();
    await page.locator(".arena-menu").waitFor({ state: "hidden" });
  };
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
        if (!box.width && node.closest('[data-filled="true"]')) return [];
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
      .locator('.square3[data-filled="false"]')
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
        style:
          ".stage-hud,.corner-cast,.camera-tools,.menu-toggle { visibility:hidden }",
        quality: 90,
        clip: {
          x: box.x,
          y: box.y + 0.04 * box.height,
          width: box.width,
          height: box.height * 0.92,
        },
      });
    }
  };
  await page.locator("[data-loaded=dalat]").waitFor({ timeout: 45000 });
  assert.equal(await page.locator(".square3").count(), 40);
  // Sample the WebGL surface alone, so DOM portraits or the floor cannot satisfy this test.
  await page.waitForFunction(
    () => {
      const source = document.querySelector("canvas");
      if (!source) return false;
      const canvas = document.createElement("canvas");
      canvas.width = 300;
      canvas.height = 200;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(source, 0, 0, 300, 200);
      return [
        [49, 40],
        [251, 40],
        [49, 153],
        [251, 153],
      ].every(([x, y]) => {
        const pixels = ctx.getImageData(x - 11, y - 9, 22, 18).data;
        let opaque = 0;
        for (let i = 3; i < pixels.length; i += 4)
          if (pixels[i] > 200) opaque++;
        return opaque > 120;
      });
    },
    undefined,
    { timeout: 10000 },
  );
  const checkEdgePlayers = async (flat = false) => {
    const cards = page.locator("[data-companions] .corner-cast .bp-player");
    assert.equal(await cards.count(), 4);
    assert.equal(
      await page.locator(".hero-glints span:nth-child(3)").count(),
      1,
    );
    assert.equal(await cards.locator(".figurine").count(), flat ? 4 : 0);
    const blocked = await cards.evaluateAll((nodes) => {
      const occupied = Array.from(
        document.querySelectorAll(
          ".street-card, .arena-play > .bp-controls, .camera-tools, .menu-toggle",
        ),
      )
        .map((el) => el.getBoundingClientRect())
        .filter((b) => b.width && b.height);
      return nodes
        .filter((el) => {
          const c = el.getBoundingClientRect();
          return (
            c.x < 0 ||
            c.right > innerWidth ||
            c.y < 0 ||
            c.bottom > innerHeight ||
            occupied.some(
              (b) =>
                Math.min(c.right, b.right) > Math.max(c.left, b.left) &&
                Math.min(c.bottom, b.bottom) > Math.max(c.top, b.top),
            )
          );
        })
        .map((el) => el.getAttribute("data-seat"));
    });
    assert.deepEqual(
      blocked,
      [],
      "player badges must clear the street and controls",
    );
    if (!flat) {
      // R3F updates its drawing surface asynchronously after a layout change.
      await page.waitForFunction(() => {
        const stage = document
          .querySelector(".table-stage")!
          .getBoundingClientRect();
        const canvas = document
          .querySelector(".game-scene canvas")!
          .getBoundingClientRect();
        return matchMedia("(max-width:920px) and (orientation:portrait)")
          .matches
          ? canvas.height > stage.height * 1.3
          : canvas.width > stage.width * 1.2;
      });
    }
  };
  const snapBoards = async (id: string) => {
    await page.waitForFunction((theme) => {
      const film = document.querySelector<HTMLVideoElement>("video.map-film");
      return (
        film?.currentSrc.endsWith("/maps/" + theme + ".mp4") &&
        film.muted &&
        film.loop &&
        film.videoWidth === 1920 &&
        film.currentTime > 0.05
      );
    }, id);
    await snap(id);
    const picker = page.getByLabel("Kiểu bàn", { exact: true });
    await picker.selectOption("rectangle");
    const deeds = page.locator(".street-card");
    assert.equal(await deeds.count(), 40);
    // A perspective-projected caption must stay within the actual deed.
    const displaced = await page
      .locator(".street-card[data-occupied]")
      .evaluateAll((cells) =>
        cells
          .filter((cell) => {
            const a = cell.getBoundingClientRect(),
              b = cell.querySelector(".tile-caption")!.getBoundingClientRect();
            return (
              b.left < a.left - 1 ||
              b.right > a.right + 1 ||
              b.top < a.top - 1 ||
              b.bottom > a.bottom + 1
            );
          })
          .map((cell) => cell.getAttribute("data-cell")),
      );
    assert.deepEqual(displaced, []);
    const badLabels = await deeds.evaluateAll((nodes) =>
      nodes
        .filter((node) => {
          const [header, name, rule] = Array.from(
            node.querySelector(".tile-caption")!.children,
          );
          return (
            !header.textContent?.trim() ||
            !name.textContent?.trim() ||
            !rule.textContent?.trim() ||
            name.scrollWidth > name.clientWidth + 1 ||
            name.scrollHeight > node.clientHeight * 0.5 ||
            header.scrollWidth > header.clientWidth + 1 ||
            rule.scrollWidth > rule.clientWidth + 1
          );
        })
        .map((n) => n.getAttribute("title")),
    );
    assert.deepEqual(
      badLabels,
      [],
      id + " clipped captions: " + badLabels.join(", "),
    );
    await page.waitForTimeout(650);
    await checkEdgePlayers();
    await page.screenshot({ path: "test-results/" + id + "-rectangle.png" });
    if (process.env.PREVIEWS === "1" || process.env.STREET_PREVIEWS === "1") {
      const box = (await page.locator(".table-stage").boundingBox())!;
      await page.screenshot({
        path: "public/preview/" + id + "-rectangle.jpg",
        style:
          ".stage-hud,.corner-cast,.camera-tools,.menu-toggle { visibility:hidden }",
        quality: 90,
        clip: {
          x: box.x,
          y: box.y + box.height * 0.04,
          width: box.width,
          height: box.height * 0.92,
        },
      });
    }
    if (id === "dalat") {
      const board = page.locator(".bp-game");
      const stage = page.locator(".table-stage");
      const area = (await stage.boundingBox())!;
      const x = area.x + area.width / 2,
        y = area.y + area.height / 2;
      const panelBefore = await page.locator(".camera-tools").boundingBox();
      await page.mouse.move(x, y);
      await page.mouse.wheel(0, -210);
      await page.waitForFunction(
        () =>
          Number(
            document.querySelector(".bp-game")?.getAttribute("data-zoom"),
          ) > 1.4,
      );
      assert.equal(
        await page.locator("[data-compact] .bp-player .figurine").count(),
        4,
      );
      assert.deepEqual(await stage.boundingBox(), area);
      assert.deepEqual(
        await page.locator(".camera-tools").boundingBox(),
        panelBefore,
      );
      const before = (await deeds.nth(22).boundingBox())!;
      await page.mouse.down();
      await page.mouse.move(x + 92, y + 96, { steps: 6 });
      await page.mouse.up();
      const after = (await deeds.nth(22).boundingBox())!;
      assert.ok(after.x - before.x > 75 && after.y - before.y > 75);
      assert.equal(await page.locator(".bp-sheet[open]").count(), 0);
      await button("Đặt lại bàn cờ").click();
      assert.equal(await board.getAttribute("data-zoom"), "1");
      await deeds.nth(22).click();
      await page.locator(".bp-sheet[open]").waitFor();
      await page.keyboard.press("Escape");
    }
    for (const shape of ["square", "circle", "octagon"]) {
      await picker.selectOption(shape);
      await page.locator('[data-shape="' + shape + '"]').waitFor();
      await page.waitForTimeout(450);
      await snap(id + "-" + shape);
    }
    await picker.selectOption("diamond");
    await page.locator('[data-shape="diamond"]').waitFor();
  };
  await snapBoards("dalat");
  async function spin(stage: string, cell: string) {
    const street = page.locator(cell).nth(5);
    const before = await street.boundingBox();
    assert(before);
    await page.mouse.move(
      before.x + before.width / 2,
      before.y + before.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      before.x + before.width / 2 + 130,
      before.y + before.height / 2,
      { steps: 8 },
    );
    await page.mouse.up();
    assert(
      Math.abs(Number(await page.locator(stage).getAttribute("data-yaw"))) >
        0.1,
    );
    assert.equal(await page.locator(".bp-sheet[open]").count(), 0);
    assert(Math.abs((await street.boundingBox())!.x - before.x) > 20);
    if (stage === ".table-stage") await snap("angle-spin");
    await menuAction("Cài đặt");
    await button("Góc mặc định").click();
    await button("Đóng cài đặt").click();
    assert.equal(await page.locator(stage).getAttribute("data-yaw"), "0");
  }
  await spin(".table-stage", ".square3");
  assert.equal(
    await page
      .locator(".square3")
      .nth(23)
      .locator(".tile-caption small")
      .innerText(),
    "220K",
  );
  assert.equal(
    await page
      .locator(".square3")
      .nth(3)
      .locator(".tile-caption small")
      .innerText(),
    "80K",
  );
  await page.locator(".square3").nth(3).click();
  await page.locator(".bp-sheet[open] .tile-art").waitFor();
  await page.locator(".bp-sheet").screenshot({
    path: "test-results/tile-detail.png",
    animations: "disabled",
  });
  await page.keyboard.press("Escape");
  await menuAction("Cài đặt");
  await page.getByLabel("Nhạc nền", { exact: true }).fill("17");
  await page.getByLabel("Hiệu ứng", { exact: true }).fill("62");
  await button("Đóng cài đặt").click();
  await menuAction("Cài đặt");
  await page.getByLabel("Chất lượng").selectOption("high");
  await page.getByLabel("Chất lượng").selectOption("low");
  await page.getByLabel("Chất lượng").selectOption("medium");
  const slider = page.getByLabel(/Góc nhìn/);
  for (const tilt of ["34", "52"]) {
    await slider.fill(tilt);
    await button("Đóng cài đặt").click();
    await snap("angle" + tilt);
    await menuAction("Cài đặt");
  }
  await button("Góc mặc định").click();
  assert.equal(await slider.inputValue(), "47");
  await page.getByLabel("Hiệu ứng môi trường").uncheck();
  await page.waitForFunction(
    () => document.querySelector<HTMLVideoElement>(".map-film")?.paused,
  );
  await page.getByLabel("Hiệu ứng môi trường").check();
  await page.waitForFunction(
    () =>
      document.querySelector<HTMLVideoElement>(".map-film")?.paused === false,
  );
  await button("Đóng cài đặt").click();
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
  await page.locator('body[data-spoken="1"]').waitFor();
  await button("Kết thúc lượt").click();
  for (const name of ["Cơ Hội", "Khí Vận"]) {
    await page
      .locator(".demo-actions")
      .getByRole("button", { name, exact: true })
      .click();
    const ticket = page.locator("button.bp-card");
    await ticket.waitFor();
    assert.equal(await ticket.locator(".deck-emblem").count(), 1);
    assert.match(await ticket.locator(".ticket-owner").innerText(), /^(Mơ|Tuấn|Bắp|Mi) rút thẻ$/i);
    if (name === "Cơ Hội") {
      await page.waitForTimeout(2700);
      assert.ok(await ticket.isVisible());
      await ticket.waitFor({ state: "detached", timeout: 3000 });
    } else await ticket.click();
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
  await menuAction("Cài đặt");
  await page.evaluate(() => {
    localStorage.motion = "reduce";
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await page.locator("[data-loaded=dalat]").waitFor();
  await menuAction("Cài đặt");
  assert.equal(await page.getByLabel("Giảm chuyển động").count(), 0);
  await button("Đóng cài đặt").click();
  await button("Bị bắt").click();
  await arrest.waitFor();
  assert.ok(
    await arrest.evaluate(
      (el) => el.getAnimations({ subtree: true }).length > 0,
    ),
  );
  await arrest.waitFor({ state: "detached" });
  await menuAction("Cài đặt");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert.equal(
    await page.getByLabel("Nhạc nền", { exact: true }).inputValue(),
    "17",
  );
  assert.equal(
    await page.getByLabel("Hiệu ứng", { exact: true }).inputValue(),
    "62",
  );
  await button("Đóng cài đặt").click();
  await page.locator('body[data-loops="1"]').waitFor();
  for (const [i, id] of ["hoian", "space", "dragon"].entries()) {
    await button("Đổi phong cảnh").click();
    await page
      .locator(".worlds section button")
      .nth(i + 1)
      .click();
    await page.locator("[data-loaded=" + id + "]").waitFor();
    await page.locator('body[data-loops="' + (i + 2) + '"]').waitFor();
    await snapBoards(id);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await snap("mobile3d");
  const shapePicker = page.getByLabel("Kiểu bàn", { exact: true });
  await shapePicker.selectOption("rectangle");
  await checkEdgePlayers();
  await page.screenshot({ path: "test-results/rect-mobile.png" });
  const touch = await page.context().newCDPSession(page);
  const rect = (await page.locator(".table-stage").boundingBox())!;
  const fingers = (gap: number) =>
    [-1, 1].map((sign, i) => ({
      x: rect.x + rect.width / 2 + sign * gap,
      y: rect.y + rect.height / 2,
      id: i + 1,
    }));
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: fingers(36),
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: fingers(75),
  });
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await page.waitForFunction(
    () =>
      Number(document.querySelector(".bp-game")?.getAttribute("data-zoom")) >
      1.75,
  );
  await button("Đặt lại bàn cờ").click();
  await shapePicker.selectOption("diamond");
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await menuAction("Phóng to");
  await page.locator(".square3").nth(15).click();
  await page.locator(".bp-sheet[open]").waitFor();
  await page.keyboard.press("Escape");
  await menuAction("Thu nhỏ");
  await menuAction("Cài đặt");
  await button("Bàn 2D").click();
  await button("Đóng cài đặt").click();
  await page.locator(".bp-board").waitFor();
  await menuAction("Cài đặt");
  await button("Tắt âm").click();
  await button("Đóng cài đặt").click();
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
  await shapePicker.selectOption("rectangle");
  assert.equal(await page.locator(".bp-tile.street-card").count(), 40);
  await checkEdgePlayers(true);
  await button("Phóng to bàn cờ").click();
  assert.equal(await page.locator(".camera-tools output").innerText(), "128%");
  await button("Đặt lại bàn cờ").click();
  for (const shape of ["circle", "square", "octagon", "diamond"]) {
    await page.getByLabel("Kiểu bàn", { exact: true }).selectOption(shape);
    await page.locator('[data-shape="' + shape + '"]').waitFor();
    await checkLandArt();
    // Changing shape must clear the previous frame outside the new outline.
    if (shape === "diamond") {
      const corner = await page
        .locator(".flat-surface")
        .evaluate(
          (el) =>
            (el as HTMLCanvasElement)
              .getContext("2d")!
              .getImageData(240, 240, 1, 1).data[3],
        );
      assert.equal(corner, 0);
    }
  }
  await spin(".bp-board", ".bp-tile");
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
    "WebGL OK: 40 tiles, 5 layouts, 4 scenes, wheel, pan, pinch, reset, desktop + mobile, dice, houses, cards, audio and 2D",
  );
} finally {
  await browser.close();
  await app.close();
}
