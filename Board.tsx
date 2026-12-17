import { Auction, Trade, type Send } from "./Market";
import { Deed, DeedToast } from "./Deed";
import { Mixer } from "./Mixer";
import {
  Flag,
  Hotel,
  House,
  Settings,
  BookOpen,
  ScrollText,
  Maximize2,
  Minimize2,
  Wallet,
  X,
  Radio,
  Timer,
  MapPin,
} from "lucide-react";
import { effect } from "./audio";
import { gameCues } from "./gameCues";
import { useArrest } from "./Arrest";
import { TileArt } from "./TileArt";
import type { PreviewReaction } from "./pawnReaction";
import { tracks, flatPoint } from "./layout";
import { TableView, useDisplay } from "./TableView";
import { themedTiles, localLog } from "./themeNames";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Action, Player, State, Tile } from "./shared";
import { colors, avatar, names } from "./ui";
import { tiles, config } from "./data";
import { tradable, legal, worth, redeemCost, effectText } from "./engine";
import "./board.css";
import {
  Crown,
  Dices,
  Lightbulb,
  Sparkles,
  Trophy,
  RotateCcw,
} from "lucide-react";

type Props = {
  help?: () => void;
  preview?: PreviewReaction;
  theme?: string;
  demo?: React.ReactNode;
  g: State;
  me: string;
  send: Send;
  now: number;
};
const groups = [
  "#ba7148",
  "#47bfe8",
  "#eb79bc",
  "#ff9842",
  "#fa5151",
  "#ffce26",
  "#23bd81",
  "#5a6af6",
];
const money = (amount: number) => amount.toLocaleString("vi-VN");
const tint = (player: Player) =>
  ({ "--player": colors[player.color] }) as CSSProperties;
const ownersTiles = (g: State, id: string) =>
  tiles.filter((t) => g.properties[t.id]?.owner === id);

function PlayerPanel({ p, g, me }: { p: Player; g: State; me: string }) {
  const previous = useRef(p.cash);
  const [delta, setDelta] = useState(0);
  useEffect(() => {
    setDelta(p.cash - previous.current);
    previous.current = p.cash;
    const timer = setTimeout(() => setDelta(0), 1600);
    return () => clearTimeout(timer);
  }, [p.cash]);
  return (
    <article
      className={"bp-player " + (p.id === g.turn ? "bp-active" : "")}
      style={tint(p)}
    >
      <i title={names[p.piece]}>{avatar(p)}</i>
      <div>
        <b>
          <span title={p.name}>{p.name}</span>
          {p.id === me ? " (bạn)" : ""}
        </b>
        <strong>
          {money(p.cash)} 🪙
          {delta !== 0 && (
            <em
              key={p.cash}
              style={{ color: delta > 0 ? "#14864d" : "#d04435" }}
            >
              {delta > 0 ? "+" : ""}
              {money(delta)}
            </em>
          )}
        </strong>
        <small>
          {p.rank
            ? (p.surrendered ? "Đầu hàng · #" : "Phá sản · #") + p.rank
            : ownersTiles(g, p.id).length +
              " tài sản" +
              (p.freeCards ? " · 🎟️" : "") +
              (p.jail !== null ? " · Bị giam" : "")}
        </small>
      </div>
      <small title={p.online ? "Trực tuyến" : "Mất kết nối"}>
        {p.online ? "🟢" : "📵"}
      </small>
    </article>
  );
}

function Results({ g, me, send }: Props) {
  const order = [...g.players].sort((a, b) => (a.rank ?? 1) - (b.rank ?? 1));
  return (
    <section className="bp-results">
      {Array.from({ length: 45 }, (_, i) => (
        <i
          key={i}
          style={{
            left: i * 2.2 + "%",
            background: groups[i % 8],
            animationDelay: -i * 0.37 + "s",
          }}
        />
      ))}
      <header className="champion" style={tint(order[0])}>
        <div className="champion-face">
          <Crown aria-hidden="true" />
          {avatar(order[0])}
        </div>
        <h1>{order[0].name} thắng!</h1>
        <p>Tiền đầy ví, bạn còn mấy đứa?</p>
      </header>
      <div className="rank-heading">
        <span>
          <Trophy size={17} aria-hidden="true" /> Thứ hạng
        </span>{" "}
        Tổng tài sản
      </div>
      {order.map((p, i) => (
        <article
          key={p.id}
          style={tint(p)}
          aria-current={p.id === me ? "true" : undefined}
        >
          <span className="rank-number">#{i + 1}</span>
          {avatar(p)}
          <b>
            {p.name}
            {p.id === me && <small> (bạn)</small>}
            {p.surrendered && <small> · Đầu hàng</small>}
          </b>
          <strong>{money(worth(g, p.id))} 🪙</strong>
        </article>
      ))}
      {g.host === me ? (
        <button onClick={() => send("reset")}>
          <RotateCcw aria-hidden="true" size={20} />
          Về phòng chờ để chơi lại
        </button>
      ) : (
        <p>Chờ chủ phòng mở lại phòng chờ…</p>
      )}
    </section>
  );
}

function Die({ n }: { n: number }) {
  const dots = [
    [4],
    [0, 8],
    [0, 4, 8],
    [0, 2, 6, 8],
    [0, 2, 4, 6, 8],
    [0, 2, 3, 5, 6, 8],
  ][n - 1];
  return (
    <div className="bp-die" aria-label={n + " điểm"}>
      {dots.map((i) => (
        <i
          key={i}
          style={{ gridRow: 1 + Math.floor(i / 3), gridColumn: (i % 3) + 1 }}
        />
      ))}
    </div>
  );
}

function Detail({
  theme,
  g,
  me,
  t,
  doAction,
}: {
  g: State;
  me: string;
  theme: string;
  t: Tile;
  doAction: (a: Action) => void;
}) {
  const item = g.properties[t.id];
  const owner = g.players.find((p) => p.id === item?.owner);
  const commands: [Action, string][] = [
    ["build", (item?.level === 4 ? "Xây khách sạn −" : "Xây nhà −") + t.build],
    [
      "sell",
      (item?.level === 5 ? "Bán khách sạn +" : "Bán nhà +") +
        ((t.build ?? 0) * config.salePercent) / 100,
    ],
    ["mortgage", "Thế chấp +" + t.mortgage],
    ["redeem", "Chuộc −" + (t.price ? redeemCost(t) : 0)],
  ];
  const descriptions = {
    start: "Qua hoặc dừng tại đây nhận " + config.salary + ".",
    tax: "Trả ngân hàng " + t.tax + ".",
    visit:
      "Thăm tù miễn phí. Nếu bị giam, lắc đôi, nộp 50 xu hoặc dùng thẻ ra tù.",
    park: "Đỗ miễn phí, ví được nghỉ.",
    jail: "Vào tù ngay, không lĩnh lương.",
    chance: "Rút tự động 1 lá Cơ Hội.",
    luck: "Rút tự động 1 lá Khí Vận.",
    rail: "Thuê theo số tuyến sở hữu.",
    utility: "Hệ số nhân tổng xúc xắc theo số tiện ích sở hữu.",
    land: "Thuê theo cấp nhà hoặc khách sạn.",
  };
  return (
    <>
      {t.price ? (
        <Deed g={g} t={t} theme={theme} />
      ) : (
        <>
          <TileArt theme={theme} tile={t} />
          <small>Ô {String(t.id).padStart(2, "0")}</small>
          <h2>{t.name}</h2>
          <p>{descriptions[t.kind]}</p>
        </>
      )}
      {owner?.id === me && (
        <>
          <small>
            Xây đều khi đủ nhóm sạch thế chấp. Bán hết nhà trong nhóm trước khi
            cầm.
          </small>
          <footer>
            {commands.map(
              ([a, text]) =>
                legal(g, me, a, t.id) && (
                  <button key={a} onClick={() => doAction(a)}>
                    {text}
                  </button>
                ),
            )}
          </footer>
        </>
      )}
      {t.id === g.players.find((p) => p.id === me)?.pos &&
        legal(g, me, "buy") && (
          <button onClick={() => doAction("buy")}>Mua ngay −{t.price}</button>
        )}
    </>
  );
}

export default function Board(props: Props) {
  const { g, me, send, now, theme = "dalat" } = props;
  const display = useDisplay(!!props.demo);
  const arrest = useArrest(g, display);
  const prior = useRef(g);
  useEffect(() => {
    const stepSeconds = display.reduced ? 0 : display.mode ? 0.15 : 0.075;
    for (const { cue, at } of gameCues(prior.current, g, me, stepSeconds))
      effect(cue, at);
    prior.current = g;
  }, [g, me, display.mode, display.reduced]);
  const tiles = themedTiles(theme);

  const [view, setView] = useState<
    | number
    | "surrender"
    | "assets"
    | "log"
    | "auction"
    | "trade"
    | "jail"
    | null
  >(null);
  const settings = useRef<HTMLDialogElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<{ id: string; pos: number } | null>(null);
  const [zoom, setZoom] = useState(false);
  const [dismissed, setDismissed] = useState<number>();
  const move = g.move;
  const card = g.card;
  const lastMove = useRef(move?.seq);
  useEffect(() => {
    if (view !== null) {
      settings.current?.close();
      dialog.current?.showModal();
    } else dialog.current?.close();
  }, [view]);
  useEffect(() => {
    setStep(null);
    if (!move || lastMove.current === move.seq) return;
    lastMove.current = move.seq;
    if (display.mode || display.reduced) return;
    const timers = move.path.map((pos, i) =>
      setTimeout(() => setStep({ id: move.id, pos }), 75 * i),
    );
    timers.push(setTimeout(() => setStep(null), 75 * move.path.length));
    return () => timers.forEach(clearTimeout);
  }, [move?.seq, display.mode, display.reduced]);
  useEffect(() => {
    if (!card) return;
    const timer = setTimeout(() => setDismissed(card.seq), 5200);
    return () => clearTimeout(timer);
  }, [card?.seq]);
  const negotiating = g.trade?.from === me || g.trade?.to === me;
  const auctionIndex = g.auction?.index;
  useEffect(() => {
    if (auctionIndex !== undefined && !g.players.find((p) => p.id === me)?.rank)
      setView("auction");
    else if (negotiating) setView("trade");
    else
      setView((current) =>
        current === "auction" || current === "trade" || current === "jail"
          ? null
          : current,
      );
  }, [auctionIndex, negotiating, g.turn, g.phase, me]);
  if (g.phase === "finished") return <Results {...props} />;
  const active = g.players.find((p) => p.id === g.turn)!;
  const mine = g.turn === me;
  const canSurrender = !props.demo && legal(g, me, "surrender");
  const secs = Math.max(0, Math.ceil((g.deadline - now) / 1000));
  const tile = tiles[active.pos];
  const phaseText = {
    roll: active.jail !== null ? "Lắc đôi để ra tù" : "Chờ đổ xúc xắc",
    buy: tile.name + " · " + tile.price + " 🪙",
    end: active.jail !== null ? "Đang bị giam" : "Dừng tại " + tile.name,
    debt: "Còn nợ " + g.debt?.amount + " · Bán nhà hoặc thế chấp",
    auction: "Đấu giá · " + (g.auction?.bid ?? 0) + " xu",
    lobby: "",
  };
  const action = (a: Action, label: string, secondary = false) => (
    <button
      className={secondary ? "secondary" : ""}
      disabled={!legal(g, me, a)}
      onClick={() => send(a)}
    >
      {a === "roll" && <Dices aria-hidden="true" />}
      {label}
    </button>
  );
  const tradeEnabled =
    !props.demo &&
    mine &&
    !g.trade &&
    ["roll", "end"].includes(g.phase) &&
    g.players.some((p) => p.id !== me && p.online && !p.rank) &&
    Object.entries(g.properties).some(([i, p]) => tradable(g, +i, p.owner));
  const events = g.log
    .filter(
      (entry) =>
        !entry.startsWith("Đến lượt ") && !entry.startsWith("Lượt thưởng của "),
    )
    .slice(-2)
    .reverse();
  const controls = (
    <div className="bp-controls" data-mine={mine} data-urgent={secs <= 10}>
      <div>
        <time className={secs <= 10 ? "bp-low" : ""}>
          <Timer aria-hidden size={17} />
          {secs}s
        </time>{" "}
        {phaseText[g.phase]}
      </div>
      <footer>
        {g.auction ? (
          <button onClick={() => setView("auction")}>Đấu giá</button>
        ) : negotiating ? (
          <button onClick={() => setView("trade")}>Xem đề nghị</button>
        ) : !mine ? (
          <b className="waiting-turn">Đợi {active.name}…</b>
        ) : g.phase === "roll" ? (
          <>
            {active.jail !== null && (
              <button
                className="secondary deal-link"
                onClick={() => setView("jail")}
              >
                Ra tù
              </button>
            )}
            {action("roll", "Đổ xúc xắc")}
          </>
        ) : g.phase === "buy" ? (
          <>
            {action("skip", "Bỏ qua", true)}
            {action(
              "buy",
              legal(g, me, "buy")
                ? tile.kind === "land"
                  ? "Mua đất"
                  : "Mua tài sản"
                : "Thiếu tiền",
            )}
          </>
        ) : g.phase === "debt" ? (
          <>
            <button className="secondary" onClick={() => setView("assets")}>
              Tài sản
            </button>
            {action("pay", "Trả tiền")}
          </>
        ) : (
          action("end", "Kết thúc lượt")
        )}
        {tradeEnabled && (
          <button
            className="secondary deal-link"
            onClick={() => setView("trade")}
          >
            Trao đổi
          </button>
        )}
      </footer>
    </div>
  );
  const popup = card && dismissed !== card.seq && (
    <button
      key={card.seq}
      className={"bp-card bp-" + card.value.deck}
      onClick={() => setDismissed(card.seq)}
    >
      <small>
        {card.value.deck === "luck" ? "🔮 KHÍ VẬN" : "💡 CƠ HỘI"} · ĐÓNG ×
      </small>
      <b>{card.value.title}</b>
      {card.value.text}
      <strong>{effectText(card.value.effect)}</strong>
    </button>
  );
  return (
    <main
      className={"bp-game" + (display.mode ? " three-game" : "")}
      data-theme={theme}
      data-shape={g.shape ?? "diamond"}
    >
      <section>
        {display.mode ? (
          <TableView
            preview={props.preview}
            g={g}
            tiles={tiles}
            groups={groups}
            theme={theme}
            display={display}
            view={typeof view === "number" ? view : null}
            select={setView}
            zoom={zoom}
          >
            <div className="turn-label" style={tint(active)} role="status">
              <strong>
                {mine ? "Lượt của bạn" : "Lượt của " + active.name}
              </strong>
              {g.dice.length > 0 && (
                <small>
                  <Dices size={16} /> {g.dice.join(" + ")}
                  {g.doubles ? " · Đôi ×" + g.doubles : ""}
                </small>
              )}
            </div>
            {controls}
            {popup}
            {arrest}
          </TableView>
        ) : (
          <div className="bp-scroll">
            <div
              {...display.spin.handlers}
              data-yaw={display.spin.yaw}
              className={"bp-board hex-flat" + (zoom ? " bp-zoom" : "")}
            >
              <div
                className="hex-base"
                style={{
                  clipPath: tracks[g.shape ?? "diamond"].clipPath,
                  rotate: -display.spin.yaw + "rad",
                }}
              />
              {tiles.map((t) => {
                const item = g.properties[t.id];
                const owner = g.players.find((p) => p.id === item?.owner);
                const here = g.players.filter(
                  (p) =>
                    !p.rank && (step?.id === p.id ? step.pos : p.pos) === t.id,
                );
                return (
                  <button
                    key={t.id}
                    className={
                      "bp-tile bp-" + t.kind + (owner ? " owned-plot" : "")
                    }
                    style={{
                      ...flatPoint(t.id, display.spin.yaw, g.shape),
                      ...(owner ? { "--owner": colors[owner.color] } : {}),
                      ...Object.fromEntries(
                        here.map((p, i) => ["--occupant" + i, colors[p.color]]),
                      ),
                    }}
                    onClick={() => setView(t.id)}
                    aria-label={t.name}
                    title={
                      t.name +
                      (owner ? " · Chủ đất " + owner.name : "") +
                      (here.length
                        ? " · Đang đứng " + here.map((p) => p.name).join(", ")
                        : "")
                    }
                  >
                    <span
                      key={item?.level}
                      style={{
                        background:
                          t.group === undefined
                            ? "transparent"
                            : groups[t.group],
                      }}
                    >
                      {owner && (
                        <i title={"Chủ · " + owner.name} style={tint(owner)}>
                          {avatar(owner)}
                        </i>
                      )}
                      {item?.mortgaged ? (
                        "🔒"
                      ) : item?.level ? (
                        <em className="plot-level">
                          {item.level === 5 ? <Hotel /> : <House />}
                          {item.level === 5 ? "★" : item.level}
                        </em>
                      ) : (
                        ""
                      )}
                    </span>
                    <TileArt theme={theme} tile={t} />
                    <b>{t.name}</b>
                    <small>
                      {t.price ??
                        (t.tax
                          ? "−" + t.tax
                          : t.kind === "start"
                            ? "+" + config.salary
                            : "")}
                    </small>
                    <div className="tokens">
                      {here.map((p) => (
                        <i
                          key={p.id}
                          style={tint(p)}
                          title={p.name}
                          className={p.id === g.turn ? "current-token" : ""}
                        >
                          {avatar(p)}
                        </i>
                      ))}
                    </div>
                  </button>
                );
              })}
              {arrest}
              <div className="bp-middle" style={tint(active)}>
                <div className="bp-badge">PHÒNG {g.code}</div>
                <h2>
                  {avatar(active)}{" "}
                  {mine ? "Lượt của bạn" : "Lượt của " + active.name}
                </h2>
                <small>
                  {g.doubles
                    ? "Đôi liên tiếp ×" + g.doubles
                    : "Chạm ô để xem chi tiết"}
                </small>
                <div className="bp-table">
                  <div className="bp-deck">
                    <Lightbulb aria-hidden="true" />
                    <b>CƠ HỘI</b>
                  </div>
                  <div key={move?.seq} className="bp-dice">
                    <Die n={g.dice[0] || 1} />
                    <Die n={g.dice[1] || 1} />
                  </div>
                  <div className="bp-deck">
                    <Sparkles aria-hidden="true" />
                    <b>KHÍ VẬN</b>
                  </div>
                </div>
                {controls}
                {popup}
              </div>
            </div>
          </div>
        )}
        {controls}
      </section>
      <aside className="match-rail">
        <div className="match-code">
          <MapPin size={16} /> Phòng {g.code}
          <span>{g.players.length} người</span>
        </div>
        <div className="bp-panels">
          {g.players.map((p) => (
            <PlayerPanel key={p.id} p={p} g={g} me={me} />
          ))}
        </div>
        <footer className="match-tools">
          <button onClick={() => setView("assets")}>
            <Wallet />
            Tài sản
          </button>
          <button onClick={() => setView("log")}>
            <ScrollText />
            Nhật ký
          </button>
          <button aria-pressed={zoom} onClick={() => setZoom(!zoom)}>
            {zoom ? <Minimize2 /> : <Maximize2 />}
            {zoom ? "Thu nhỏ" : "Phóng to"}
          </button>
          <button
            onClick={() => settings.current?.showModal()}
            aria-haspopup="dialog"
          >
            <Settings />
            Cài đặt
          </button>
          {canSurrender && (
            <button
              className="surrender"
              aria-haspopup="dialog"
              onClick={() => setView("surrender")}
            >
              <Flag aria-hidden />
              Đầu hàng
            </button>
          )}
        </footer>
        {display.failure && (
          <small role="alert">Không tải được 3D, đã chuyển sang 2D.</small>
        )}
        <div className="match-feed">
          <strong>
            <Radio size={17} />
            Diễn biến
          </strong>
          <div aria-live="polite" aria-atomic="true">
            {events.map((entry, i) => (
              <p key={entry + i}>{localLog(entry, tiles)}</p>
            ))}
          </div>
        </div>
        {props.demo}
      </aside>
      <dialog
        className="match-settings"
        ref={settings}
        aria-label="Cài đặt ván chơi"
        onClick={(e) => {
          if (e.target === settings.current) settings.current.close();
        }}
      >
        <div>
          <header>
            <Settings />
            Cài đặt
            <button
              aria-label="Đóng cài đặt"
              onClick={() => settings.current?.close()}
            >
              <X />
            </button>
          </header>
          {display.tools}
          <Mixer track={theme} inline />
          {props.help && (
            <button
              className="guide-open"
              onClick={() => {
                settings.current?.close();
                props.help?.();
              }}
            >
              <BookOpen size={18} />
              Cách chơi
            </button>
          )}
        </div>
      </dialog>
      <DeedToast g={g} theme={theme} reduced={display.reduced} />
      <dialog ref={dialog} onCancel={() => setView(null)} className="bp-sheet">
        <button
          className="secondary"
          aria-label="Đóng"
          onClick={() => setView(null)}
        >
          ×
        </button>
        {view === "surrender" && canSurrender ? (
          <div className="surrender-confirm">
            <h2>Đầu hàng ván này?</h2>
            <p>
              Tiền và nhà đất của bạn sẽ về ngân hàng. Bạn có thể ở lại xem
              nhưng không thể chơi tiếp trong ván này.
            </p>
            <footer>
              <button className="secondary" onClick={() => setView(null)}>
                Chơi tiếp
              </button>
              <button
                className="confirm-loss"
                onClick={() => {
                  setView(null);
                  send("surrender");
                }}
              >
                Xác nhận đầu hàng
              </button>
            </footer>
          </div>
        ) : view === "auction" && g.auction ? (
          <Auction
            key={g.auction.index}
            {...{ g, me, send, tiles, theme, secs }}
          />
        ) : view === "trade" ? (
          <Trade {...{ g, me, send, tiles, theme, secs }} />
        ) : view === "jail" ? (
          <>
            <h2>Ra tù</h2>
            <p className="jail-info">
              Bạn có {active.cash} xu và {active.freeCards ?? 0} thẻ ra tù. Sau
              khi trả tiền hoặc dùng thẻ, bạn vẫn được đổ xúc xắc.
            </p>
            <footer>
              {(["bail", "useCard"] as const).map((a) => (
                <button
                  key={a}
                  disabled={!legal(g, me, a)}
                  onClick={() => {
                    send(a);
                    setView(null);
                  }}
                >
                  {a === "bail" ? "Nộp 50 xu" : "Dùng thẻ"}
                </button>
              ))}
            </footer>
            <p>Hoặc đóng bảng và thử lắc đôi miễn phí.</p>
          </>
        ) : typeof view === "number" ? (
          <Detail
            theme={theme}
            g={g}
            me={me}
            t={tiles[view]}
            doAction={(a) => {
              send(a, view);
              setView(null);
            }}
          />
        ) : view === "log" ? (
          <>
            <h2>Nhật ký</h2>
            {g.log
              .slice()
              .reverse()
              .map((entry, i) => (
                <p key={i}>{localLog(entry, tiles)}</p>
              ))}
          </>
        ) : view === "assets" ? (
          <>
            <h2>Tài sản</h2>
            <small>Chọn một tài sản để quản lý.</small>
            {g.players.map((p) => (
              <section key={p.id}>
                <h3>
                  {avatar(p)} {p.name} · {money(worth(g, p.id))} 🪙
                </h3>
                {ownersTiles(g, p.id).map((t) => (
                  <button
                    className="secondary"
                    key={t.id}
                    onClick={() => setView(t.id)}
                  >
                    {tiles[t.id].name}{" "}
                    {g.properties[t.id].mortgaged
                      ? "🔒"
                      : t.build
                        ? g.properties[t.id].level === 5
                          ? "🏨 Khách sạn"
                          : "🏠 " + g.properties[t.id].level
                        : ""}
                  </button>
                ))}
              </section>
            ))}
          </>
        ) : null}
      </dialog>
    </main>
  );
}
