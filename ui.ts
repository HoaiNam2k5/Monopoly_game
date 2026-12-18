import { createElement } from "react";
export const colors = ["#19b89f", "#ff7165", "#418af5", "#9962ed"];
export const names = [
  "Nguyên bản",
  "Phi công",
  "Nhiếp ảnh gia",
  "Mèo tím",
  "Capy Đại Gia",
  "Vịt Quạu",
  "Ếch Ốp La",
  "Mèo Hú Hồn",
];
export function avatar({
  piece: i,
  face,
  look,
}: {
  look?: import("./shared").Look;
  piece: number;
  face?: string;
}) {
  const name = names[i];
  return createElement(
    "u",
    {
      className: "figurine fig-" + (i % 4) + (i >= 4 ? " chaos" : ""),
      style:
        look && (look.gender !== "default" || look.outfit)
          ? {
              backgroundImage:
                "url(/art/looks/" +
                look.gender +
                "-" +
                look.outfit +
                "-" +
                ((i >= 4 ? 1 : 0) + (face ? 2 : 0)) +
                ".webp)",
            }
          : undefined,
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

export const houses = ["", "dalat", "hoian", "space", "dragon"];
export const diceStyles = [
  ["#fff0f3", "#392345"],
  ["#bd1744", "#fff1ce"],
  ["#126bbf", "#cbffff"],
  ["#221939", "#ffd36a"],
  ["#036f5a", "#afffcf"],
  ["#ffac29", "#632515"],
  ["#5636bd", "#ffeaff"],
  ["#ff9cc0", "#720844"],
];
export function diceSkin(g: import("./shared").State) {
  return (
    g.players.find((p) => p.id === (g.move?.id ?? g.turn))?.look?.dice ?? 0
  );
}
