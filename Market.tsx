import { vnd, fromVnd } from "./currency";
import { useState } from "react";
import { Gavel, ArrowLeftRight } from "lucide-react";
import type { Action, Command, State, Tile } from "./shared";
import { legal, tradable } from "./engine";
import { TileArt } from "./TileArt";
import "./market.css";

export type Send = (
  action: Action,
  index?: number,
  details?: Pick<Command, "offer" | "amount">,
) => void;
type Props = {
  g: State;
  me: string;
  send: Send;
  tiles: Tile[];
  secs: number;
  theme: string;
};
export function Auction({ g, me, send, tiles, secs, theme }: Props) {
  const a = g.auction!;
  const t = tiles[a.index];
  const [price, setPrice] = useState("");
  const balance = g.players.find((p) => p.id === me)!.cash;
  const leading = a.leader === me;
  const passed = a.passed.includes(me);
  const amount = price === "" ? a.bid + 1 : fromVnd(price);
  const valid =
    Number.isSafeInteger(amount) && amount > a.bid && amount <= balance;
  return (
    <div className="market">
      <h2>
        <Gavel /> Đấu giá · {secs}s
      </h2>
      <div className="lot">
        <TileArt tile={t} theme={theme} />
        <div>
          <strong>{t.name}</strong>
          <br />
          Giá niêm yết {vnd(t.price!)}
        </div>
      </div>
      <div className="market-price">
        {a.leader ? (
          <>
            <b>{g.players.find((p) => p.id === a.leader)?.name}</b> đang dẫn với{" "}
            <b>{vnd(a.bid)}</b>
          </>
        ) : (
          "Chưa có ai trả giá"
        )}
      </div>
      <small>
        Ví của bạn {vnd(balance)} · {a.passed.length} người đã bỏ cuộc
      </small>
      {leading ? (
        <p>Bạn đang dẫn đầu. Chờ đối thủ trả giá.</p>
      ) : passed ? (
        <p>Bạn đã rời phiên đấu giá.</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valid && legal(g, me, "bid"))
              send("bid", undefined, { amount });
          }}
        >
          {legal(g, me, "bid") && (
            <>
              <label>
                Giá trả (VNĐ)
                <input
                  type="text"
                  maxLength={19}
                  inputMode="numeric"

                  value={price}
                  placeholder={String((a.bid + 1) * 1000)}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </label>
              <div className="increments">
                {[1, 10, 50, 100].map((n) => (
                  <button
                    type="button"
                    key={n}
                    className="secondary"
                    disabled={a.bid + n > balance}
                    onClick={() => setPrice(String((a.bid + n) * 1000))}
                  >
                    +{n}K
                  </button>
                ))}
              </div>
              {!valid && (
                <small>
                  Nhập bội số 1.000 ₫, cao hơn {vnd(a.bid)} và không vượt số dư.
                </small>
              )}
            </>
          )}
          <footer>
            {legal(g, me, "pass") && (
              <button
                type="button"
                className="secondary"
                onClick={() => send("pass")}
              >
                Bỏ đấu giá
              </button>
            )}
            {legal(g, me, "bid") && (
              <button disabled={!valid}>
                {valid ? "Trả " + vnd(amount) : "Trả giá"}
              </button>
            )}
          </footer>
        </form>
      )}
      <small>
        Bỏ đấu giá là rút khỏi phiên này. Giá cao nhất khi hết giờ sẽ thắng.
      </small>
    </div>
  );
}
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
