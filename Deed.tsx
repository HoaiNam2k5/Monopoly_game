import { vnd } from "./currency";
import { useEffect, useRef, useState } from "react";
import { BadgeCheck, BookOpen, Star } from "lucide-react";
import { TileArt } from "./TileArt";
import { redeemCost, rent } from "./engine";
import { tiles } from "./data";
import { themedTiles } from "./themeNames";
import { colors } from "./ui";
import { sound } from "./audio";
import type { State, Tile } from "./shared";
import "./deed.css";

type Props = { g: State; theme: string };

export function Deed({ g, t, theme }: Props & { t: Tile }) {
  const property = g.properties[t.id];
  const owner = g.players.find((p) => p.id === property?.owner);
  const land = t.kind === "land",
    utility = t.kind === "utility";
  const prices = t.rent!;
  const rents = land ? [prices[0], 2 * prices[0], ...prices.slice(1)] : prices;
  const labels = land
    ? [
        "Đất trống",
        "Đủ nhóm · đất trống",
        "1 nhà",
        "2 nhà",
        "3 nhà",
        "4 nhà",
        "Khách sạn",
      ]
    : prices.map((_, i) => i + 1 + (utility ? " tiện ích" : " tuyến"));
  const current =
    !owner || property.mortgaged
      ? -1
      : land
        ? rents.indexOf(rent(g, t))
        : tiles.filter(
            (other) =>
              other.kind === t.kind &&
              g.properties[other.id]?.owner === owner.id,
          ).length - 1;

  return (
    <article className="deed">
      <div className="deed-head">
        <BookOpen size={18} aria-hidden />
        {land ? "Sổ đỏ" : "Chứng nhận sở hữu"} · Ô{" "}
        {String(t.id).padStart(2, "0")}
      </div>
      <div className="deed-page">
        <div className="deed-hero">
          <TileArt theme={theme} tile={t} />
          <div>
            <h2>{t.name}</h2>
            <strong>Giá mua {vnd(t.price!)}</strong>
            {t.group !== undefined && <div>Nhóm {t.group + 1}</div>}
          </div>
        </div>
        <div className="deed-holder">
          {owner && <span style={{ background: colors[owner.color] }} />}
          <strong>{owner ? "Chủ đất · " + owner.name : "Chưa có chủ"}</strong>
          {owner && <b>{property.mortgaged ? "Đã cầm" : "Đã cấp"}</b>}
        </div>
        {property?.mortgaged && (
          <strong className="deed-pledged">
            Đang thế chấp · Không thu tiền thuê
          </strong>
        )}
        <table>
          <thead>
            <tr>
              <th>{land ? "Công trình" : "Số lượng sở hữu"}</th>
              <th>{utility ? "Thuê theo xúc xắc" : "Tiền thuê (VNĐ)"}</th>
            </tr>
          </thead>
          <tbody>
            {rents.map((value, i) => (
              <tr key={i} aria-current={current === i ? "true" : undefined}>
                <th scope="row">
                  {current === i && (
                    <BadgeCheck size={15} aria-label="Mức hiện tại" />
                  )}
                  {labels[i]}
                </th>
                <td>{utility ? vnd(value) + " × tổng điểm" : vnd(value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {t.build && (
          <div className="deed-build">
            Xây nhà hoặc nâng thành khách sạn · {vnd(t.build)}/cấp
          </div>
        )}
        <div className="deed-loan">
          Thế chấp {vnd(t.mortgage!)}{" "}
          <Star size={11} fill="currentColor" aria-hidden /> Chuộc{" "}
          {vnd(redeemCost(t))}
        </div>
      </div>
    </article>
  );
}

export function DeedToast({ g, theme, reduced }: Props & { reduced: boolean }) {
  const previous = useRef(g);
  const [issue, setIssue] = useState<{ seq: number; indices: number[] }>();
  useEffect(() => {
    const before = previous.current;
    previous.current = g;
    if (
      before.code !== g.code ||
      g.version <= before.version ||
      document.hidden
    )
      return;
    const indices = Object.keys(g.properties)
      .map(Number)
      .filter((i) => g.properties[i].owner !== before.properties[i]?.owner);
    if (indices.length) setIssue({ seq: g.version, indices });
  }, [g]);
  useEffect(() => {
    if (!issue) return;
    const stamp = setTimeout(() => sound(114), reduced ? 0 : 340);
    const clear = setTimeout(() => setIssue(undefined), 2400);
    return () => {
      clearTimeout(stamp);
      clearTimeout(clear);
    };
  }, [issue, reduced]);
  if (!issue) return null;
  const local = themedTiles(theme);
  return (
    <div
      className="deed-toast"
      role="status"
      key={issue.seq}
      data-still={reduced}
    >
      <div className="deed-stamp">Đã cấp</div>
      <strong>
        {issue.indices.some((i) => local[i].kind === "land")
          ? "Sổ đỏ"
          : "Chứng nhận sở hữu"}
      </strong>
      {issue.indices.slice(0, 2).map((i) => {
        const p = g.players.find(
          (player) => player.id === g.properties[i]?.owner,
        );
        return (
          p && (
            <div key={i}>
              <span style={{ background: colors[p.color] }} />
              {p.name} · {local[i].name}
            </div>
          )
        );
      })}
      {issue.indices.length > 2 && (
        <div>+ {issue.indices.length - 2} tài sản khác</div>
      )}
    </div>
  );
}
