import {
  boardScale,
  frameWidth,
  frameHeight,
  project,
  tracks,
  worldPoint,
  rotate,
  laneRadius,
} from "./layout";
import type { BoardShape, Player } from "./shared";

export function flatScale(shape: BoardShape = "diamond", yaw = 0) {
  if (shape !== "rectangle") return 6.35;
  const extent = Math.max(
    ...tracks.rectangle.corners.map(([x, z]) => {
      const p = rotate({ x, z }, yaw);
      return Math.max(Math.abs(p.x), Math.abs(p.z));
    }),
  );
  return Math.min(6.35, 44.8 / extent);
}

// In units of 1% of the stage width (including vertical distances).
// Keep text level while the board rotates. Each caption and its landmark
// share a button, but the artwork follows the inside of the bend.
export function plotLayout(
  shape: BoardShape = "diamond",
  yaw = 0,
  tilt?: number,
  players: Player[] = [],
) {
  const height =
    tilt === undefined ? 100 : (frameHeight(tilt) * 100) / frameWidth;
  const scale =
    tilt === undefined ? flatScale(shape, yaw) : boardScale(tilt, yaw, shape);
  function at(i: number, r: number) {
    const anchor = tracks[shape].anchors[i];
    const a = { x: anchor.x * r, z: anchor.z * r };
    if (tilt === undefined) {
      const p = rotate(a, yaw);
      return { x: 50 + p.x * scale, y: 50 + p.z * scale };
    }
    const b = worldPoint(a, yaw, scale);
    const p = project(b.x, b.z, tilt);
    return { x: parseFloat(p.left), y: (parseFloat(p.top) * height) / 100 };
  }
  const cells = tracks[shape].anchors.map((_, i) => {
    const p = at(i, 0.965);
    const art = at(i, laneRadius - 0.019);
    return { ...p, art, w: 5.92, h: 3.95 };
  });
  cells.forEach((a, i) => {
    for (const b of cells.slice(i + 1)) {
      const dx = Math.abs(a.x - b.x),
        dy = Math.abs(a.y - b.y);
      if (dx >= 6.1 || dy >= 4.35) continue;
      if (dx > dy * 1.31) {
        a.w = Math.min(a.w, dx * 0.963);
        b.w = Math.min(b.w, dx * 0.963);
      } else {
        a.h = Math.min(a.h, dy * 0.963);
        b.h = Math.min(b.h, dy * 0.963);
      }
    }
  });
  // A pawn takes the centre of its deed. Relocate just that label into
  // the illustration lane, clearing adjacent artwork and labels as we rotate.
  const occupied = new Set(players.filter((p) => !p.rank).map((p) => p.pos));
  const boxes = cells.flatMap((cell, i) =>
    occupied.has(i) ? [] : [cell, { ...cell.art, w: 3.12, h: 3.12 }],
  );
  return cells.map(({ x, y, art, w, h }, i) => {
    let tab = art;
    const shrink = 0.79;
    if (occupied.has(i)) {
      for (let r = 0.77; r >= 0.46; r -= 0.015) {
        tab = at(i, r);
        if (
          boxes.every(
            (b) =>
              Math.abs(tab.x - b.x) > (b.w + w * shrink) / 2 + 0.09 ||
              Math.abs(tab.y - b.y) > (b.h + h * shrink) / 2 + 0.09,
          )
        )
          break;
      }
      boxes.push({ ...tab, w: w * shrink, h: h * shrink });
    }
    const free = Math.min(
      ...cells.map(
        (b) =>
          2 *
          Math.max(
            Math.abs(art.x - b.x) - b.w / 2,
            Math.abs(art.y - b.y) - b.h / 2,
          ),
      ),
    );
    const gap = Math.min(
      ...[-1, 1].map((d) => {
        const q = cells[(i + d + 40) % 40].art;
        return Math.max(Math.abs(art.x - q.x), Math.abs(art.y - q.y));
      }),
    );
    const size = Math.max(1.14, Math.min(3.12, free - 0.08, gap * 0.96));
    return {
      left: x + "%",
      top: (y * 100) / height + "%",
      width: w + "cqw",
      height: h + "cqw",
      "--unit": Math.min(w / 3.31, h / 3.25, 1.44) + "cqw",
      "--tab-scale": String(shrink),
      "--tab-x": tab.x - x + "cqw",
      "--tab-y": tab.y - y + "cqw",
      "--art-x": art.x - x + "cqw",
      "--art-y": art.y - y + "cqw",
      "--icon": size + "cqw",
    };
  });
}
