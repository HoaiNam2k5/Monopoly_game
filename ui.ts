import { createElement } from "react";
export const colors = ["#19b89f", "#ff7165", "#418af5", "#9962ed"];
export const names = [
  "Mơ",
  "Phi công",
  "Nhiếp ảnh gia",
  "Mèo tím",
  "Capy Đại Gia",
  "Vịt Quạu",
  "Ếch Ốp La",
  "Mèo Hú Hồn",
];
export function avatar({ piece: i, face }: { piece: number; face?: string }) {
  const name = names[i];
  return createElement(
    "u",
    {
      className: "figurine fig-" + (i % 4) + (i >= 4 ? " chaos" : ""),
      role: "img",
      "aria-label": name,
      "data-piece": i,
    },
    face
      ? createElement("img", {
          className: "pawn-face",
          src: face,
          alt: "",
          draggable: false,
        })
      : null,
  );
}
