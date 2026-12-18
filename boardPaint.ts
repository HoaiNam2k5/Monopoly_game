import { tiles } from "./data";
import { tracks, laneRadius } from "./layout";
import type { BoardShape } from "./shared";

export const groups = [
  "#ae7049",
  "#42bae9",
  "#e474ad",
  "#ff9639",
  "#ef5059",
  "#ffcc29",
  "#16b989",
  "#586af5",
];
export const boardSpan = 16;
const inks: Record<string, string[]> = {
  dalat: ["#344666", "#609e84", "#99d69b", "#ffe5ac", "#f3a7c8"],
  hoian: ["#17415b", "#106290", "#3eb6c4", "#ffcb79", "#ff8660"],
  space: ["#322767", "#251b5a", "#584ba7", "#bfcaff", "#a18aff"],
  dragon: ["#124f59", "#167473", "#48bc9c", "#ffe293", "#60dec6"],
};
const fills: Record<string, string> = {
  chance: "#fff2cc",
  luck: "#efe7ff",
  tax: "#ffe5db",
  start: "#c8f5e7",
  park: "#d8f3ff",
  visit: "#ffdfac",
  jail: "#ffc8c0",
  rail: "#e7f2ff",
  utility: "#dff8f6",
};

// Paint in board coordinates so the two renderers share the same forty seams.
// The texture is static. Moving pieces, ownership and text live above it.
export function paintBoard(theme: string, shape: BoardShape, size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const c = canvas.getContext("2d")!;
  c.translate(size / 2, size / 2);
  c.scale(size / boardSpan, size / boardSpan);
  c.lineJoin = "round";
  c.lineCap = "round";
  const { anchors } = tracks[shape];
  const [edge, deep, light, gold, accent] = inks[theme];
  function ring(
    radius: number,
    fill: string | CanvasGradient,
    line?: string,
    width = 0.035,
  ) {
    c.beginPath();
    for (const a of anchors) c.lineTo(a.x * radius, a.z * radius);
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (line) {
      c.strokeStyle = line;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function dot(x: number, y: number, r: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fill();
  }
  ring(1.106, edge);
  ring(1.095, "#fcfeff", gold);
  const center = c.createRadialGradient(0, 0, 0, 0, 0, 4.7);
  center.addColorStop(0, light);
  center.addColorStop(1, deep);
  ring(0.722, center, edge, 0.078);
  c.save();
  c.clip();
  // Contour lines on a meadow, river ripples, orbits and a gilded compass.
  c.lineWidth = 0.022;
  c.strokeStyle = "#ffffff38";
  if (theme === "hoian") {
    for (let j = -14; j <= 14; j++) {
      c.beginPath();
      for (let i = -7; i < 7; i++) {
        c.moveTo(i, j * 0.34);
        c.quadraticCurveTo(i + 0.5, j * 0.34 + 0.23, i + 1, j * 0.34);
      }
      c.stroke();
    }
  } else if (theme === "dalat") {
    for (let j = 0; j < 12; j++) {
      c.beginPath();
      for (let i = 0; i <= 144; i++) {
        const a = (i * Math.PI) / 72,
          r =
            1 +
            j * 0.32 +
            Math.sin(a * 5 + j * 0.35) * 0.18 +
            Math.cos(a * 3) * 0.21;
        c.lineTo(r * Math.cos(a), r * Math.sin(a));
      }
      c.stroke();
    }
  } else {
    for (let i = 1; i < 9; i++) {
      c.beginPath();
      c.ellipse(
        0,
        0,
        i * 0.65,
        i * (theme === "space" ? 0.32 : 0.65),
        -0.45,
        0,
        2 * Math.PI,
      );
      c.stroke();
    }
    if (theme === "dragon") {
      c.strokeStyle = "#ffe49699";
      for (let i = 0; i < 16; i++) {
        c.rotate(Math.PI / 8);
        c.beginPath();
        c.moveTo(-0.24, 2.25);
        c.lineTo(0, 3.55);
        c.lineTo(0.24, 2.25);
        c.stroke();
      }
    }
  }
  for (let i = 0; i < 148; i++) {
    const x = 4.6 * Math.sin(i * 572.48),
      y = 4.65 * Math.cos(i * 19.73);
    dot(x, y, i % 4 === 0 ? 0.041 : 0.018, i % 3 ? "#ffffffa0" : gold);
    if (i % 7 === 0) {
      c.fillStyle = gold;
      c.fillRect(x - 0.11, y - 0.012, 0.22, 0.024);
      c.fillRect(x - 0.012, y - 0.11, 0.024, 0.22);
    }
  }
  c.restore();
  if (shape === "rectangle") {
    // Inlaid asphalt loop and gold curb on the inside of the property deeds.
    function road(x: number, z: number, r: number) {
      c.beginPath();
      c.roundRect(-x, -z, 2 * x, 2 * z, r);
    }
    ring(1.105, "#132237", gold, 0.024);
    // Visible under the transparent button when a pawn occupies the lot.
    c.fillStyle = "#fff2cb";
    for (const { x, z } of anchors) c.fillRect(x - 0.59, z - 0.49, 1.18, 0.98);
    road(5.45, 4.55, 0.18);
    c.fillStyle = "#37475b";
    c.fill();
    road(5.25, 4.34, 0.57);
    c.strokeStyle = "#e4c892";
    c.lineWidth = 0.043;
    c.stroke();
    c.fillStyle = "#202a38";
    c.fill();
    road(4.62, 3.73, 0.49);
    c.fillStyle = center;
    c.fill();
    c.strokeStyle = "#b4c0b0";
    c.lineWidth = 0.09;
    c.stroke();
    c.save();
    c.setLineDash([0.17, 0.19]);
    c.lineWidth = 0.035;
    c.strokeStyle = "#ffe094";
    road(4.94, 4.04, 0.54);
    c.stroke();
    c.restore();
    // Waterfront paths, plazas and pedestrian crossings around the map.
    for (const side of [-1, 1]) {
      for (let i = -5; i <= 5; i++) {
        c.fillStyle = "#fff1cb";
        c.fillRect(i * 0.069, side * 4.04 - 0.244, 0.038, 0.488);
        c.fillRect(side * 4.94 - 0.244, i * 0.069, 0.488, 0.038);
      }
      for (let i = 0; i < 11; i++) {
        const x = (i - 5) * 1.12;
        dot(x, side * 5.554, 0.027, gold);
        dot(side * 6.647, (i - 5) * 0.917, 0.028, gold);
      }
      for (let i = 0; i < 7; i++) {
        const x = (i - 3) * 1.28;
        const z = side * 3.14;
        c.fillStyle = "#fdf0bc66";
        c.beginPath();
        c.roundRect(x - 0.58, z - 0.43, 1.16, 0.86, 0.105);
        c.fill();
        c.fillStyle = deep;
        c.beginPath();
        c.roundRect(x - 0.52, z - 0.37, 1.04, 0.74, 0.09);
        c.fill();
        for (const k of [-1, 1]) {
          dot(x + k * 0.33, z, 0.21, light);
          dot(x + k * 0.33, z, 0.13, i % 2 === 0 ? accent : deep);
          dot(x + k * 0.33 - 0.04, z - 0.04, 0.063, gold);
        }
        c.fillStyle = "#ffeed286";
        c.fillRect(x - 0.07, z - 0.37, 0.14, 0.74);
      }
    }
    for (const side of [-1, 1]) {
      const x = side * 3.98;
      c.fillStyle = "#162b41";
      c.fillRect(x - 0.51, -2.6, 1.02, 5.2);
      for (let i = 0; i < 6; i++) {
        const z = (i - 2.5) * 0.84;
        c.fillStyle = gold;
        c.fillRect(x - 0.42, z - 0.33, 0.84, 0.66);
        c.fillStyle = i % 2 ? deep : edge;
        c.fillRect(x - 0.38, z - 0.29, 0.76, 0.58);
        // Top-down roofs and chimneys below the 3D facades.
        c.fillStyle = i % 2 ? accent : light;
        c.beginPath();
        c.moveTo(x - 0.38, z - 0.29);
        c.lineTo(x + 0.38, z - 0.29);
        c.lineTo(x + 0.19, z);
        c.lineTo(x - 0.19, z);
        c.closePath();
        c.fill();
        c.fillStyle = "#fff1cc";
        c.fillRect(x - 0.21, z - 0.025, 0.42, 0.05);
        c.fillStyle = edge;
        c.fillRect(x + 0.11, z - 0.21, 0.1, 0.11);
        dot(x - 0.31, z + 0.23, 0.14, "#208366");
        dot(x - 0.35, z + 0.2, 0.075, light);
      }
    }
    return canvas;
  }
  // A boundary is shared by both neighbours, even at a polygon corner.
  anchors.forEach((a, i) => {
    const tile = tiles[i];
    const line = (delta: number, r: number, t = 0.5) => {
      const b = anchors[(i + delta + 40) % 40];
      c.lineTo((a.x + (b.x - a.x) * t) * r, (a.z + (b.z - a.z) * t) * r);
    };
    const panel = (
      lo: number,
      hi: number,
      color: string,
      stroke?: string,
      t = 0.5,
    ) => {
      c.beginPath();
      line(-1, lo, t);
      line(0, lo);
      line(1, lo, t);
      line(1, hi, t);
      line(0, hi);
      line(-1, hi, t);
      c.closePath();
      c.fillStyle = color;
      c.fill();
      if (stroke) {
        c.strokeStyle = stroke;
        c.lineWidth = 0.027;
        c.stroke();
      }
    };
    panel(0.745, 1.084, fills[tile.kind] ?? "#fcfdff", "#99b9d1");
    panel(0.746, 0.857, edge + "10");
    if (tile.group !== undefined)
      panel(1.047, 1.078, groups[tile.group], undefined, 0.39);
    else if (i % 10 === 0) panel(1.05, 1.082, accent);
    const b = anchors[(i + 1) % 40];
    const x = (a.x + b.x) * 0.365,
      z = (a.z + b.z) * 0.365;
    c.save();
    c.translate(x, z);
    c.rotate(Math.atan2(b.z - a.z, b.x - a.x));
    c.strokeStyle = gold;
    c.lineWidth = 0.026;
    c.beginPath();
    c.moveTo(-0.035, -0.046);
    c.lineTo(0.028, 0);
    c.lineTo(-0.035, 0.046);
    c.stroke();
    c.restore();
    dot(a.x * laneRadius, a.z * laneRadius, 0.17, "#ffffff94");
  });
  return canvas;
}
