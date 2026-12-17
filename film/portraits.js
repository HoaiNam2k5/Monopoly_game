// Offline transparent atlases for 2D tokens and account icons.
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { cel } from "../pawnStyle";

const loader = new GLTFLoader();
const genders = ["default", "male", "female"];
const models = await Promise.all(
  Array.from({ length: 24 }, async (_, i) => {
    const { scene } = await loader.loadAsync(
      "/models/pawn" +
        (i % 8) +
        (i < 8 ? "" : genders[Math.floor(i / 8)]) +
        ".glb",
    );

    return scene;
  }),
);
const renderer = new T.WebGLRenderer({
  alpha: true,
  antialias: true,
  preserveDrawingBuffer: true,
});
const size = 256;
renderer.setSize(size * 2, size * 2);
renderer.autoClear = false;
renderer.setClearColor(0, 0);
const houses = await Promise.all(
  ["dalat", "hoian", "space", "dragon"].map(
    async (theme) =>
      (await loader.loadAsync("/models/" + theme + "-house2.glb")).scene,
  ),
);
const camera = new T.OrthographicCamera(-0.57, 0.57, 0.57, -0.57, 0.01, 10);
camera.position.set(0, 2.61, 3.7);
camera.lookAt(0, 0.54, 0);
window.frameReady = ([index, gender, outfit]) => {
  renderer.clear();
  if (index === "houses") {
    houses.forEach((house, j) => {
      house.traverse((o) => {
        if (o.isMesh)
          o.material = new T.MeshBasicMaterial({ vertexColors: true });
      });
      const box = new T.Box3().setFromObject(house),
        center = box.getCenter(new T.Vector3());
      camera.position.copy(center).add(new T.Vector3(1.4, 2, 3.7));
      camera.lookAt(center);
      camera.zoom = (0.94 / box.getSize(new T.Vector3()).length()) * 1.12;
      camera.updateProjectionMatrix();
      renderer.setViewport((j % 2) * size, (j < 2 ? 1 : 0) * size, size, size);
      renderer.render(house, camera);
    });
    return renderer.domElement.toDataURL("image/webp", 0.96).split(",")[1];
  }
  for (let j = 0; j < 4; j++) {
    const model =
      models[j + 4 * (index % 2) + 8 * genders.indexOf(gender)].clone();
    cel(model, outfit);
    camera.zoom = index % 2 === 1 && j === 0 ? 0.91 : 1;
    camera.updateProjectionMatrix();
    for (const joint of ["Blink", "Wail"])
      model.getObjectByName(joint).visible = index < 2;
    renderer.setViewport((j % 2) * size, (j < 2 ? 1 : 0) * size, size, size);
    renderer.render(model, camera);
  }
  return renderer.domElement
    .toDataURL(
      gender === "default" && !outfit ? "image/png" : "image/webp",
      0.96,
    )
    .split(",")[1];
};
