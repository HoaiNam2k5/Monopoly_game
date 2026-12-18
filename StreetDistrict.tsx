import { memo, useLayoutEffect, useMemo, useRef } from "react";
import * as T from "three";

type Part = [number, number, number, number, number, number, string];

// Batch the entire miniature district into three draw calls.
function Batch({
  parts,
  kind,
}: {
  parts: Part[];
  kind: "box" | "roof" | "tree";
}) {
  const mesh = useRef<T.InstancedMesh>(null);
  useLayoutEffect(() => {
    const color = new T.Color();
    const obj = new T.Object3D();
    const group = mesh.current!;
    parts.forEach(([x, y, z, w, h, d, ink], i) => {
      obj.position.set(x, y, z);
      obj.scale.set(w, h, d);
      obj.rotation.y = kind === "roof" ? Math.PI / 4 : 0;
      obj.updateMatrix();
      group.setMatrixAt(i, obj.matrix);
      group.setColorAt(i, color.set(ink));
    });
    group.instanceMatrix.needsUpdate = true;
    if (group.instanceColor) group.instanceColor.needsUpdate = true;
    group.computeBoundingSphere();
  }, [parts, kind]);
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, parts.length]}>
      {kind === "box" ? (
        <boxGeometry />
      ) : kind === "roof" ? (
        <coneGeometry args={[0.71, 1, 4]} />
      ) : (
        <dodecahedronGeometry args={[0.5]} />
      )}
      <meshStandardMaterial roughness={0.83} flatShading />
    </instancedMesh>
  );
}

const palettes: Record<string, string[]> = {
  dalat: ["#484473", "#ac5150", "#ffdbac", "#318365", "#fa95b7"],
  hoian: ["#974733", "#38526a", "#ffe18c", "#2c836a", "#ff6640"],
  space: ["#433d91", "#168eb4", "#c2e3ff", "#5851cf", "#fa72bb"],
  dragon: ["#14586c", "#a34a39", "#fff2bc", "#137a63", "#edb541"],
};

export const StreetDistrict = memo(function StreetDistrict({
  theme,
}: {
  theme: string;
}) {
  const { boxes, roofs, trees } = useMemo(() => {
    const boxes: Part[] = [],
      roofs: Part[] = [],
      trees: Part[] = [];
    const [slate, clay, walls, leaf, blossom] =
      palettes[theme] ?? palettes.dalat;
    function tree(x: number, z: number, bloom: boolean, h: number) {
      boxes.push([x, h * 0.34, z, 0.064, h * 0.65, 0.064, "#703d31"]);
      trees.push([x, h * 0.73, z, 0.31, h * 0.8, 0.31, bloom ? blossom : leaf]);
      trees.push([
        x - 0.08,
        h * 0.85,
        z + 0.045,
        0.19,
        h * 0.41,
        0.2,
        bloom ? "#ffda98" : "#78c880",
      ]);
    }
    for (const side of [-1, 1]) {
      // Low garden frontages, keeping the far run of deeds clear.
      for (let i = -3; i <= 3; i++) {
        const x = i * 1.28,
          z = side * 3.14;
        tree(x - 0.37, z, i % 2 === 0, 0.46);
        tree(x + 0.37, z + 0.04, i % 2 !== 0, 0.34);
        if (i === 0 || Math.abs(i) === 2) {
          boxes.push(
            [x, 0.17, z, 0.05, 0.34, 0.05, slate],
            [x, 0.37, z, 0.12, 0.13, 0.12, "#ffdc6d"],
          );
          roofs.push([x, 0.48, z, 0.2, 0.12, 0.2, slate]);
        } else {
          boxes.push(
            [x, 0.14, z, 0.43, 0.28, 0.4, walls],
            [x, 0.13, z + 0.204, 0.11, 0.24, 0.025, slate],
          );
          roofs.push([x, 0.37, z, 0.56, 0.23, 0.54, clay]);
        }
      }
      // Stagger the skyline along the sides. Keep windows visible on both facades.
      for (let i = 0; i < 6; i++) {
        const x = side * 3.98,
          z = (i - 2.5) * 0.84;
        const floors = [2, 4, 3, 2, 3, 1][i] + (theme === "space" ? 1 : 0);
        const h = 0.21 + floors * 0.19;
        const ink = i % 2 ? slate : clay;
        boxes.push(
          [x, h / 2, z, 0.59, h, 0.49, i % 2 ? walls : slate],
          [x, h, z, 0.67, 0.08, 0.58, ink],
        );
        for (const dir of [-1, 1]) {
          for (let j = 0; j < floors; j++) {
            const y = 0.25 + j * 0.19;
            boxes.push([
              x,
              y,
              z + dir * 0.246,
              0.47,
              0.093,
              0.012,
              i % 2 ? slate : "#ffcf69",
            ]);
            boxes.push([
              x + dir * 0.296,
              y,
              z,
              0.012,
              0.093,
              0.34,
              i % 2 ? slate : "#ffcf69",
            ]);
          }
          boxes.push([x, 0.13, z + dir * 0.29, 0.55, 0.05, 0.14, ink]);
        }
        if (theme === "space" || i === 1) {
          boxes.push(
            [x, h + 0.11, z, 0.38, 0.15, 0.37, walls],
            [x, h + 0.29, z, 0.032, 0.25, 0.032, ink],
          );
          trees.push([x, h + 0.43, z, 0.08, 0.08, 0.08, blossom]);
        } else roofs.push([x, h + 0.165, z, 0.77, 0.29, 0.67, ink]);
        tree(x + 0.38 * side, z + 0.26, i === 2, 0.47);
      }
    }
    return { boxes, roofs, trees };
  }, [theme]);
  return (
    <group>
      <Batch parts={boxes} kind="box" />
      <Batch parts={roofs} kind="roof" />
      <Batch parts={trees} kind="tree" />
    </group>
  );
});
