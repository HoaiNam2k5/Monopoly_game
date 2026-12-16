import { assetBase } from "./assetBase";
import {
  FaceLandmarker,
  FilesetResolver,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
import simdJs from "./node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url";
import simdBinary from "./node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url";
import plainJs from "./node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.js?url";
import plainBinary from "./node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_nosimd_internal.wasm?url";

async function createDetector() {
  const simd = await FilesetResolver.isSimdSupported();
  return FaceLandmarker.createFromOptions(
    {
      wasmLoaderPath: simd ? simdJs : plainJs,
      wasmBinaryPath: simd ? simdBinary : plainBinary,
    },
    {
      baseOptions: {
        modelAssetPath: assetBase + "/models/face_landmarker.task",
        delegate: "CPU",
      },
      runningMode: "IMAGE",
      numFaces: 6,
      minFaceDetectionConfidence: 0.45,
    },
  );
}
let detector: Promise<FaceLandmarker> | undefined;

// Start at the right temple, follow the jaw and return above the eyebrows.
// The shorter forehead keeps the character's own fringe, ears and headgear.
const contour = [
  127, 234, 93, 132, 58, 172, 136, 150, 149, 176, 148, 152, 377, 400, 378, 379,
  365, 397, 288, 361, 323, 454, 356, 300, 293, 334, 296, 336, 9, 107, 66, 105,
  63, 70,
];

function isolate(source: HTMLCanvasElement, marks: NormalizedLandmark[]) {
  const points = marks.map((p) => ({
    x: p.x * source.width,
    y: p.y * source.height,
  }));
  const left = points[33],
    right = points[263];
  const angle = Math.atan2(right.y - left.y, right.x - left.x);
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const edge = contour.map((index, i) => {
    const { x, y } = points[index];
    const lift = i > 22 ? 0.068 : 0;
    const u = x + lift * (points[10].x - points[152].x);
    const v = y + lift * (points[10].y - points[152].y);
    return { x: u * cos + v * sin, y: v * cos - u * sin };
  });
  const xs = edge.map((p) => p.x),
    ys = edge.map((p) => p.y);
  const x = Math.min(...xs),
    y = Math.min(...ys);
  const w = Math.max(...xs) - x,
    h = Math.max(...ys) - y;
  const result = document.createElement("canvas");
  const size = 288;
  result.width = result.height = size;
  const c = result.getContext("2d")!;
  c.scale(size / w, size / h);
  c.translate(-x, -y);
  c.rotate(-angle);
  c.imageSmoothingQuality = "high";
  c.drawImage(source, 0, 0);
  c.resetTransform();
  const mask = document.createElement("canvas");
  mask.width = mask.height = size;
  const m = mask.getContext("2d")!;
  const path = new Path2D();
  edge.forEach((p, i) => {
    const next = edge[(i + 1) % edge.length],
      prev = edge[(i + edge.length - 1) % edge.length];
    if (!i)
      path.moveTo(((prev.x + p.x) / 2 - x) / w, ((prev.y + p.y) / 2 - y) / h);
    path.quadraticCurveTo(
      (p.x - x) / w,
      (p.y - y) / h,
      ((next.x + p.x) / 2 - x) / w,
      ((next.y + p.y) / 2 - y) / h,
    );
  });
  // Feather inward so no background pixels bleed into the silhouette.
  m.globalCompositeOperation = "lighter";
  m.fillStyle = "rgba(255,255,255,0.1)";
  for (let i = 0; i < 10; i++) {
    const inset = 0.008 + i * 0.0035,
      scale = size * (1 - inset * 2);
    m.setTransform(scale, 0, 0, scale, inset * size, inset * size);
    m.fill(path);
  }
  c.globalCompositeOperation = "destination-in";
  c.drawImage(mask, 0, 0);
  return { image: result, area: w * h };
}
export async function extractFaces(source: HTMLCanvasElement) {
  detector ??= createDetector().catch((e) => {
    detector = undefined;
    throw e;
  });
  const model = await detector;
  const { faceLandmarks } = model.detect(source);
  return faceLandmarks
    .map((m) => isolate(source, m))
    .sort((a, b) => b.area - a.area)
    .map((f) => f.image);
}
