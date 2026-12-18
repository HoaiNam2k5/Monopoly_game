import { vnd, fromVnd } from "./currency";
import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import type { Action, Command, State, Tile } from "./shared";
import { legal, tradable } from "./engine";
import "./market.css";

export type Send = (
  action: Action,
  index?: number,
  details?: Pick<Command, "offer">,
) => void;
type Props = {
  g: State;
  me: string;
  send: Send;
  tiles: Tile[];
  secs: number;
};
export function Trade({ g, me, send, tiles, secs }: Props) {
  const others = g.players.filter((p) => p.id !== me && p.online && !p.rank);
  const [to, target] = useState(others[0]?.id ?? "");
  const [give, giveTile] = useState("");
  const [take, takeTile] = useState("");
  const [direction, sign] = useState(1);
  const [value, money] = useState("");
  const cash = fromVnd(value || "0") * direction;
  const partner = others.find((p) => p.id === to);
  const self = g.players.find((p) => p.id === me)!;
  const offer = g.trade;
  if (offer) {
    const from = g.players.find((p) => p.id === offer.from)!;
    const recipient = g.players.find((p) => p.id === offer.to)!;
    const row = (name: string, index: number | undefined, sum: number) => (
      <div className="market-price">
        <strong>{name} đưa</strong>
        <br />
        {index !== undefined ? tiles[index].name : ""}
        {sum > 0 ? (index !== undefined ? " + " : "") + vnd(sum) : ""}
      </div>
    );
    return (
      <div className="market">
        <h2>Chốt kèo · {secs}s</h2>
        {row(from.name, offer.give, offer.cash)}
        {row(recipient.name, offer.take, -offer.cash)}
        {me === from.id && <p>Chờ {recipient.name} xác nhận…</p>}
        <footer>
          {legal(g, me, "cancel") && (
            <button onClick={() => send("cancel")}>Hủy đề nghị</button>
          )}
          {legal(g, me, "decline") && (
            <button className="secondary" onClick={() => send("decline")}>
              Từ chối
            </button>
          )}
          {legal(g, me, "accept") && (
            <button onClick={() => send("accept")}>Đồng ý đổi</button>
          )}
        </footer>
      </div>
    );
  }
  const limit = direction === 1 ? self.cash : (partner?.cash ?? 0);
  const valid =
    partner &&
    Number.isSafeInteger(cash) &&
    Math.abs(cash) <= limit &&
    (give !== "" || cash > 0) &&
    (take !== "" || cash < 0);
  const options = (owner: string) =>
    tiles
      .filter((t) => tradable(g, t.id, owner))
      .map((t) => (
        <option key={t.id} value={t.id}>
          {t.name} · {vnd(t.price!)}
        </option>
      ));
  return (
    <div className="market">
      <h2>
        <ArrowLeftRight /> Trao đổi · {secs}s
      </h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (valid)
            send("offer", undefined, {
              offer: {
                to,
                cash,
                give: give ? +give : undefined,
                take: take ? +take : undefined,
              },
            });
        }}
      >
        <label>
          Đối tác
          <select
            value={to}
            onChange={(e) => {
              target(e.target.value);
              takeTile("");
              money("");
            }}
          >
            <option value="">Chọn người chơi</option>
            {others.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {vnd(p.cash)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Đất bạn đưa
          <select value={give} onChange={(e) => giveTile(e.target.value)}>
            <option value="">Không đưa đất</option>
            {options(me)}
          </select>
        </label>
        <label>
          Đất bạn nhận
          <select value={take} onChange={(e) => takeTile(e.target.value)}>
            <option value="">Không nhận đất</option>
            {partner && options(to)}
          </select>
        </label>
        <div className="cash-split">
          <label>
            Bù tiền
            <select value={direction} onChange={(e) => sign(+e.target.value)}>
              <option value={1}>Bạn trả</option>
              <option value={-1}>Bạn nhận</option>
            </select>
          </label>
          <label>
            Số tiền (VNĐ)
            <input
              inputMode="numeric"
              type="text"
              maxLength={19}

              placeholder="0"
              value={value}
              onChange={(e) => money(e.target.value)}
            />
          </label>
        </div>
        {value && Number.isFinite(cash) && (
          <strong>
            {direction === 1 ? "Bạn trả " : "Bạn nhận "}
            {vnd(Math.abs(cash))}
          </strong>
        )}
        <small>
          Nhập bội số 1.000 ₫. Mỗi bên phải đưa đất hoặc tiền. Đất cần hết thế
          chấp và cả nhóm không có nhà. Đồng hồ lượt vẫn chạy.
        </small>
        <button disabled={!valid}>Gửi đề nghị</button>
      </form>
    </div>
  );
}
