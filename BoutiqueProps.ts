import {
  BufferGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Local coordinates in each cabinet start at the floor, centred on its feet.
export function boutiqueProps(): Group {
  const set = new Group();
  const plum = "#472550",
    wood = "#713556",
    panel = "#b45172";
  const gold = "#ffbe55",
    pearl = "#fff0cf",
    blush = "#ffc4aa";
  const materials = new Map<string, MeshStandardMaterial>();
  const sphere = new SphereGeometry(1, 12, 8);
  function add(
    parent: Group,
    geometry: BufferGeometry,
    tint: string,
    x: number,
    y: number,
    z: number,
  ) {
    let material = materials.get(tint);
    if (!material) {
      material = new MeshStandardMaterial({
        color: tint,
        roughness: tint === gold ? 0.32 : 0.7,
      });
      materials.set(tint, material);
    }
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  function bead(
    p: Group,
    c: string,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry = rx,
    rz = rx,
  ) {
    const m = add(p, sphere, c, x, y, z);
    m.scale.set(rx, ry, rz);
    return m;
  }
  function box(
    p: Group,
    c: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0.015,
  ) {
    return add(p, new RoundedBoxGeometry(w, h, d, 1, r), c, x, y, z);
  }
  function lathe(
    p: Group,
    c: string,
    x: number,
    y: number,
    z: number,
    top: number,
    bottom: number,
    h: number,
  ) {
    return add(p, new CylinderGeometry(top, bottom, h, 20), c, x, y, z);
  }
  function cabinet(side: number, rows: number) {
    const p = new Group();
    set.add(p);
    p.position.set(side * 1.38, 0, -0.45);
    p.rotation.y = -side * 0.25;
    for (const x of [-0.39, 0.39])
      for (const z of [-0.16, 0.16]) {
        lathe(p, wood, x, 0.07, z, 0.045, 0.028, 0.12);
        lathe(p, gold, x, 0.019, z, 0.031, 0.033, 0.038);
      }
    const h = rows * 0.162;
    box(p, plum, 0, 0.12 + h / 2, 0, 0.967, h + 0.06, 0.46, 0.035);
    box(p, gold, 0, 0.135, 0, 0.968, 0.014, 0.465);
    for (let i = 0; i < rows; i++) {
      const y = 0.22 + i * 0.162;
      box(p, wood, 0, y, 0.225, 0.87, 0.157, 0.041);
      box(p, panel, 0, y, 0.245, 0.83, 0.13, 0.033);
      for (const x of [-0.245, 0.245]) {
        bead(p, plum, x, y, 0.264, 0.051, 0.042, 0.01);
        bead(p, gold, x, y, 0.277, 0.036, 0.036, 0.025);
        bead(p, pearl, x - 0.009, y + 0.012, 0.299, 0.009);
      }
    }
    box(p, gold, 0, h + 0.16, 0, 1, 0.026, 0.49);
    box(p, side < 0 ? wood : blush, 0, h + 0.2, 0, 1.028, 0.066, 0.51, 0.031);
    return p;
  }
  const wardrobe = cabinet(-1, 2);
  box(wardrobe, plum, 0, 1.05, -0.192, 0.95, 1.04, 0.07);
  box(wardrobe, "#301637", 0, 1.05, -0.156, 0.89, 0.96, 0.018);
  for (const x of [-0.45, 0.45]) {
    box(wardrobe, wood, x, 1.05, 0, 0.083, 1.04, 0.45, 0.03);
    box(wardrobe, gold, x, 1.05, 0.223, 0.015, 0.953, 0.009);
  }
  box(wardrobe, wood, 0, 1.565, 0, 1.035, 0.124, 0.502, 0.05);
  box(wardrobe, gold, 0, 1.524, 0, 1.029, 0.017, 0.498);
  bead(wardrobe, gold, 0, 1.573, 0.25, 0.103, 0.074, 0.017);
  bead(wardrobe, "#ff749c", 0, 1.573, 0.267, 0.073, 0.049, 0.014);
  lathe(wardrobe, gold, 0, 1.422, 0.05, 0.018, 0.018, 0.86).rotation.z =
    Math.PI / 2;
  // Offset hangers in depth like overlapping garments on a shop rail.
  ["#59daca", "#c392fc", "#ff638c"].forEach((fabric, i) => {
    const dress = new Group();
    wardrobe.add(dress);
    dress.position.set((i - 1) * 0.237, 1.422, -0.045 + i * 0.11);
    dress.rotation.y = -0.47;
    add(
      dress,
      new TorusGeometry(0.034, 0.007, 6, 16, Math.PI * 1.63),
      gold,
      0,
      0,
      0,
    ).rotation.z = -Math.PI / 2;
    lathe(dress, gold, 0, -0.06, 0, 0.007, 0.007, 0.068);
    for (const s of [-1, 1]) {
      box(dress, blush, s * 0.064, -0.119, 0, 0.155, 0.022, 0.028).rotation.z =
        -s * 0.42;
      bead(
        dress,
        fabric,
        s * 0.125,
        -0.202,
        0,
        0.067,
        0.082,
        0.077,
      ).rotation.z = s * 0.36;
      bead(dress, pearl, s * 0.14, -0.25, 0, 0.061, 0.023, 0.071).rotation.z =
        s * 0.36;
      bead(
        dress,
        pearl,
        s * 0.042,
        -0.158,
        0.047,
        0.051,
        0.029,
        0.026,
      ).rotation.z = s * 0.46;
    }
    lathe(dress, fabric, 0, -0.249, 0, 0.122, 0.08, 0.225).scale.z = 0.54;
    lathe(dress, gold, 0, -0.359, 0, 0.089, 0.091, 0.039).scale.z = 0.63;
    bead(dress, pearl, 0, -0.191, 0.065, 0.019);
    const length = 0.28 + i * 0.033;
    lathe(
      dress,
      fabric,
      0,
      -0.378 - length / 2,
      0,
      0.087,
      0.19,
      length,
    ).scale.z = 0.48;
    lathe(dress, pearl, 0, -0.378 - length, 0, 0.19, 0.196, 0.032).scale.z =
      0.48;
    lathe(dress, gold, 0, -0.338 - length, 0, 0.176, 0.18, 0.013).scale.z =
      0.49;
  });

  const vanity = cabinet(1, 3);
  const top = 0.719;
  const lampX = -0.28;
  lathe(vanity, gold, lampX, top + 0.018, -0.043, 0.103, 0.129, 0.036);
  bead(vanity, "#7fe3e0", lampX, top + 0.13, -0.043, 0.094, 0.12, 0.094);
  lathe(vanity, gold, lampX, top + 0.239, -0.043, 0.02, 0.022, 0.185);
  lathe(vanity, "#ffe6a8", lampX, top + 0.429, -0.043, 0.132, 0.205, 0.24);
  lathe(vanity, gold, lampX, top + 0.548, -0.043, 0.136, 0.14, 0.019);
  lathe(vanity, gold, lampX, top + 0.309, -0.043, 0.207, 0.207, 0.017);
  bead(vanity, "#fffdd3", lampX, top + 0.31, -0.043, 0.117, 0.058, 0.117);
  bead(vanity, gold, lampX, top + 0.577, -0.043, 0.034);
  for (let i = 0; i < 14; i++) {
    const angle = (i * Math.PI) / 7;
    bead(
      vanity,
      "#ffae63",
      lampX + 0.196 * Math.sin(angle),
      top + 0.295,
      -0.043 + 0.196 * Math.cos(angle),
      0.019,
      0.033,
      0.019,
    );
  }
  for (const [i, c] of ["#ff729f", "#97bfff"].entries()) {
    const x = -0.079 + 0.15 * i,
      y = top + 0.072 + 0.039 * i;
    box(vanity, c, x, y, 0.145, 0.126, 2 * (y - top), 0.092, 0.026);
    box(vanity, pearl, x, y, 0.193, 0.073, 0.064, 0.008);
    lathe(vanity, gold, x, 2 * y - top + 0.02, 0.145, 0.037, 0.037, 0.048);
    bead(vanity, blush, x, 2 * y - top + 0.068, 0.145, 0.044, 0.032, 0.044);
  }
  lathe(vanity, pearl, 0.299, top + 0.1, -0.013, 0.123, 0.079, 0.2);
  lathe(vanity, gold, 0.299, top + 0.19, -0.013, 0.128, 0.128, 0.027);
  for (let i = 0; i < 11; i++) {
    const angle = i * 2.4;
    const leaf = new Group();
    vanity.add(leaf);
    leaf.position.set(0.299, top + 0.177, -0.013);
    leaf.rotation.y = angle;
    const size = 0.112 + 0.046 * (i % 3);
    const tilt = 0.85 - (i % 3) * 0.313;
    bead(
      leaf,
      ["#209083", "#4db695", "#8ee3ae"][i % 3],
      size * Math.sin(tilt),
      size * Math.cos(tilt),
      0,
      0.054,
      size,
      0.028,
    ).rotation.z = -tilt;
  }
  return set;
}
