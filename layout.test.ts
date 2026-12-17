import type { BoardShape } from "./shared";
import assert from "node:assert/strict";
import test from "node:test";
import { tracks, anchors, anchor, slot } from "./layout";
import { tiles } from "./data";
test("40 ô trên viền, thứ tự và đường đi khép kín", () => {
  for (const { anchors, corners } of Object.values(tracks)) {
    const anchor = (i: number) => anchors[i];
    assert.equal(new Set(anchors.map((a) => a.x + "," + a.z)).size, 40);
    const turns: number[] = [];
    anchors.forEach(({ x, z }, i) => {
      const before = anchor((i + 39) % 40),
        next = anchor((i + 1) % 40);
      assert.ok(Math.abs(Math.hypot(next.x - x, next.z - z) - 1) < 0.05);
      if (
        Math.abs(
          (x - before.x) * (next.z - z) - (z - before.z) * (next.x - x),
        ) > 0.001
      )
        turns.push(i);
      assert.ok(
        Math.hypot(x + anchor((i + 20) % 40).x, z + anchor((i + 20) % 40).z) <
          1e-6,
      );
    });
    assert.deepEqual(
      turns,
      corners.map((_, i) => (i * 40) / corners.length),
    );
  }
  assert.equal(
    tiles
      .map(
        (t) =>
          ({
            land: "L",
            chance: "C",
            luck: "K",
            utility: "U",
            rail: "R",
            tax: "T",
            start: "S",
            visit: "V",
            jail: "J",
            park: "P",
          })[t.kind],
      )
      .join(""),
    "SLKLTRLCLLVLULLRLKLLPLCLLRLLULJLLKLRCLTL",
  );
  assert.throws(() => anchor(40));
});
test("Các ghế và nhà dùng vị trí riêng ngay trong ô", () => {
  for (const i of tiles.keys())
    for (const building of [true, false])
      for (let n = 1; n <= 4; n++) {
        const seats = Array.from({ length: n }, (_, k) =>
          slot(i, k, n, building),
        );
        if (building) seats.push(slot(i, 0, n + 1, false));
        assert.equal(new Set(seats.map((s) => s.x)).size, seats.length);
        for (const s of seats)
          assert.ok(
            Math.abs(s.x - anchor(i).x) < 0.5 &&
              Math.abs(s.z - anchor(i).z) < 0.5,
          );
      }
});

import {
  boardScale,
  worldPoint,
  dieRotation,
  cameraDistance,
  cameraTilt,
  frameWidth,
  frameHeight,
  project,
} from "./layout";
import { Vector3, Euler, PerspectiveCamera } from "three";
import { themedTiles } from "./themeNames";
test("Mặt trên khớp giá trị của máy chủ cho cả sáu mặt", () => {
  const normals = [
    [0, 1, 0],
    [0, 0, 1],
    [1, 0, 0],
    [-1, 0, 0],
    [0, 0, -1],
    [0, -1, 0],
  ];
  normals.forEach(([x, y, z], i) => {
    const [rx, rz] = dieRotation(i + 1);
    assert.ok(new Vector3(x, y, z).applyEuler(new Euler(rx, 0, rz)).y > 0.999);
  });
});
test("Đổi cảnh giữ nguyên cơ chế, giá và nhóm của 40 ô", () => {
  for (const name of ["dalat", "space", "hoian", "dragon"]) {
    const theme = themedTiles(name);
    assert.equal(
      new Set(theme.filter((t) => t.kind === "land").map((t) => t.name)).size,
      22,
    );
    assert.deepEqual(
      theme.map((t, i) => ({ ...t, name: tiles[i].name })),
      tiles,
    );
  }
});
test("Nhãn 40 ô trùng tâm ô 3D khi thay đổi góc máy", () => {
  const d = cameraDistance;
  for (const tilt of [34, cameraTilt, 52]) {
    const camera = new PerspectiveCamera(
      (360 / Math.PI) * Math.atan(frameHeight(tilt) / (2 * d)),
      frameWidth / frameHeight(tilt),
      0.1,
      80,
    );
    const a = (tilt * Math.PI) / 180;
    camera.position.set(0, d * Math.cos(a), d * Math.sin(a));
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    for (const { x, z } of anchors) {
      const v = new Vector3(x, 0, z).project(camera);
      const p = project(x, z, tilt);
      assert.ok(Math.abs(parseFloat(p.left) - (1 + v.x) * 50) < 1e-6);
      assert.ok(Math.abs(parseFloat(p.top) - (1 - v.y) * 50) < 1e-6);
    }
  }
});

test("Xoay đủ vòng vẫn thấy 40 tâm ô và các quân cùng ô đứng cạnh nhau", () => {
  for (const shape of Object.keys(tracks) as BoardShape[]) {
    const { anchors } = tracks[shape];
    for (const tilt of [34, 47, 52]) {
      for (let deg = 0; deg < 360; deg += 3) {
        const yaw = (deg * Math.PI) / 180,
          fit = boardScale(tilt, yaw, shape);
        anchors.forEach((a, i) => {
          const solo = slot(i, 0, 1, false, yaw, shape);
          assert(Math.hypot(solo.x - a.x, solo.z - a.z) < 0.45);
          const q = worldPoint(a, yaw, fit);
          const screen = project(q.x, q.z, tilt);
          assert(Math.abs(parseFloat(screen.left) - 50) < 46);
          assert(Math.abs(parseFloat(screen.top) - 50) < 42);
          const p = worldPoint(slot(i, 0, 2, false, yaw, shape), yaw, fit);
          const r = worldPoint(slot(i, 1, 2, false, yaw, shape), yaw, fit);
          assert(r.x - p.x > 0.3 && Math.abs(r.z - p.z) < 1e-6);
        });
      }
    }
  }
});
