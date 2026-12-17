import * as T from "three";

export function festival(stage, quay) {
  quay.traverse((m) => {
    if (m.isMesh)
      m.material = new T.MeshBasicMaterial({
        vertexColors: true,
        side: T.DoubleSide,
      });
  });
  stage.add(quay);
  const light = document.createElement("canvas");
  light.width = light.height = 128;
  const ctx = light.getContext("2d"),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, c] of [
    [0, "#fff"],
    [0.24, "#ffffff65"],
    [0.57, "#ffffff17"],
    [1, "#ffffff00"],
  ])
    grad.addColorStop(r, c);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const halo = new T.SpriteMaterial({
    map: new T.CanvasTexture(light),
    color: 0xff8731,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  const bulb = new T.SphereGeometry(1, 16, 12);
  const lacquer = new T.MeshBasicMaterial({ color: 0x531933 });
  for (let row = 0; row < 3; row++) {
    const points = [];
    for (let i = -19; i <= 19; i++) {
      const x = i * (row === 0 ? 1.55 : 1.06),
        y = [4.65, 2.82, 1.1][row] + 0.67 * Math.sin(x * 0.6 + row),
        z = [-3.9, -7.5, -8.4][row] + 0.36 * Math.sin(x * 0.87);
      points.push(new T.Vector3(x, y, z));
      const r = row === 0 ? 0.24 : 0.153;
      const lamp = new T.Mesh(
        bulb,
        new T.MeshBasicMaterial({ color: i % 3 ? 0xff431c : 0xffb42f }),
      );
      lamp.position.set(x, y - 1.5 * r, z);
      lamp.scale.set(r, r * 1.24, r);
      stage.add(lamp);
      for (const h of [-1, 1]) {
        const cap = new T.Mesh(bulb, lacquer);
        cap.scale.set(0.53 * r, 0.31 * r, 0.53 * r);
        cap.position.set(x, lamp.position.y + h * r * 1.18, z);
        stage.add(cap);
      }
      const glow = new T.Sprite(halo);
      glow.position.set(x, lamp.position.y, z + 1.1 * r);
      glow.scale.setScalar(r * 7);
      stage.add(glow);
    }
    stage.add(
      new T.Mesh(
        new T.TubeGeometry(new T.CatmullRomCurve3(points), 160, 0.024, 5),
        lacquer,
      ),
    );
  }
  const river = new T.Mesh(
    new T.PlaneGeometry(100, 70),
    new T.ShaderMaterial({
      uniforms: { phase: { value: 0 } },
      vertexShader:
        "varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `varying vec2 p; uniform float phase;
    void main(){
      float y=p.y, x=p.x+.09*sin(47.*y+phase)+.08*sin(78.*y+phase*2.);
      float wave=sin(62.*y+sin(3.*x+phase)+sin(56.*y-phase));
      float f=pow(.5+.5*cos(x*5.94+sin(x*3.)+.55*sin(y*23.+x*4.+phase)),4.)*smoothstep(-.2,.98,wave)*(.5+.46*cos(x*1.45+y*.71));
      gl_FragColor=vec4(mix(vec3(.025,.047,.19)+wave*.017,vec3(1.,.32,.065),f),1.);
      #include <colorspace_fragment>
    }`,
    }),
  );
  river.rotation.x = -Math.PI / 2;
  river.position.y = -0.85;
  stage.add(river);
  const petals = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({ color: 0xff9db6 }),
    180,
  );
  stage.add(petals);
  const o = new T.Object3D();
  return (t) => {
    const a = (t * Math.PI) / 8;
    river.material.uniforms.phase.value = a * 5;
    for (let i = 0; i < petals.count; i++) {
      o.position.set(
        11 * Math.sin(i * 45 + a),
        7 - ((i * 2.18 + t * 0.875) % 7),
        -2 + 5 * Math.cos(i * 23 + a),
      );
      o.scale.set(0.073, 0.034, 0.013);
      o.rotation.set(4 * a + i, 2 * a, 6 * a + i);
      o.updateMatrix();
      petals.setMatrixAt(i, o.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  };
}

export function cel(scene) {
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
  const parts = [];
  scene.traverse((m) => {
    if (m.isMesh) parts.push(m);
  });
  for (const m of parts) {
    m.material = paint;
    if (!["Blink", "Wail"].includes(m.name)) m.add(new T.Mesh(m.geometry, ink));
  }
}
