import { festival } from "./quay";
import { cel } from "../pawnStyle";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { bindPawn } from "../pawnPose";
const { sin, cos, PI } = Math,
  tau = 2 * PI;
const stage = new T.Scene(),
  cam = new T.PerspectiveCamera(34, 16 / 9, 0.1, 100);
const render = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
});
render.setSize(2560, 1440);
render.shadowMap.enabled = true;
render.shadowMap.type = T.PCFShadowMap;
const sky = document.createElement("canvas");
sky.width = 1536;
sky.height = 864;
const ctx = sky.getContext("2d"),
  grad = ctx.createLinearGradient(0, 0, 0, 820);
for (const [y, c] of [
  [0, "#171445"],
  [0.28, "#7a51b3"],
  [0.52, "#ff8278"],
  [1, "#ff9d81"],
])
  grad.addColorStop(y, c);
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 1536, 864);
let seed = 91;
function rnd() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
for (let i = 0; i < 90; i++) {
  const x = rnd() * 1536,
    y = rnd() * 370,
    s = 1 + rnd() * 5;
  ctx.fillStyle = "#ffffffa8";
  ctx.beginPath();
  for (let j = 0; j < 8; j++) {
    const a = (j * PI) / 4,
      r = j % 2 ? s * 0.25 : s;
    ctx.lineTo(x + cos(a) * r, y + sin(a) * r * 1.5);
  }
  ctx.fill();
}
stage.background = new T.CanvasTexture(sky);
stage.background.colorSpace = T.SRGBColorSpace;
stage.fog = new T.FogExp2("#895395", 0.024);
stage.add(new T.HemisphereLight("#fff8ef", "#ffc4cc", 1.66));
function light(x, y, z, color, power) {
  const l = new T.DirectionalLight(color, power);
  l.position.set(x, y, z);
  stage.add(l);
  if (x < 0) {
    l.castShadow = true;
    Object.assign(l.shadow.camera, {
      left: -8,
      right: 8,
      top: 8,
      bottom: -8,
      near: 0.1,
      far: 31,
    });
    l.shadow.mapSize.set(1536, 1536);
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.018;
    l.shadow.intensity = 0.55;
  }
}
light(-5, 9, 6, "#fff2d8", 2.1);
light(4, 3, -5, "#ffecd7", 2.5);
function add(p, obj, x = 0, y = 0, z = 0) {
  p.add(obj);
  obj.position.set(x, y, z);
  return obj;
}
const group = (p, ...pos) => add(p, new T.Group(), ...pos);
const materials = new Map();
function mesh(p, geo, c, ...pos) {
  if (!materials.has(c))
    materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.74 }));
  return add(p, new T.Mesh(geo, materials.get(c)), ...pos);
}
const orb = new T.SphereGeometry(1, 20, 12);
function ball(p, c, x, y, z, w, h = w, d = w) {
  const b = mesh(p, orb, c, x, y, z);
  b.scale.set(w, h, d);
  return b;
}
function block(p, c, x, y, z, w, h, d, r = 0.07) {
  return mesh(p, new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z);
}
const cylinder = (p, c, x, y, z, r, h) =>
  mesh(p, new T.CylinderGeometry(r, r, h, 24), c, x, y, z);
const loader = new GLTFLoader();
const ids = [
  "hero0",
  "hero2",
  "hero1",
  "hero3",
  "dalat-house1",
  "dalat-house2",
  "dalat-house3",
  "hoian-house3",
  "die",
];
const models = await Promise.all(
  ids.map((id) =>
    loader.loadAsync(
      (id.startsWith("hero") ? "/film/assets/" : "/models/") + id + ".glb",
    ),
  ),
);
const prop = (id, x, y, z, k) => {
  const m = add(stage, models[id].scene.clone(), x, y, z);
  m.scale.setScalar(k);
  return m;
};
const palette = ["#ff3460", "#ffad09", "#168fff", "#a541f7"];
block(stage, "#542253", 0, -0.68, 0, 9.8, 0.85, 7, 0.25);
block(stage, "#ffa621", 0, -0.32, 0, 9.95, 0.29, 7.1, 0.14);
block(stage, "#93422e", 0, -0.19, 0, 9.74, 0.18, 6.92);
const plots = [];
for (let z = -1; z <= 1; z++)
  for (let x = -2; x <= 2; x++) {
    const plot = block(
      stage,
      (x + z) % 2 ? "#c4b3ec" : "#ffebdc",
      x * 1.94,
      -0.055,
      z * 2.28,
      1.89,
      0.22,
      2.23,
      0.105,
    );
    plot.material = plot.material.clone();
    plots.push(plot);
  }
const central = plots[7];
for (const plot of plots) {
  if (plot === central) continue;
  const badge = mesh(
    plot,
    new T.TorusGeometry(0.41, 0.028, 8, 32),
    "#a66483",
    0,
    0.119,
    0,
  );
  badge.rotation.x = PI / 2;
  block(plot, "#f6906c", 0, 0.118, 0, 0.42, 0.018, 0.42, 0.02).rotation.y =
    PI / 4;
}
const clubhouse = prop(5, 0.75, 0.05, -0.74, 1);

for (let i = 0; i < 4; i++) {
  const x = i % 2 ? 1 : -1,
    z = i > 1 ? -1 : 1;
  block(stage, palette[i], x * 3.88, 0.074, z * 2.28, 1.83, 0.055, 2.12);
}
const shadowMaterial = new T.MeshBasicMaterial({
  color: "#572537",
  transparent: true,
  opacity: 0.23,
  depthWrite: false,
});
function shadow() {
  const m = add(
    stage,
    new T.Mesh(new T.CircleGeometry(0.65, 32), shadowMaterial),
  );
  m.rotation.x = -PI / 2;
  return m;
}
const players = models.slice(0, 4).map(({ scene }, i) => {
  cel(scene);
  const rig = bindPawn(scene);
  const g = group(stage);
  g.add(rig.actor);
  g.scale.setScalar(1.55);
  const pad = cylinder(g, palette[i], 0, 0.045, 0, 0.44, 0.08);
  mesh(
    pad,
    new T.TorusGeometry(0.391, 0.023, 8, 32),
    "#fff5a4",
    0,
    0.044,
    0,
  ).rotation.x = PI / 2;
  return { ...rig, g, shade: shadow() };
});
const flag = group(stage);
cylinder(flag, "#924233", 0, 1.12, 0, 0.052, 2.24);
ball(flag, "#ffbf19", 0, 2.26, 0, 0.115);
const banner = block(flag, "white", 0.56, 1.84, 0, 1.14, 0.68, 0.095);
banner.material = banner.material.clone();
block(flag, "#fff4c3", 0.55, 1.76, 0.062, 0.34, 0.25, 0.04, 0.01);
block(flag, "#fff4c3", 0.55, 1.91, 0.06, 0.26, 0.26, 0.045, 0.01).rotation.z =
  PI / 4;
block(flag, "#aa482d", 0.55, 1.71, 0.09, 0.09, 0.15, 0.02, 0.01);
const die = prop(8, 0, 0, 0, 1);
const dieShadow = shadow();
const coins = Array.from({ length: 26 }, (_, i) => {
  const g = group(stage);
  cylinder(g, "#ffad00", 0, 0, 0, 0.15, 0.054);
  mesh(
    g,
    new T.TorusGeometry(0.124, 0.017, 6, 20),
    "#fff174",
    0,
    0.032,
    0,
  ).rotation.x = PI / 2;
  block(g, "#fff197", 0, 0.04, 0, 0.102, 0.04, 0.102, 0.014).rotation.y = 0.785;
  return g;
});
const dust = Array.from({ length: 25 }, () =>
  ball(stage, "#fff9e5", 0, 0, 0, 1),
);
const rays = Array.from({ length: 18 }, (_, i) =>
  block(stage, i % 2 ? "#ffe50d" : "#ff5824", 0, 0, 0, 0.12, 0.85, 0.13),
);
stage.traverse((m) => {
  if (m.isMesh && !m.material.transparent) {
    m.receiveShadow = true;
    m.castShadow = m.parent !== stage || m.position.y < 2;
  }
});
const drift = festival(
  stage,
  (await loader.loadAsync("/film/assets/Canal.glb")).scene,
);
const ease = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
const mix = (a, b, f) => a + (b - a) * f;
const corners = [
  [-2.91, 1.55],
  [2.91, 1.55],
  [-2.45, -1.62],
  [2.5, -1.62],
];
function frame(t) {
  const n = Math.floor(t / 4) % 4;
  const time = t % 4;
  const beat = time + [0, 0.22, -0.24, 0.17][n] * sin((time * PI) / 2) ** 2;
  const hit = ease((beat - 1.02) / 0.3) * (1 - ease((beat - 1.82) / 0.48));
  const close = ease(beat / 1.18) * (1 - ease((beat - 1.94) / 0.8));
  const impact = sin(beat * 47) * hit;
  drift(t);
  const q = ease((beat - 1.92) / 0.65),
    reset = ease((beat - 3.33) / 0.67);
  const fly = 4 * q * (1 - q);
  const color = new T.Color(palette[n]);
  central.material.color.set("#ffebdc").lerp(color, q * (1 - reset));
  players.forEach(({ g, pose, shade }, i) => {
    const [sx, sz] = corners[i],
      winner = n === i,
      sign = Math.sign(sx);
    const delay = ((i + n) % 4) * 0.055;
    const rush = ease((beat - delay) / 1.17);
    const angle =
      [0.75, 0.25, 1.25, 1.75][i] * PI +
      ease((beat - 1.07) / 0.97) * tau * (n % 2 ? -1 : 1);
    const r = 0.93 + 0.16 * sin(i * 3 + beat * 12);
    let x = mix(sx, r * cos(angle), rush),
      z = mix(sz, r * sin(angle), rush);
    const arc = sin(PI * rush);
    x += arc * [0, 0.6, -0.45, 0.33][n] * Math.sign(sz);
    z -= arc * [0.16, 0.7, -0.44, 0.86][n] * sign;
    x = mix(x, winner ? -0.43 : sx, q);
    z = mix(z, winner ? 0.43 : sz, q);
    if (winner) {
      x = mix(x, sx, reset);
      z = mix(z, sz, reset);
    }
    const jump =
      0.82 * sin(PI * Math.max(0, Math.min(1, (beat - 0.57 - delay) / 0.71)));
    const y =
      0.102 +
      jump * (i === n ? 1.45 : 0.7) +
      fly * (winner ? 1.06 : 1.49) +
      hit * 0.18 * (1 + sin(beat * 24 + i * 2));
    g.position.set(x, y, z);
    g.rotation.z =
      -sign * (i === (n + 1) % 4 ? q * tau : fly * (winner ? 0.24 : 0.94)) +
      0.48 * hit * sin(27 * beat + i);
    g.rotation.y =
      -sign * (0.27 * (1 - rush) + 0.37 * q * (winner ? reset : 1));
    const react = beat > 2.51 && beat < 3.85;
    pose(
      beat + i * 0.53,
      react ? null : beat * 6,
      -sign * 0.77,
      react ? (winner ? "cheer" : "cry") : null,
      Math.max(0, beat - 2.51) * 1.58,
    );
    shade.position.set(x, 0.11, z);
    shade.scale.setScalar(1.1 - y * 0.26);
  });
  clubhouse.scale.setScalar(
    Math.max(0.001, (q + 0.35 * fly) * (1 - reset) * 1.54),
  );
  flag.position.set(0.23, 0.05, -0.13);
  flag.scale.setScalar(Math.max(0.001, (q + fly * 0.16) * (1 - reset)));
  banner.material.color.copy(color);
  flag.rotation.z = -0.18 + 0.08 * sin(t * 9);
  const throwDie = ease(beat / 1.18);
  die.position.set(
    0.67 * sin(throwDie * tau) * (n % 2 ? 1 : -1),
    0.64 + 1.64 * sin(throwDie * PI) + 0.1 * cos(t * PI * 2),
    -0.08,
  );
  die.rotation.set(
    throwDie * PI * 4 + 0.3,
    (beat * PI) / 2,
    0.3 + throwDie * tau,
  );
  die.scale.setScalar(1 - ease((beat - 0.95) / 0.3) + reset);
  dieShadow.position.set(die.position.x, 0.108, die.position.z);
  dieShadow.scale.copy(die.scale);
  dust.forEach((m, i) => {
    const k = (i * tau) / 25 + t * 5,
      d = 1.22 + 0.32 * sin(i * 31 + t * 11);
    m.position.set(cos(k) * d, 0.45 + 0.56 * (1 + sin(k * 4 + i)), sin(k) * d);
    m.scale.setScalar((0.42 + 0.18 * cos(i * 21 + 19 * t)) * hit);
  });
  rays.forEach((m, i) => {
    const k = (i * tau) / rays.length + 0.2 * beat,
      d = 1.62 + 0.16 * sin(beat * 17 + i);
    m.position.set(sin(k) * d, 1.58 + cos(k) * d, 1.66);
    m.rotation.z = -k;
    m.scale.setScalar(hit * (0.65 + 0.32 * sin(i * 24 + t * 23)));
  });
  coins.forEach((m, i) => {
    const f = Math.max(0, Math.min(1, (beat - 1.37 - (i % 6) * 0.072) / 1.78)),
      angle = i * 2.4;
    const dist = f * (3.6 + (i % 5) * 0.48);
    m.position.set(
      cos(angle) * dist,
      0.33 + (2.2 + (i % 4) * 0.47) * 4 * f * (1 - f),
      sin(angle) * dist * 0.62,
    );
    m.rotation.set(1.07 + f * 8, i + f * 12, f * 4);
    m.scale.setScalar(Math.min(1, f * 10, (1 - f) * 8));
  });

  const focus = players[n].g.position;
  const portrait = n === 1 || n === 3 ? 1 - ease((beat - 0.42) / 0.68) : 0;
  const hero = ease((beat - 2.21) / 0.56) * (1 - ease((beat - 3.4) / 0.57));
  const detail = portrait + hero;
  const a =
    0.25 * sin((t * PI) / 4) +
    0.35 * sin((time * PI) / 4) ** 2 * (n === 2 ? 1 : n === 3 ? -1 : 0) +
    impact * 0.01;
  const pitch =
    0.18 +
    0.08 * cos((t * PI) / 2) +
    (0.19 + (n === 2 ? 0.28 : 0)) * close -
    0.122 * detail;
  const d = 13.1 - 2.6 * close - 7.92 * portrait - 6.25 * hero;
  const target = new T.Vector3(
    0.06 * impact + focus.x * portrait,
    1 + hero * 0.45 + portrait * 0.44 + portrait * (focus.y - 0.1),
    0.18 + portrait * focus.z,
  );
  cam.position
    .set(d * sin(a) * cos(pitch), d * sin(pitch), d * cos(a) * cos(pitch))
    .add(target);
  cam.lookAt(target);
  cam.setViewOffset(1536, 864, 1536 * 0.193, -864 * 0.133, 1536, 864);
  render.render(stage, cam);
  return render.domElement.toDataURL("image/jpeg", 0.99).split(",")[1];
}
window.frameReady = frame;
