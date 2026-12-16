import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// The four Blender kits bake light and shadow into their vertex colours.
// Retain those variations when replacing slate, terracotta, jade or blue glass.
function isRoof(theme: string, hue: number, y: number, level: number) {
  switch (theme) {
    case "dalat":
      return hue > 0.68 && hue < 0.78;
    case "hoian":
      return y > 0.24 + (level - 1) * 0.235 && hue < 0.085;
    case "dragon":
      return hue > 0.43 && hue < 0.51;
    case "space":
      return hue > 0.5 && hue < 0.67;
    default:
      return false;
  }
}

export function houseGeometry(
  source: T.BufferGeometry,
  theme: string,
  level: number,
  owner: string,
) {
  const geometry = source.clone();
  const position = geometry.getAttribute("position");
  const tint = geometry.getAttribute("color");
  const paint = new T.Color(owner),
    sample = new T.Color();
  const hsl = { h: 0, s: 0, l: 0 };
  const floors = Math.min(3, level);
  for (let i = 0; i < tint.count; i++) {
    sample.fromBufferAttribute(tint, i).getHSL(hsl, T.SRGBColorSpace);
    if (!isRoof(theme, hsl.h, position.getY(i), floors)) continue;
    sample.copy(paint).multiplyScalar(0.38 + hsl.l * 1.4);
    // Normalized integer GLB attributes wrap if a highlight exceeds 1.
    tint.setXYZ(
      i,
      Math.min(1, sample.r),
      Math.min(1, sample.g),
      Math.min(1, sample.b),
    );
  }
  // The loggia and fence share one draw call per building.
  const trim: T.BoxGeometry[] = [];
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
  ) {
    const part = new T.BoxGeometry(w, h, d);
    part.deleteAttribute("uv");
    part.translate(x, y, z);
    const c = new T.Color(color);
    const attr = new T.Float32BufferAttribute(
      new Float32Array(part.attributes.position.count * 3),
      3,
    );
    for (let i = 0; i < attr.count; i++) attr.setXYZ(i, c.r, c.g, c.b);
    part.setAttribute("color", attr);
    trim.push(part);
  }
  const base = (level - floors) * 0.23;
  if (base) {
    // Keep the silhouette inside the original flight and caption clearance.
    geometry.translate(0, base, 0);
    box(0, base / 2, 0, 0.81, base, 0.75, owner);
    for (let row = 0; row < level - floors; row++) {
      const y = 0.23 * row;
      box(0, y + 0.205, 0, 0.87, 0.045, 0.79, "#ffcc5e");
      for (let col = -2; col <= 2; col++)
        box(
          col * 0.148,
          y + 0.098,
          0.38,
          0.104,
          0.14,
          0.02,
          !col && !row ? "#352040" : "#ffefa2",
        );
    }
    if (level === 5) {
      box(0, 0.19, 0.426, 0.38, 0.05, 0.12, "#ffcf46");
      for (const side of [-1, 1])
        box(0.156 * side, 0.09, 0.465, 0.031, 0.18, 0.031, "#fff2bc");
    }
  }
  for (const side of [-1, 1]) {
    box(side * 0.321, 0.09, 0.46, 0.255, 0.035, 0.034, owner);
    for (const x of [0.204, 0.32, 0.436])
      box(side * x, 0.066, 0.46, 0.038, 0.132, 0.038, owner);
  }
  const details = mergeGeometries(trim);
  details.scale(1, 1.18 / (1.18 + base), 1);
  geometry.scale(1, 1.18 / (1.18 + base), 1);
  return { geometry, details };
}
