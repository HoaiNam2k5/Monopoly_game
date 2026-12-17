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
