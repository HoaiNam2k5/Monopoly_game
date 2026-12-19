import type { CSSProperties } from "react";
import {
  boardOffset,
  boardScale,
  cameraDistance,
  cornerKinds,
  landmarkPosition,
  frameWidth,
  tracks,
  rotate,
} from "./layout";
import { House, Hotel } from "lucide-react";
import { flatScale } from "./plotLayout";
import { rent } from "./engine";
import { config } from "./data";
import { TileArt } from "./TileArt";
import { colors } from "./ui";
import type { Tile, State } from "./shared";

const stripe = [
  "#86452f",
  "#0078a0",
  "#b02a76",
  "#c45508",
  "#c82941",
  "#956205",
  "#087760",
  "#4141bc",
];
const special = {
  start: ["#ba3448", "Xuất phát", "Nhận lương"],
  luck: ["#8540a2", "Thẻ", "Rút 1 thẻ"],
  chance: ["#097d70", "Thẻ", "Rút 1 thẻ"],
  rail: ["#344665", "Nhà ga", "Ga"],
  utility: ["#17679c", "Dịch vụ", "Dịch vụ"],
  tax: ["#b62342", "Thuế", "Nộp thuế"],
  park: ["#146495", "Tự do", "Miễn phí"],
  visit: ["#955521", "Ghé thăm", "An toàn"],
  jail: ["#973b33", "Bị bắt", "Đến ô 10"],
  land: ["#263951", "Đất", "Đất"],
};
export function plotDetails(tile: Tile, g: State) {
  const prop = g.properties[tile.id];
  const owner = g.players.find((p) => p.id === prop?.owner);
  const [color, tag, rule] = special[tile.kind];
  const price = tile.price
    ? tile.price + "K"
    : tile.tax
      ? "−" + tile.tax + "K"
      : tile.kind === "start"
        ? "+" + config.salary + "K"
        : tag;
  const info = owner
    ? prop.mortgaged
      ? "Thế chấp"
      : prop.level === 5
        ? "Khách sạn"
        : prop.level
          ? prop.level + " nhà"
          : owner.name
    : tile.kind === "land"
      ? "Thuê " + tile.rent![0] + "K"
      : tile.kind === "rail"
        ? "Ga · " + config.railRent[0] + "K"
        : tile.kind === "utility"
          ? "×" + config.utilityRent[0] + " điểm"
          : rule;
  const detail = owner
    ? owner.name +
      " · " +
      (prop.mortgaged
        ? "Thế chấp"
        : tile.kind === "utility"
          ? "Tính theo điểm"
          : "Thuê " + rent(g, tile) + "K")
    : info;
  return {
    price,
    info,
    detail,
    owner,
    tone: tile.group === undefined ? color : stripe[tile.group],
  };
}

// Project one plane of live text with the same camera as the GLB board.
// CSS perspective uses screen pixels, expressed here as a fraction of the stage width.
export default function StreetTrack({
  g,
  tiles,
  theme,
  yaw,
  tilt,
  select,
  selected,
  movingId,
}: {
  g: State;
  tiles: Tile[];
  theme: string;
  yaw: number;
  tilt?: number;
  select: (id: number) => void;
  selected?: number | null;
  movingId?: string;
}) {
  const flat = tilt === undefined;
  const landmarks = flat
    ? []
    : cornerKinds.map((_, i) => landmarkPosition(i * 10, yaw, tilt));
  const unit = flat ? flatScale(g.shape, yaw) : 100 / frameWidth;
  const scale = flat ? 1 : boardScale(tilt, yaw, "rectangle");
  const projection = flat
    ? ""
    : "perspective(" +
      cameraDistance * unit +
      "cqw) rotateX(" +
      tilt +
      "deg) translateY(" +
      boardOffset * unit +
      "cqw) ";
  const transform =
    "translate(-50%,-50%) " +
    projection +
    "rotate(" +
    -yaw +
    "rad) scale(" +
    scale +
    ")";
  const quarter = Math.round(yaw / (Math.PI / 2));
  // The server already reports the destination while the pawn is in transit.
  const standing = g.players.filter((p) => !p.rank && p.id !== movingId);
  const current = standing.find((p) => p.id === g.turn)?.pos;
  return (
    <div className="street-track" style={{ transform }}>
      {tiles.map((t) => {
        const a = tracks.rectangle.anchors[t.id];
        const { price, info, detail, owner, tone } = plotDetails(t, g);
        const here = standing.filter((p) => p.pos === t.id);
        const turned = quarter % 2 !== 0;

        const title = [t.name, price, detail, ...here.map((p) => p.name)].join(
          " · ",
        );
        return (
          <button
            type="button"
            key={t.id}
            className={(flat ? "bp-tile" : "square3") + " street-card"}
            title={title}
            aria-label={t.name}
            data-active={current === t.id || selected === t.id || undefined}
            data-cell={t.id}
            data-occupied={!!here.length || undefined}
            data-kind={t.kind}
            data-owned={!!owner || undefined}
            onClick={() => select(t.id)}
            style={
              {
                left: 50 + a.x * unit + "%",
                top: 50 + a.z * unit + "%",
                width: unit * (turned ? 1.008 : 1.207) + "cqw",
                height: unit * (turned ? 1.207 : 1.008) + "cqw",
                rotate: quarter * 90 + "deg",
                "--strip": tone,
                "--holder": owner && colors[owner.color],
              } as CSSProperties
            }
          >
            <strong className="tile-caption">
              <small>
                <span>{String(t.id).padStart(2, "0")}</span>
                {price}
              </small>
              <b>{t.name}</b>
              <span>{info}</span>
            </strong>
          </button>
        );
      })}
      {tiles.map((t) => {
        const prop = g.properties[t.id];
        const owner = g.players.find((p) => p.id === prop?.owner);
        const a = tracks.rectangle.anchors[t.id];
        if (
          !flat &&
          (prop?.level || cornerKinds.some((kind) => kind === t.kind))
        )
          return null;
        // Flat decorations are always above WebGL, even when behind a tower.
        if (
          landmarks.some((b) => {
            const d = rotate(
              { x: a.x * 0.811 - b.x, z: a.z * 0.803 - b.z },
              yaw,
            );
            return Math.abs(d.x) < 0.74 && d.z > -1.32 && d.z < 0.54;
          })
        )
          return null;
        // Leave the road clear above a pawn's face, including on the two side streets.
        if (
          standing.some((p) => {
            if (p.pos === t.id) return true;
            const b = tracks.rectangle.anchors[p.pos];
            const d = rotate({ x: b.x - a.x, z: b.z - a.z }, yaw);
            return Math.abs(d.x) < 0.76 && d.z > 0 && d.z < 1.65;
          })
        )
          return null;
        return (
          <div
            aria-hidden
            key={"art" + t.id}
            className="street-art"
            style={{
              left: 50 + a.x * unit * 0.811 + "%",
              top: 50 + a.z * unit * 0.803 + "%",
              rotate: yaw + "rad",
            }}
          >
            {prop?.level && owner ? (
              <div
                className="street-house"
                style={{ color: colors[owner.color] }}
              >
                {owner.look?.house ? (
                  <u className={"house-sample fig-" + (owner.look.house - 1)} />
                ) : prop.level === 5 ? (
                  <Hotel />
                ) : (
                  <House />
                )}
              </div>
            ) : (
              <TileArt theme={theme} tile={t} compact />
            )}
          </div>
        );
      })}
    </div>
  );
}
