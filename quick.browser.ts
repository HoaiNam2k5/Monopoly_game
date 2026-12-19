import { once } from "node:events";
import assert from "node:assert/strict";
import { chromium, type Page } from "playwright";
import { mkdir } from "node:fs/promises";
import { createGameServer } from "./server.ts";

const app = createGameServer(":memory:");
app.http.listen(0, "127.0.0.1");
await once(app.http, "listening");
const addr = app.http.address();
assert.ok(addr && typeof addr !== "string");
const url = "http://127.0.0.1:" + addr.port;
const browser = await chromium.launch({
  channel:
    process.env.BROWSER_CHANNEL ||
    (process.platform === "win32" ? "msedge" : undefined),
  args: ["--enable-unsafe-swiftshader"],
});
try {
  await mkdir("test-results", { recursive: true });
  const errors: string[] = [];
  async function player(name: string, i: number) {
    const p = await browser.newPage({
      viewport:
        i === 0
          ? { width: 1440, height: 900 }
          : i === 2
            ? { width: 740, height: 360 }
            : { width: 375, height: 812 },
    });
    p.setDefaultTimeout(18000);
    p.on("pageerror", (e) => errors.push(e.message));
    const registered = await p.request.post(url + "/api/register", {
      data: { name, password: crypto.randomUUID() },
    });
    assert.ok(registered.ok());
    if (i) await p.addInitScript(() => (localStorage.viewMode = "2d"));
    await p.goto(url);
    await p.locator(".journey-continue").click();
    await p.locator(".selection").waitFor();
    return p;
  }
  const [a, b, c, d] = await Promise.all(
    ["Mít", "Bơ", "Cam", "Ổi"].map(player),
  );
  const match = (p: Page) =>
    p.getByRole("button", { name: "Ghép nhanh" }).click();
  const cancel = (p: Page) =>
    p.getByRole("button", { name: "Hủy tìm" }).click();
  const opening = ".match-opening";
  const closet = a.locator(".closet");
  const choose = (name: string) =>
    closet.getByRole("button", { name, exact: true }).click();
  await a.locator(".open-closet").click();
  await closet.locator("canvas").waitFor();
  await closet.locator(".flat-preview").waitFor({ state: "detached" });
  await closet.locator(".skin-grid .rack-model").nth(7).waitFor();
  await a.screenshot({ path: "test-results/closet-male.png" });
  await choose("Nữ");
  await a.waitForTimeout(620);
  await a.screenshot({ path: "test-results/closet-female.png" });
  await choose("Trang phục");
  await choose("Cánh bướm");
  const mirror = await closet.locator(".mirror").boundingBox();
  assert.ok(mirror);
  await a.mouse.move(mirror.x + 80, mirror.y + 90);
  await a.mouse.down();
  await a.mouse.move(mirror.x + 126, mirror.y + 90, { steps: 6 });
  await a.mouse.up();
  await closet.locator(".skin-grid .rack-model").nth(7).waitFor();
  await a.screenshot({ path: "test-results/closet-wings.png" });
  for (const [tab, item, file] of [
    ["Xúc xắc", "Đào hồng", "dice"],
    ["Nhà", "Đảo Rồng", "house"],
    ["Phi thuyền", "UFO bạc hà", "ship"],
  ]) {
    await choose(tab);
    await choose(item);
    await closet.locator(".skin-grid .rack-model").last().waitFor();
    await a.screenshot({ path: "test-results/closet-" + file + ".png" });
  }
  await choose("Lưu tủ đồ");
  await closet.waitFor({ state: "hidden" });
  // A second skin can have a different vehicle. Returning to the first
  // skin through the character arrows restores its original vehicle.
  await a.locator(".selection .open-closet").click();
  await choose("Phi công");
  await choose("Phi thuyền");
  await choose("Vịt bay");
  await choose("Lưu tủ đồ");
  await closet.waitFor({ state: "hidden" });
  await a.reload();
  await a.locator(".journey-sky").getByText("Phi công").waitFor();
  await a.getByLabel("Skin trước").click();
  await a
    .locator(".hero-choice")
    .getByRole("button", { name: "Nữ", pressed: true })
    .waitFor();
  await a.locator(".journey-continue").click();
  await a.locator(".selection .open-closet").click();
  await closet.getByRole("button", { name: "Nữ", pressed: true }).waitFor();
  await choose("Phi thuyền");
  await closet
    .getByRole("button", { name: "UFO bạc hà", pressed: true })
    .waitFor();
  await choose("Skin");
  await choose("Phi công");
  await choose("Phi thuyền");
  await closet
    .getByRole("button", { name: "Vịt bay", pressed: true })
    .waitFor();
  await choose("Đóng");
  await b.locator(".open-closet").click();
  await b.locator(".flat-preview").waitFor();
  await b.screenshot({ path: "test-results/closet-mobile.png" });
  await b.getByRole("button", { name: "Đóng", exact: true }).click();
  await match(a);
  await a.locator(".quick-search").waitFor();
  await cancel(a);
  await a.locator(".selection").waitFor();
  assert.equal(new URL(a.url()).search, "");
  // Measure DOM transitions in the page, excluding Playwright polling and screenshot delays.
  await a.evaluate(() => {
    let started = false;
    const observer = new MutationObserver(() => {
      if (!started && document.querySelector(".quick-search")) {
        performance.mark("search");
        started = true;
      }
      if (started && document.querySelector(".match-opening")) {
        performance.measure("match", "search");
        observer.disconnect();
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
  await match(a);
  await a.getByRole("timer").waitFor();
  await match(b);
  await a.getByText("2/4", { exact: true }).waitFor();
  await b
    .locator('.quick-search [data-self=false] .figurine[style*="female-7-"]')
    .waitFor();
  assert.equal(
    await b.locator('.quick-search .figurine[data-piece="0"]').count(),
    2,
  );
  await a
    .locator(".quick-search [data-self=false] .velvet")
    .waitFor({ state: "attached" });
  await a.locator(".quick-search .room-cast canvas").waitFor();
  await b
    .locator(".quick-search .curtain-call .velvet")
    .waitFor({ state: "detached" });
  await a
    .locator(".quick-search .stage-place .velvet")
    .waitFor({ state: "detached" });
  await a.screenshot({ path: "test-results/quick.png" });
  await b.screenshot({ path: "test-results/quick-mobile.png" });
  await Promise.all(
    [a, b].map((p) =>
      p
        .locator(".quick-intro .stage-place:nth-child(4) > .velvet")
        .waitFor({ state: "attached" }),
    ),
  );
  const elapsed = await a.evaluate(
    () => performance.getEntriesByName("match")[0].duration,
  );
  assert.ok(elapsed >= 9500 && elapsed < 11000, String(elapsed));
  console.log("Quick search to opening in ms", elapsed);
  assert.equal(
    await b.locator(".quick-intro .stage-place > .velvet").count(),
    4,
  );
  for (const p of [a, b]) {
    assert.equal(
      await p.locator(".quick-intro .stage-place[data-piece]").count(),
      4,
    );
    assert.equal(
      await p
        .locator(".quick-intro .billing small")
        .getByText("Bot", { exact: true })
        .count(),
      2,
    );
  }
  await b.waitForTimeout(900);
  await b.screenshot({ path: "test-results/quick-full.png" });
  await b.locator(".opening-skip").click();
  await b.locator(".bp-board").waitFor();
  await a.locator(opening).waitFor({ state: "detached" });
  await a.locator(".table-stage[data-loaded] canvas").waitFor();
  await a.locator(".bp-player").nth(3).waitFor();
  await a.screenshot({ path: "test-results/quick-board.png" });
  await Promise.all([a.close(), b.close()]);
  await match(c);
  await match(d);
  await c.getByText("2/4", { exact: true }).waitFor();
  await c
    .locator(".quick-search .curtain-call .velvet")
    .waitFor({ state: "detached" });
  await c.screenshot({ path: "test-results/quick-wide.png" });
  assert.ok(
    await c
      .locator(".quick-search")
      .evaluate(
        (el) =>
          el.scrollHeight <= el.clientHeight + 1 &&
          el.scrollWidth <= el.clientWidth + 1,
      ),
  );
  await cancel(c);
  await d.getByText("1/4", { exact: true }).waitFor();
  assert.equal(
    await d.locator(".stage-place:nth-child(2)[data-self=true]").count(),
    1,
  );
  await cancel(d);
  await d.locator(".selection").waitFor();
  const e = await player("Dâu", 1);
  const f = await player("Me", 1);
  await Promise.all([c, d, e].map(match));
  await c.getByText("3/4", { exact: true }).waitFor();
  await match(f);
  await Promise.all(
    [c, d, e, f].map((p) => p.locator(opening).waitFor({ timeout: 4000 })),
  );
  assert.equal(
    await f.locator(".quick-intro .stage-place[data-piece]").count(),
    4,
  );
  assert.equal(await f.getByText("Bot", { exact: true }).count(), 0);
  await f.locator(".opening-skip").click();
  await f.locator(".bp-board").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Quick match, saved wardrobe, cancellation, two bots, 2D and 3D OK",
  );
} finally {
  await browser.close();
  await app.close();
}
