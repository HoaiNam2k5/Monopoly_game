// Render the same joint controller used on the board, at a readable scale.
import * as T from "three";
import { GLTFLoader } from "/examples/jsm/loaders/GLTFLoader.js";
import { bindPawn } from "/pose.js";

const loader = new GLTFLoader();
const models = await Promise.all(
  Array.from({ length: 8 }, (_, i) => loader.loadAsync("/pawn" + i + ".glb")),
);
const view = new T.WebGLRenderer({
  antialias: true,
  preserveDrawingBuffer: true,
});
view.setSize(1120, 336);
document.body.replaceChildren(view.domElement);
view.setScissorTest(true);
const camera = new T.OrthographicCamera(-0.82, 0.82, 0.984, -0.984, 0.01, 20);
camera.position.set(0, 5.43, 5);
camera.lookAt(0, 0.78, 0);
const scenes = models.map(({ scene, animations }, i) => {
  const world = new T.Scene(),
    { actor, pose } = bindPawn(scene);
  const mixer = new T.AnimationMixer(scene);
  mixer.clipAction(animations[0]).play();
  const light = new T.DirectionalLight("#fff2d6", 1.8);
  light.position.set(-5, 10, 4);
  const rim = new T.DirectionalLight("#ffc8b8", 1.2);
  rim.position.set(4, 4, -5);
  const base = new T.Mesh(
    new T.CylinderGeometry(0.41, 0.46, 0.09, 40),
    new T.MeshStandardMaterial({
      color: [0xe7527f, 0x20a794, 0xffad35, 0x9553de][i % 4],
    }),
  );
  const ring = new T.Mesh(
    new T.TorusGeometry(0.35, 0.015, 8, 36),
    new T.MeshBasicMaterial({ color: 0xffedbb }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.049;
  world.add(
    actor,
    base,
    ring,
    light,
    rim,
    new T.HemisphereLight("#fffaff", "#c5acff", 1.31),
  );
  // Exercise every rig, including returning to neutral with motion disabled.
  const node = (name) => scene.getObjectByName(name);
  pose(0.24, null, 0, null, 0);
  if (node("Blink").scale.y > 0.1) throw Error("blink");
  pose(0, 0.5, 1, null, 0);
  if (node("ArmL").rotation.x * node("LegL").rotation.x >= 0)
    throw Error("stride");
  pose(0, null, 0, "cheer", 0.325);
  if (actor.position.y < 0.5) throw Error("cheer");
  pose(0, null, 0, "cry", 0.5);
  if (node("Wail").scale.y < 0.8) throw Error("cry");
  pose(0, null, 0, "cry", 0.5, true);
  if (node("Wail").scale.y > 0.001 || node("Blink").scale.y !== 1)
    throw Error("reduced");
  return { world, mixer, pose };
});
function frame(t, still = false) {
  for (let i = 0; i < 4; i++) {
    const { world, mixer, pose } = scenes[i + (t >= 4 ? 4 : 0)];
    const local = t % 4;
    mixer.setTime(local);
    const time = still ? [0.24, 0.375, 0.32, 0.48][i] : local;
    pose(
      time,
      i === 1 ? time / 0.15 : null,
      1,
      i === 2 ? "cheer" : i === 3 ? "cry" : null,
      time % 2.35,
    );
    view.setScissor(i * 280, 0, 280, 336);
    view.setViewport(i * 280, 0, 280, 336);
    view.setClearColor([0xffe1e3, 0xcaf5ef, 0xffe8ba, 0xd7deff][i]);
    view.render(world, camera);
  }
}
frame(0, true);
export async function record() {
  const stream = view.domElement.captureStream(24);
  const rec = new MediaRecorder(stream, {
    mimeType: "video/webm;codecs=vp8",
    videoBitsPerSecond: 3500000,
  });
  const chunks = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  const result = new Promise(
    (resolve) =>
      (rec.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }))),
  );
  rec.start();
  const start = performance.now();
  do {
    await new Promise((r) => requestAnimationFrame(r));
    frame((performance.now() - start) / 1000);
  } while (performance.now() - start < 8000);
  rec.stop();
  const blob = await result;
  stream.getTracks().forEach((t) => t.stop());
  const video = document.createElement("video");
  video.src = URL.createObjectURL(blob);
  await video.play();
  await new Promise((resolve) => video.requestVideoFrameCallback(resolve));
  video.pause();
  if (video.videoWidth !== 1120) throw Error("Could not decode motion preview");
  return await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.readAsDataURL(blob);
  });
}
