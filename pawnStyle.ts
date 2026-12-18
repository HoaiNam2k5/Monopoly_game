import * as T from "three";

const ink = new T.MeshBasicMaterial({ color: 0x2a1237, side: T.BackSide });
ink.onBeforeCompile = (s) =>
  (s.vertexShader = s.vertexShader.replace(
    "#include <begin_vertex>",
    "vec3 transformed=position+normal*.0038;",
  ));
const paint = new T.ShaderMaterial({
  vertexColors: true,
  vertexShader: `varying vec3 rgb,N;
    void main(){rgb=color.rgb; N=normalMatrix*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec3 rgb,N;
    void main(){
      vec3 n=normalize(N);
      float d=dot(n,normalize(vec3(-.5,.8,.6)));
      vec3 c=rgb*mix(vec3(.73,.61,.87),vec3(1.27,1.11,1.),smoothstep(-.1,.02,d));
      c+=vec3(.95,.43,.22)*smoothstep(.78,.99,n.x-.35*n.z+.36*n.y);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
});
// Shared by runtime pawns and the offline portrait renderer.
const costumes = [
  "",
  "#df264c",
  "#039eb8",
  "#7235ce",
  "#196e43",
  "#ff8948",
  "#273056",
  "#d43783",
].map((tint) => {
  if (!tint) return paint;
  const material = paint.clone();
  material.uniforms = { tint: { value: new T.Color(tint) } };
  material.fragmentShader =
    "uniform vec3 tint;\n" +
    material.fragmentShader.replace(
      "vec3 c=rgb*mix",
      `float l=max(rgb.r,max(rgb.g,rgb.b));
       float trim = max(step(.86,l),1.-smoothstep(.05,.15,l));
       vec3 fabric=mix(tint*(.35+.8*l),rgb,trim);
       vec3 c=fabric*mix`,
    );
  return material;
});
const sphere = new T.SphereGeometry(1, 16, 10);
const gem = new T.OctahedronGeometry(1);
const decorations = [
  "#ffe48d",
  "#ef1741",
  "#65f9ed",
  "#dba0ff",
  "#fff8ea",
  "#56e487",
  "#ff9642",
  "#36406b",
  "#ff80ba",
].map((color) => new T.MeshBasicMaterial({ color }));
function dress(body: T.Mesh, style: number) {
  const part = (
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    tilt = 0,
    cut = false,
  ) => {
    const mesh = new T.Mesh(cut ? gem : sphere, decorations[color]);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    mesh.rotation.z = tilt;
    body.add(mesh);
  };
  for (const side of [-1, 1]) {
    if (style === 1) {
      part(1, side * 0.18, 0.224, -0.13, 0.14, 0.214, 0.064, side * 0.39);
      part(0, side * 0.138, 0.46, 0.044, 0.055, 0.026, 0.066, side * -0.23);
    } else if (style === 2) {
      for (let j = 0; j < 3; j++)
        part(
          j % 2 ? 2 : 4,
          side * (0.32 - j * 0.031),
          0.33 - j * 0.064,
          -0.074,
          0.139,
          0.046,
          0.034,
          side * (0.72 - j * 0.24),
        );
    } else if (style === 3) {
      for (let j = 0; j < 3; j++)
        part(
          j === 1 ? 0 : 3,
          side * (0.32 + j * 0.026),
          0.18 + j * 0.067,
          -0.14,
          0.068,
          0.158,
          0.052,
          side * -0.72,
          true,
        );
    } else if (style === 4) {
      for (let j = 0; j < 4; j++)
        part(
          j % 2 ? 5 : 0,
          side * (0.19 + 0.048 * j),
          0.26 + 0.013 * j,
          -0.08,
          0.046,
          0.126 - j * 0.012,
          0.024,
          -side * (0.4 + 0.21 * j),
          true,
        );
    } else if (style === 5) {
      part(6, 0.15 * side, 0.387, 0.082, 0.053, 0.124, 0.03, -side * 0.5);
      part(4, side * 0.14, 0.46, 0.052, 0.056, 0.035, 0.06);
      part(0, 0.21 * side, 0.291, 0.094, 0.033, 0.045, 0.028, 0, true);
    } else if (style === 6) {
      part(7, 0.174 * side, 0.277, -0.105, 0.105, 0.21, 0.058, 0.38 * side);
      for (let j = 0; j < 3; j++)
        part(
          2,
          side * (0.24 + j * 0.047),
          0.321 + j * 0.049,
          -0.08,
          0.026,
          0.109,
          0.032,
          -side * 0.82,
          true,
        );
    } else {
      for (let j = 0; j < 2; j++) {
        part(
          j ? 8 : 4,
          side * (0.24 + 0.05 * j),
          0.248 + j * 0.115,
          -0.084,
          0.091,
          0.174,
          0.052,
          -side * (j ? 0.61 : 1.87),
        );
        part(
          8,
          side * (0.25 + 0.05 * j),
          0.248 + j * 0.115,
          -0.046,
          0.049,
          0.113,
          0.032,
          -side * (j ? 0.61 : 1.87),
        );
      }
    }
  }
  part(0, 0, 0.395, 0.152, 0.039, 0.047, 0.021, 0, true);
  part(
    style > 3 ? style + 1 : style,
    0,
    0.395,
    0.172,
    0.022,
    0.03,
    0.012,
    0,
    true,
  );
}
export function cel(scene: T.Object3D, outfit = 0) {
  const parts: T.Mesh[] = [];
  scene.traverse((m) => {
    if (m instanceof T.Mesh) parts.push(m);
  });
  for (const m of parts) {
    const body = m.name.endsWith("_Body");
    m.material = body || /^(Arm|Leg)/.test(m.name) ? costumes[outfit] : paint;
    if (body && outfit) dress(m, outfit);
    if (!["Blink", "Wail"].includes(m.name)) m.add(new T.Mesh(m.geometry, ink));
  }
}
