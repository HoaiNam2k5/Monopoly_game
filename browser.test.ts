import { worlds } from "./shared";
import { tiles } from "./data";
import { chromium } from "playwright";
import { mock } from "node:test";
import assert from "node:assert/strict";
import { createGameServer } from "./server.ts";
import { mkdir, readFile } from "node:fs/promises";
import { AddressInfo } from "node:net";
let now = Date.now();
const app = createGameServer(":memory:", () => now);
await new Promise<void>((resolve) => app.http.listen(0, "127.0.0.1", resolve));
const url = "http://127.0.0.1:" + (app.http.address() as AddressInfo).port;
try {
  const browser = await chromium.launch({
    args: [
      // Test allowed autoplay first. The second reload explicitly simulates a blocked play().
      "--autoplay-policy=no-user-gesture-required",
      "--enable-unsafe-swiftshader",
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
    channel:
      process.env.BROWSER_CHANNEL ||
      (process.platform === "win32" ? "msedge" : undefined),
  });
  try {
    await mkdir("test-results", { recursive: true });
    const pages = await Promise.all(
      [1440, 390, 1024, 375].map((width) =>
        browser.newPage({
          viewport: { width, height: width > 1100 ? 900 : 812 },
          reducedMotion: width === 1440 ? "no-preference" : "reduce",
        }),
      ),
    );
    const errors: string[] = [];
    for (const [i, p] of pages.entries()) {
      p.setDefaultTimeout(18000);
      if (i !== 0)
        await p.addInitScript(() => {
          localStorage.viewMode = "2d";
          localStorage.motion = "reduce";
          localStorage.quality = "low";
        });
      p.on("pageerror", (e) => errors.push(e.message));
      if (!i) {
        // Hold account restoration so even a warm local build exercises the splash.
        await p.route(
          "**/api/me",
          async (route) => {
            await p
              .locator("#boot img")
              .evaluate((el: HTMLImageElement) => el.decode());
            await p.screenshot({ path: "test-results/kit-loading.png" });
            await route.continue();
          },
          { times: 1 },
        );
      }
      let releaseBackdrop: (() => void) | undefined;
      if (i === 3) {
        const delayed = new Promise<void>((resolve) => {
          releaseBackdrop = resolve;
        });
        await p.route(
          "**/boutique-*.webp",
          async (route) => {
            await delayed;
            await route.continue();
          },
          { times: 1 },
        );
      }
      await p.goto(i === 1 || i === 2 ? pages[0].url() : url);
      await p.locator("#boot").waitFor({ state: "detached" });
      const user = ["Mít", "Bơ", "Cam", "Ổi vui"][i];
      const pass = crypto.randomUUID();
      const fill = async () => {
        await p.getByPlaceholder("Tên hiển thị trong game").fill(user);
        await p.getByPlaceholder("Ít nhất 8 ký tự").fill(pass);
      };
      await p.getByRole("button", { name: "Vào game", exact: true }).waitFor();
      assert.equal(await p.locator(".sky-cover video").count(), 1);
      await p.waitForFunction(() => {
        const v = document.querySelector("video.land-rush");
        return (
          v instanceof HTMLVideoElement &&
          v.videoWidth === 1920 &&
          v.videoHeight === 1080 &&
          v.muted &&
          v.loop &&
          !v.paused &&
          v.currentTime > 0.1
        );
      });
      if (!i) {
        await p.getByRole("button", { name: "Tạm dừng video nền" }).click();
        await p.waitForFunction(
          () =>
            document.querySelector<HTMLVideoElement>("video.land-rush")?.paused,
        );
        await p.getByRole("button", { name: "Phát tiếp video nền" }).click();
        await p.waitForFunction(
          () =>
            document.querySelector<HTMLVideoElement>("video.land-rush")
              ?.paused === false,
        );
      }
      if (!i || i === 3)
        await p.screenshot({
          path: "test-results/auth" + i + ".png",
          animations: "disabled",
        });
      if (!i) {
        const music = p.getByRole("button", { name: "Chọn nhạc nền" });
        const audio = p.locator("audio[data-local-music]");
        const playing = () =>
          p.waitForFunction(() => {
            const a = document.querySelector<HTMLAudioElement>(
              "audio[data-local-music]",
            );
            return a && !a.paused && a.currentTime > 0.05;
          });
        await music.click();
        await p
          .locator(".local-library input")
          .setInputFiles(["public/music/lobby.mp3", "public/music/dragon.mp3"]);
        await playing();

        await audio.evaluate(
          (a: HTMLAudioElement) => (a.currentTime = a.duration - 0.15),
        );
        await p.waitForFunction(
          () =>
            document.querySelector<HTMLSelectElement>(".local-library select")
              ?.value === "1",
        );
        await playing();
        await p.reload();
        await playing();
        await p.addInitScript(() => {
          let interacted = false;
          document.addEventListener(
            "click",
            () => {
              interacted = true;
            },
            { capture: true, once: true },
          );
          const play = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function () {
            if (this.hasAttribute("data-local-music") && !interacted) {
              document.body.dataset.blocked = "yes";
              return Promise.reject(
                new DOMException("gesture required", "NotAllowedError"),
              );
            }
            return play.call(this);
          };
        });
        await p.reload();
        await p.locator("body[data-blocked=yes]").waitFor();
        await p.getByPlaceholder("Tên hiển thị trong game").click();
        await playing();
        await p.getByRole("button", { name: "Âm thanh", exact: true }).click();
        await p.getByRole("button", { name: "Tắt âm", exact: true }).click();
        await p.reload();
        await p.waitForFunction(() =>
          document
            .querySelector<HTMLAudioElement>("audio[data-local-music]")
            ?.src.startsWith("blob:"),
        );
        await p.getByRole("button", { name: "Âm thanh", exact: true }).click();
        assert(await audio.evaluate((a: HTMLAudioElement) => a.paused));
        await p.getByRole("button", { name: "Bật âm", exact: true }).click();
        await playing();
        await p.keyboard.press("Escape");
        await music.click();
        await p.getByRole("button", { name: "Xóa nhạc đã lưu" }).click();
        await p.locator(".local-library select").waitFor({ state: "detached" });
        await p
          .locator(".music-player")
          .getByRole("button", { name: "Piano Beethoven", exact: true })
          .click();
        assert.equal(await audio.getAttribute("src"), null);
        const password = p.locator('input[name="password"]');
        await password.focus();

        assert.match(
          (await p.locator(".login-portrait img").getAttribute("src")) ?? "",
          /kitten/,
        );
        const arm = p.locator(".portrait-arm").first();
        await p
          .locator(".login-portrait img")
          .evaluate((el: HTMLImageElement) => el.decode());
        await p.waitForTimeout(550);
        assert.equal(
          await arm.evaluate((el) => getComputedStyle(el).transform),
          "matrix(1, 0, 0, 1, 0, 0)",
        );
        await p.getByRole("button", { name: "Hiện mật khẩu" }).click();
        assert.equal(await password.getAttribute("type"), "text");
        await p.getByRole("button", { name: "Ẩn mật khẩu" }).click();
        assert.equal(await password.getAttribute("type"), "password");
      }
      await p.getByRole("button", { name: "Đăng ký", exact: true }).click();
      await fill();
      const confirm = p.getByPlaceholder("Nhập lại mật khẩu");
      if (!i) {
        let submitted = false;
        p.on("request", (r) => {
          if (r.url().endsWith("/api/register")) submitted = true;
        });
        await confirm.fill("khong-khop");
        await p.getByRole("button", { name: "Tạo tài khoản" }).click();
        await p.getByText(/chưa khớp/).waitFor();
        assert.equal(submitted, false);
        await p.getByRole("button", { name: "Hiện mật khẩu xác nhận" }).click();
        assert.equal(await confirm.getAttribute("type"), "text");
        await p.getByRole("button", { name: "Ẩn mật khẩu xác nhận" }).click();
      }
      await confirm.fill(pass);
      if (i === 3)
        await p.screenshot({
          path: "test-results/register.png",
          fullPage: true,
        });
      await p.getByRole("button", { name: "Tạo tài khoản" }).click();
      if (!i) {
        await p.getByRole("button", { name: "Đăng xuất" }).click();
        await p.getByRole("button", { name: "Đăng nhập" }).click();
        assert.equal(await confirm.count(), 0);
        await fill();
        await p.getByRole("button", { name: "Vào game" }).click();
      }
      await p.locator(".hero-choice").waitFor();
      assert.equal(await p.locator(".sky-cover video").count(), 0);
      await p.locator(i ? ".fitting-set" : ".journey-preview canvas").waitFor();
      if (releaseBackdrop) {
        const cover = p.locator('.scene-flight[data-scene="hero"]');
        // A slow room must stay covered past the former 1.6 second cutoff.
        await p.waitForTimeout(2200);
        assert.equal(await cover.getAttribute("data-hold"), "true");
        assert.ok(await cover.isVisible());
        assert.equal(
          await p.locator("main").evaluate((el) => el.hasAttribute("inert")),
          true,
        );
        releaseBackdrop();
        await p.locator('.journey-preview[data-loaded="true"]').waitFor();
        await cover.waitFor({ state: "hidden" });
        assert.equal(
          await p.locator("main").evaluate((el) => el.hasAttribute("inert")),
          false,
        );
      }
      await p.locator(".hero-choice .room-entry").waitFor();
      assert.equal(await p.getByText("Vào sảnh", { exact: true }).count(), 0);
      if (!i || i === 3) {
        if (!i) {
          const spin = p.locator(".hero-spin");
          await spin.press("ArrowRight");
          assert.equal(await spin.getAttribute("aria-valuenow"), "30");
          await spin.press("Home");
          assert.equal(await spin.getAttribute("aria-valuenow"), "0");
        } else assert.equal(await p.locator(".hero-spin").count(), 0);
        if (i === 3) {
          await p.getByRole("button", { name: "Nữ", exact: true }).click();
          await p
            .locator(".journey-flat .figurine[style*='female-0-']")
            .waitFor();
        }
        await p.getByLabel("Skin tiếp theo").click();
        await p.locator(".journey-sky").getByText("Phi công").waitFor();
        await p.getByLabel("Skin trước").click();
        await p.screenshot({
          path: "test-results/character" + i + ".png",
          animations: "disabled",
          fullPage: true,
        });
      }

      await p.locator(".selection").waitFor();
      if (i === 1 || i === 2)
        assert.equal(
          await p.getByPlaceholder("Nhập mã phòng").inputValue(),
          new URL(pages[0].url()).searchParams.get("phong"),
        );
      assert.equal(await p.locator(".roster").count(), 0);
      if (!i || i === 3)
        await p.screenshot({
          path: "test-results/home" + i + ".png",
          animations: "disabled",
        });
      if (i === 3) {
        await p.getByRole("button", { name: "Vào phòng", exact: true }).click();
        await p
          .getByPlaceholder("Nhập mã phòng")
          .fill(new URL(pages[0].url()).searchParams.get("phong")!);
      }
      if (!i) {
        await p.getByRole("button", { name: "Xếp hạng", exact: true }).click();
        await p.getByText("Tỉ lệ thắng").waitFor();
        await p.getByLabel("Đóng bảng xếp hạng").click();
        await p.getByLabel("Thời gian ván").selectOption("30");
        await p
          .locator(".random-board")
          .filter({ hasText: "Bản đồ ngẫu nhiên" })
          .waitFor();
      }
      assert.equal(await p.locator(".map-choice,.shape-choice").count(), 0);
      await p.getByText(i ? "Vào phòng" : "Tạo phòng", { exact: true }).click();
      await p.locator(".lobby").waitFor();
      if (i === 3)
        await p.locator(".stage-seats [data-outfit='female-0']").waitFor();
      assert(
        await p
          .getByRole("button", { name: "Sẵn sàng", exact: true })
          .isEnabled(),
      );
      assert.equal(await p.locator(".roster").count(), 0);
      assert.equal(await p.getByText("Chụp hoặc tải ảnh mặt").count(), 1);
      assert.equal(
        await p.locator(".stage-seats .stage-place[data-piece='0']").count(),
        i || 1,
      );
      await p.locator('.theatre[data-lit="true"]').waitFor();
      if (!i) {
        await p.locator(".room-cast canvas").waitFor();
        await p.screenshot({
          path: "test-results/choose-in-lobby.png",
          animations: "disabled",
          fullPage: true,
        });
      }
      if (i === 0 || i === 3) {
        await p.getByText("Chụp hoặc tải ảnh mặt").click();
        if (i === 0) {
          await p.getByText("Mở camera").click();
          await p.getByText("Chụp ngay").click();
          await p.getByText(/Chưa thấy khuôn mặt/).waitFor();
          assert.ok(
            await p
              .locator(".face-editor video")
              .evaluate((el) => !(el as HTMLVideoElement).srcObject),
          );
        }
        if (i === 3) {
          await p.evaluate(() => {
            navigator.mediaDevices.getUserMedia = async () => {
              throw new DOMException("Denied", "NotAllowedError");
            };
          });
          await p.getByText("Mở camera").click();
          await p.locator(".face-editor [role=alert]").waitFor();
        }
        const data = await p.evaluate(() => {
          const c = document.createElement("canvas");
          c.width = 220;
          c.height = 200;
          const ctx = c.getContext("2d")!;
          ctx.fillStyle = "#24e7ed";
          ctx.fillRect(0, 0, 220, 200);
          ctx.font = "114px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("😜", 110, 138);
          return c.toDataURL().split(",")[1];
        });
        await p
          .locator(".face-editor input[type=file]")
          .first()
          .setInputFiles({
            name: "sample.png",
            mimeType: "image/png",
            buffer: Buffer.from(data, "base64"),
          });
        await p.locator(".face-editor input[type=range]").fill("1.35");
        await p.locator(".face-crop").press("ArrowRight");
        await p.locator(".face-stage .pawn-face").waitFor();
        if (i === 0) {
          await p
            .locator(".face-editor input[type=file]")
            .first()
            .setInputFiles("toan.jpg");
          await p.locator(".face-editor input[type=range]").waitFor();
          await p.locator(".face-detected").waitFor();
          await p.locator(".face-stage .pawn-face").waitFor();
          await p
            .locator(".face-editor")
            .screenshot({ path: "test-results/portrait.png" });
          const duo = await p.evaluate(
            async (jpg) => {
              const photo = new Image();
              photo.src = "data:image/jpeg;base64," + jpg;
              await photo.decode();
              const c = document.createElement("canvas");
              c.width = 720;
              c.height = 360;
              const ctx = c.getContext("2d")!;
              for (const x of [0, 360])
                ctx.drawImage(photo, 435, 275, 800, 800, x, 0, 360, 360);
              return c.toDataURL().split(",")[1];
            },
            (await readFile("toan.jpg")).toString("base64"),
          );
          await p
            .locator(".face-editor input[type=file]")
            .first()
            .setInputFiles({
              name: "pair.png",
              mimeType: "image/png",
              buffer: Buffer.from(duo, "base64"),
            });
          await p.getByRole("button", { name: "Mặt 2" }).click();
          await p
            .locator('.face-detected [aria-label="Mặt 2"][aria-pressed=true]')
            .waitFor();
          await p
            .locator(".face-editor")
            .screenshot({ path: "test-results/pair.png" });
        }
        await p.screenshot({ path: "test-results/face" + i + ".png" });
        await p.getByText("Gắn mặt vào nhân vật").click();
        await p
          .locator(".stage-seats .stage-place[data-portrait]")
          .nth(i === 0 ? 0 : 1)
          .waitFor();
        if (!i) {
          await p.locator(".open-closet").click();
          await p.locator(".closet canvas").waitFor();
          for (const n of [0, 1, 2, 3, 5, 6, 7, 4]) {
            const choice = p.locator(".skin-grid button").nth(n);
            await choice.click();
            assert.equal(await choice.getAttribute("aria-pressed"), "true");
          }
          await p.getByRole("button", { name: "Lưu tủ đồ" }).click();
          await p
            .locator(
              '.stage-seats .stage-place[data-piece="4"][data-portrait][data-arrived="true"]',
            )
            .waitFor();
        }
      }
      const lobby = pages[0];
      if (!i) {
        await p.getByText("Thêm bot", { exact: true }).click();
        await p.getByRole("button", { name: "Gỡ Bot Báo" }).click();
        await p.getByText("Thêm bot", { exact: true }).waitFor();
      } else {
        assert.equal(
          await p.getByRole("button", { name: "Thêm bot" }).count(),
          0,
        );
        assert.equal(
          await p.getByRole("button", { name: "Đổi phong cảnh" }).count(),
          0,
        );
      }
      await p
        .locator(".room-map")
        .filter({ hasText: /Bàn chữ nhật.*ngẫu nhiên/i })
        .waitFor();
      await lobby.getByText("Phòng chờ · " + (i + 1) + "/4").waitFor();
      const startButton = lobby.getByRole("button", {
        name: "Bắt đầu",
        exact: true,
      });
      assert.ok(await startButton.isDisabled());
      if (i === 0) {
        await p.locator(".open-closet").click();
        for (const name of [
          "Nữ",
          "Trang phục",
          "Thiên sứ",
          "Xúc xắc",
          "Hắc kim",
          "Nhà",
          "Đảo Rồng",
          "Skin",
        ])
          await p
            .locator(".closet")
            .getByRole("button", { name, exact: true })
            .click();
        await p.screenshot({ path: "test-results/wardrobe.png" });
        await p.locator(".closet footer button").last().click();
      }
      await p
        .locator('.stage-seats [data-outfit="female-2"]')
        .first()
        .waitFor();
      await p.getByRole("button", { name: "Sẵn sàng", exact: true }).click();
      await lobby.locator('.stage-seats [data-ready="true"]').nth(i).waitFor();
      assert.equal(await startButton.isEnabled(), i >= 1);
      await p.getByText("Hủy sẵn sàng").waitFor();
    }
    const host = pages[0];
    for (const p of pages)
      await p
        .locator(".stage-seats .stage-place[data-portrait]")
        .nth(1)
        .waitFor();
    await pages[3].getByText("Gỡ ảnh").click();
    for (const p of pages)
      await p
        .locator(".stage-seats .stage-place[data-portrait]")
        .nth(1)
        .waitFor({ state: "detached" });
    await host.screenshot({ path: "test-results/lobby.png", fullPage: true });
    await pages[3].screenshot({
      path: "test-results/lobby-mobile.png",
      fullPage: true,
    });
    for (const p of pages)
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    await host.getByText("Bắt đầu", { exact: true }).click();
    const opening = ".match-opening";
    await host.locator(opening).waitFor();
    const chosenId = await host
      .locator("[data-shape]")
      .getAttribute("data-theme");
    const chosen = worlds.find((w) => w.id === chosenId);
    assert.ok(chosen);
    await Promise.all(
      pages.map(async (p) => {
        await p.locator(opening).waitFor();
        assert.equal(await p.locator(".opening-lineup li").count(), 4);
        assert.equal(await p.locator(".arena-play[inert]").count(), 1);
        assert.equal(
          await p.locator("[data-shape]").getAttribute("data-theme"),
          chosen.id,
        );
        assert.equal(
          await p.locator(".opening-map").textContent(),
          chosen.name,
        );
      }),
    );
    await pages[1].getByRole("button", { name: "Bỏ qua", exact: true }).click();
    await pages[1].locator(opening).waitFor({ state: "detached" });
    assert.equal(await host.locator(opening).count(), 1);
    await pages[2].keyboard.press("Escape");
    await pages[2].locator(opening).waitFor({ state: "detached" });
    await host.waitForTimeout(650);
    await Promise.all(
      [host, pages[3]].map((p, i) =>
        p.screenshot({ path: "test-results/intro" + i + ".png" }),
      ),
    );
    await host.waitForTimeout(1450);
    await host.screenshot({ path: "test-results/intro-pan.png" });
    await host.locator(opening).waitFor({ state: "detached" });
    assert.equal(await host.locator(".arena-play[inert]").count(), 0);
    await host.locator(`[data-loaded=${chosen.id}] canvas`).waitFor();
    // The rectangular board reserves 16% on each side for the two pairs of pilots.
    const waitForAlignment = () =>
      host.waitForFunction(
        () => {
          const stage = document.querySelector(".table-stage")!;
          const camera = stage.querySelector(".board-camera")!;
          const canvas = stage.querySelector("canvas")!;
          const box = stage.getBoundingClientRect(),
            surface = canvas.getBoundingClientRect();
          return (
            Math.abs(surface.width - box.width * 1.32) < 2 &&
            Math.abs(surface.height - box.height) < 2 &&
            Math.abs(
              surface.left + surface.width / 2 - box.left - box.width / 2,
            ) < 2 &&
            new DOMMatrix(getComputedStyle(camera).transform).isIdentity &&
            stage.querySelectorAll(".street-card").length === 40
          );
        },
        undefined,
        { timeout: 6000 },
      );
    await waitForAlignment();
    for (const [i, p] of pages.entries()) {
      assert.equal(await p.locator(".world-picker").count(), 0);
      await p.locator(`[data-theme="${chosen.id}"]`).waitFor();
      assert.equal(await p.locator(".arena-bar").count(), 0);
      await p.getByRole("button", { name: "Mở menu ván chơi" }).click();
      await p.locator(".arena-menu [role=timer]").waitFor();
      if (i === 0)
        await p
          .locator(".arena-menu")
          .screenshot({ path: "test-results/game-menu.png" });
      if (i === 2) await p.keyboard.press("Escape");
      if (i === 3) await p.getByRole("button", { name: "Đóng menu" }).click();
      if (i < 2) {
        await p.getByRole("button", { name: "Đóng menu" }).click();
        await p.locator(".arena-play > .club-button").click();
        if (!i) {
          await p.getByLabel("Tin nhắn", { exact: true }).fill("Chào cả nhà");
          await p.getByLabel("Gửi", { exact: true }).click();
        }
        await p.locator(".club-lines").getByText("Chào cả nhà").waitFor();
        if (i === 1) {
          await p
            .locator(".chat-game")
            .screenshot({ path: "test-results/chat-game.png" });
          await p.locator(".chat-toss button").first().click();
          await host.locator(".table-throw").waitFor({ timeout: 3000 });
          await host.locator(".arena-play > .club-button").click();
          await host
            .locator(".club-lines")
            .getByText(/Ném 🍅 tới/)
            .waitFor();
          now += 850; // Advance the server clock beyond the chat cooldown.
          await host.getByRole("button", { name: "😂", exact: true }).click();
          await host
            .locator(".club-lines")
            .getByText("😂", { exact: true })
            .waitFor();
          await host.getByLabel("Đóng trò chuyện").click();
        } else await p.getByLabel("Đóng trò chuyện").click();
      }
      assert.equal(await p.locator(".arena-menu[open]").count(), 0);
      assert.equal(await p.locator(".land-rush").count(), 0);
      await p.locator(i ? ".bp-board" : `[data-loaded=${chosen.id}]`).waitFor();
      assert.equal(
        await p.locator("[data-shape]").getAttribute("data-shape"),
        "rectangle",
      );
      if (!i) {
        await p.locator("canvas").waitFor();
        assert.equal(await p.locator(".square3").count(), 40);
      }
      await p.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations === 1)
            .map((a) => a.finished.catch(() => {})),
        ),
      );
      await p.waitForFunction(() => {
        const film = document.querySelector<HTMLVideoElement>("video.map-film");
        return film && film.currentTime > 0 && film.muted && film.loop;
      });
      assert.equal(
        await p.locator(".corner-cast .figurine").count(),
        i ? 4 : 0,
      );
      assert.equal(await p.locator(".match-rail").count(), 0);
      assert.equal(await p.locator(".arena-floor").count(), 1);
      const seats = await p
        .locator(".corner-cast .bp-player")
        .evaluateAll((nodes) =>
          nodes.map((node) => {
            const area = node.parentElement!.getBoundingClientRect(),
              avatar = node.getBoundingClientRect();
            return [
              avatar.x + avatar.width / 2 > area.x + area.width / 2
                ? "right"
                : "left",
              avatar.y + avatar.height / 2 > area.y + area.height / 2
                ? "bottom"
                : "top",
            ].join("-");
          }),
        );
      assert.equal(new Set(seats).size, 4);
      assert.equal(
        await p
          .locator('.bp-player[data-self="true"]')
          .getAttribute("data-seat"),
        "3",
      );
      if (i) {
        const chips = p.locator(".tokens .figurine");
        assert.equal(await chips.count(), 4);
        assert.ok(
          await chips.evaluateAll((elements) =>
            elements.every((el) => {
              const b = el.getBoundingClientRect();
              const foot = el.parentElement!.getBoundingClientRect();
              const square = document
                .querySelector('[data-cell="0"]')!
                .getBoundingClientRect();
              const x = foot.left + foot.width / 2,
                y = foot.top + foot.height / 2;
              return (
                b.width > 6 &&
                x >= square.left - 1 &&
                x <= square.right + 1 &&
                y >= square.top - 1 &&
                y <= square.bottom + 1
              );
            }),
          ),
        );
      }
      if (i) {
        assert.equal(
          await p
            .locator(".bp-player .figurine")
            .evaluateAll(
              (els) =>
                els.filter((el) => el.getBoundingClientRect().width > 20)
                  .length,
            ),
          4,
        );
        assert.equal(await p.locator(".bp-tile").count(), 40);
        assert.equal(await p.locator(".bp-player .pawn-face").count(), 1);
        const alpha = await p
          .locator(".bp-player .pawn-face")
          .evaluate(async (img) => {
            const image = img as HTMLImageElement;
            await image.decode();
            const c = document.createElement("canvas").getContext("2d")!;
            c.drawImage(image, 0, 0);
            return [
              [0, 0],
              [48, 48],
              [8, 72],
            ].map(([x, y]) => c.getImageData(x, y, 1, 1).data[3]);
          });
        assert.deepEqual(alpha, [0, 255, 0]);
      } else {
        await p
          .locator(`.table-stage[data-loaded=${chosen.id}] canvas`)
          .waitFor();
      }
      if (i) assert.equal(await p.locator(".tokens .pawn-face").count(), 1);
      assert.notEqual(
        await p
          .locator(".bp-player.bp-active")
          .evaluate((el) => getComputedStyle(el).outlineStyle),
        await p
          .locator(".bp-player:not(.bp-active)")
          .first()
          .evaluate((el) => getComputedStyle(el).outlineStyle),
      );
      await p.screenshot({
        path: "test-results/board" + i + ".png",
        fullPage: true,
      });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    const stage = host.locator(".table-stage");
    const bounds = await stage.boundingBox();
    assert(bounds);
    const x = bounds.x + bounds.width / 2,
      y = bounds.y + bounds.height / 2;
    await host.mouse.move(x, y);
    await host.mouse.down();
    await host.mouse.move(x + 92, y, { steps: 6 });
    await host.mouse.up();
    assert(Number(await stage.getAttribute("data-yaw")) > 0.2);
    assert.equal(
      await pages[1].locator(".bp-board").getAttribute("data-yaw"),
      "0",
    );
    await host.screenshot({ path: "test-results/board-rotated.png" });
    await host.locator(".menu-toggle").click();
    await host.getByRole("button", { name: "Cài đặt", exact: true }).click();
    const options = host.getByRole("dialog", { name: "Cài đặt ván chơi" });
    await options.getByRole("button", { name: "Góc mặc định" }).click();
    await options.screenshot({
      path: "test-results/match-settings.png",
      animations: "disabled",
    });
    await options.getByRole("button", { name: "Bàn 2D" }).click();
    await host.locator(".bp-board").waitFor();
    await options.getByRole("button", { name: "Bàn 3D" }).click();
    await options.getByRole("button", { name: "Đóng cài đặt" }).click();
    await host.locator(`[data-loaded=${chosen.id}]`).waitFor();
    // This fixture forces the final bankruptcies without shortening production games.
    const current = () =>
      Promise.any(
        pages.map(async (p) => {
          await p
            .getByRole("button", { name: "Đổ xúc xắc", exact: true })
            .waitFor();
          return p;
        }),
      );
    async function roll(p: typeof host, pair: number[]) {
      await p.mouse.move(1, 1);
      const dice = mock.method(crypto, "getRandomValues", (v: Uint32Array) =>
        v.fill(pair.shift()! - 1),
      );
      try {
        const button = p.getByRole("button", {
          name: "Đổ xúc xắc",
          exact: true,
        });
        await button.click();
        await button.waitFor({ state: "hidden" });
      } finally {
        dice.mock.restore();
      }
    }
    const firstTurn = await current();
    // Follow local and remote rolls, but let each player regain camera control independently.
    const followers = [host, pages[1]].map((page) =>
      page.waitForFunction(
        () =>
          document
            .querySelector<HTMLElement>("[data-following] .board-camera")
            ?.style.getPropertyValue("--tracking") &&
          !!document.querySelector("[data-crossing]") &&
          getComputedStyle(
            document.querySelector("[data-crossing] .tile-caption")!,
          ).visibility === "visible",
        undefined,
        { timeout: 6500 },
      ),
    );
    await roll(firstTurn, [3, 3]);
    await Promise.all(followers);
    await pages[1].getByLabel("Đặt lại bàn cờ").click();
    await pages[1].locator("[data-following]").waitFor({ state: "detached" });
    await host.locator("[data-following]").waitFor({ state: "detached" });
    assert.equal(
      await host
        .locator(".board-camera")
        .evaluate((el) => getComputedStyle(el).transform),
      "matrix(1, 0, 0, 1, 0, 0)",
    );
    await firstTurn.reload();
    await firstTurn.locator(`.bp-board, [data-loaded=${chosen.id}]`).waitFor();
    assert.equal(await firstTurn.locator(opening).count(), 0);
    await firstTurn
      .getByRole("button", { name: "Bỏ qua", exact: true })
      .click();
    // Skipping tile 6 after doubles must make the bonus roll available immediately.
    await firstTurn
      .getByRole("button", { name: "Đổ xúc xắc", exact: true })
      .waitFor({ timeout: 5000 });
    for (const p of pages) assert.equal(await p.locator(".market").count(), 0);
    await roll(firstTurn, [1, 2]);
    await firstTurn
      .getByRole("button", { name: "Mua đất", exact: true })
      .click();
    await firstTurn
      .getByRole("button", { name: "Kết thúc lượt", exact: true })
      .click();
    const buyer = await current();
    assert.notEqual(firstTurn, buyer);
    await buyer.getByRole("button", { name: "Trao đổi", exact: true }).click();
    const seller = await firstTurn
      .locator(".bp-player")
      .filter({ hasText: "(bạn)" })
      .locator("b span")
      .first()
      .innerText();
    const option = buyer
      .getByLabel("Đối tác")
      .locator("option")
      .filter({ hasText: seller });
    await buyer
      .getByLabel("Đối tác")
      .selectOption((await option.getAttribute("value")) as string);
    await buyer.getByLabel("Đất bạn nhận").selectOption("9");
    await buyer.getByLabel("Số tiền (VNĐ)").fill("90000");
    await buyer
      .locator(".bp-sheet")
      .screenshot({ path: "test-results/trade.png" });
    await buyer.getByRole("button", { name: "Gửi đề nghị" }).click();
    await firstTurn.getByRole("button", { name: "Đồng ý đổi" }).click();
    await buyer.locator(".market").waitFor({ state: "hidden" });
    await buyer.locator(".bp-tile,.square3").nth(9).click();
    await buyer.locator(".deed").waitFor();
    assert.ok(
      !(await buyer.locator(".deed-holder").innerText()).includes(seller),
    );
    await buyer.keyboard.press("Escape");
    await buyer
      .getByRole("button", { name: "Đổ xúc xắc", exact: true })
      .waitFor();
    const oldTax = tiles[4].tax;
    try {
      tiles[4].tax = 3000;
      for (let i = 0; i < 3; i++) await roll(await current(), [1, 3]);
    } finally {
      tiles[4].tax = oldTax;
    }
    for (const p of pages) await p.locator(".bp-results").waitFor();
    for (const p of pages) {
      assert.equal(await p.locator(".bp-results article").count(), 4);
      assert.equal(
        await p.locator(".bp-results article .pawn-face").count(),
        1,
      );
      assert.equal(
        await p.locator(".bp-results article[aria-current=true]").count(),
        1,
      );
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await host.locator('.podium[data-render="3d"] canvas').waitFor();
    for (const page of pages) {
      await page.locator(".award-fireworks").waitFor();
      const fourth = await page
        .locator(".bp-results article b")
        .nth(3)
        .evaluate((el) => el.firstChild?.textContent);
      assert.equal(
        await page.locator(".fourth-place b").getAttribute("title"),
        fourth,
      );
      const names = await page
        .locator(".bp-results article b")
        .evaluateAll((nodes) =>
          nodes.slice(0, 3).map((el) => el.firstChild?.textContent),
        );
      assert.deepEqual(
        await page.locator(".award-place strong").allTextContents(),
        names,
      );
    }
    await pages[3].locator(".award-flat").nth(2).waitFor();
    await pages[3].locator(".flat-sob .figurine").waitFor();
    assert.equal(await host.locator(".flat-sob").count(), 0);
    await host.screenshot({ path: "test-results/results.png", fullPage: true });
    await pages[3].screenshot({
      path: "test-results/results-mobile.png",
      fullPage: true,
    });
    // Advance the frozen test clock so replay commands use a new rate-limit window.
    now += 1000;
    await host.getByText("Về phòng chờ để chơi lại").click();
    for (const p of pages) {
      await p.getByRole("button", { name: "Sẵn sàng", exact: true }).click();
      await p.getByText("Hủy sẵn sàng").waitFor();
    }
    await host.getByText("Bắt đầu", { exact: true }).click();
    await host.locator(opening).waitFor();
    const replay = await host
      .locator("[data-shape]")
      .getAttribute("data-theme");
    assert.ok(worlds.some((w) => w.id === replay));
    assert.notEqual(replay, chosen.id);
    await host.locator(".opening-skip").click();
    await host.locator(`[data-loaded=${replay}]`).waitFor();
    await waitForAlignment();
    await Promise.all(pages.slice(1).map((p) => p.close()));
    await host.getByTitle("Mất kết nối").nth(2).waitFor();
    now += 121000;
    await host.getByText("Về phòng chờ để chơi lại").click();
    await host.getByText("Phòng chờ · 1/4").waitFor();
    await host
      .locator(".room-map")
      .filter({ hasText: "Bản đồ ngẫu nhiên" })
      .waitFor();
    await host.setViewportSize({ width: 375, height: 812 });
    await host.getByRole("button", { name: "Thêm bot" }).click();
    await host.getByRole("button", { name: "Gỡ Bot Báo" }).waitFor();
    await host.getByRole("button", { name: "Sẵn sàng", exact: true }).click();
    await host.getByText("Hủy sẵn sàng").waitFor();
    await host.screenshot({
      path: "test-results/bot-mobile.png",
      fullPage: true,
    });
    assert.ok(
      await host.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await host.getByText("Bắt đầu", { exact: true }).click();
    await host.locator(opening).waitFor();
    assert.equal(await host.locator(".opening-lineup li").count(), 2);
    assert.match(await host.locator(".opening-lineup").innerText(), /Bot Báo/i);
    await host.waitForTimeout(950);
    await host.screenshot({ path: "test-results/intro-bot.png" });
    await host.locator(".opening-skip").click();
    await host.locator(".bp-player").nth(1).waitFor();
    assert.equal(await host.locator(".bp-player").count(), 2);
    await host.locator(".bp-player").filter({ hasText: "Bot Báo" }).waitFor();
    assert.equal(
      await host
        .locator('.bp-player[data-self="true"]')
        .getAttribute("data-seat"),
      "3",
    );
    assert.equal(
      await host
        .locator('.bp-player[data-self="false"]')
        .getAttribute("data-seat"),
      "1",
    );
    await host
      .locator('.table-stage[data-loaded]:not([data-loaded=""]) canvas')
      .waitFor();
    await host.screenshot({ path: "test-results/duel.png", fullPage: true });
    await host.locator(".inspect-rival").first().click();
    await host.locator(".rival-card h2").getByText("Bot Báo").waitFor();
    await host.screenshot({ path: "test-results/rival.png" });
    await host.locator(".rival-items button").nth(2).click();
    await host.locator(".table-throw").waitFor();
    const surrender = host.getByRole("button", {
      name: "Đầu hàng",
      exact: true,
    });
    await host.locator(".menu-toggle").click();
    await surrender.click();
    await host.screenshot({
      path: "test-results/surrender.png",
      animations: "disabled",
    });
    await host.getByRole("button", { name: "Chơi tiếp", exact: true }).click();
    await host.locator(".menu-toggle").click();
    await surrender.click();
    await host.getByRole("button", { name: "Xác nhận đầu hàng" }).click();
    await host.locator(".bp-results").waitFor();
    assert.match(await host.locator(".champion h1").innerText(), /Bot Báo/);
    await host.locator('.podium[data-render="3d"] canvas').waitFor();
    assert.equal(await host.locator(".award-place").count(), 2);
    assert.equal(await host.locator(".fourth-place").count(), 0);
    assert.match(
      await host
        .locator('.bp-results article[aria-current="true"]')
        .innerText(),
      /Đầu hàng/,
    );
    await host.locator(".award-exit").click();
    await host.locator(".room-entry").waitFor();
    assert.equal(new URL(host.url()).search, "");
    assert.deepEqual(errors, []);
    console.log(
      "4 browsers, 40 tiles, roll, refresh, end turn, disconnect, win and replay OK",
    );
  } finally {
    await browser.close();
  }
} finally {
  await app.close();
}
