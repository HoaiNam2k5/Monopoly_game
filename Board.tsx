import { AwardsBackdrop } from "./AwardsBackdrop";
import { throwables } from "./shared";
import { LogOut } from "lucide-react";
import { EventCard, DeckEmblem } from "./EventCard";
import { AwardFireworks } from "./AwardFireworks";
import { Podium } from "./Podium";
import "./arena.css";
import { VehicleIcon } from "./VehicleIcon";
import { stepMs } from "./useBoardMotion";
import "./companions.css";
import StreetTrack, { plotDetails } from "./StreetTrack";
import { MatchOpening, useOpening, openingStyle } from "./MatchOpening";
import { vnd as money } from "./currency";
import { assetBase } from "./assetBase";
import { Trade, type Send } from "./Market";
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
  Plus,
  Minus,
  Scan,
  Wallet,
  X,
  Radio,
  Timer,
  MapPin,
  Menu,
} from "lucide-react";
import { effect, announceDice, stopVoice } from "./audio";
import { gameCues } from "./gameCues";
import { useArrest } from "./Arrest";
import { TileArt } from "./TileArt";
import type { PreviewReaction } from "./pawnReaction";
import { tracks, rotate, viewerSeats } from "./layout";
import { boardSpan, groups, paintBoard } from "./boardPaint";
import { flatScale, plotLayout } from "./plotLayout";
import "./plots.css";
import { TableView, useDisplay } from "./TableView";
import { themedTiles, localLog } from "./themeNames";
import {
  useEffect,
  useRef,
  useState,
  useMemo,
  type CSSProperties,
} from "react";
import type { Action, Player, State, Tile } from "./shared";
import { colors, avatar, names, diceStyles, diceSkin } from "./ui";
import { tiles, config } from "./data";
import { tradable, legal, worth, redeemCost } from "./engine";
import "./board.css";
import "./streets.css";
import { Crown, Dices, Trophy, RotateCcw } from "lucide-react";

type Props = {
  fromLobby?: boolean;
  chat?: React.ReactNode;
  toss?: (target: string, text: string) => void;
  help?: () => void;
  preview?: PreviewReaction;
  theme?: string;
  demo?: React.ReactNode;
  g: State;
  me: string;
  send: Send;
  now: number;
};
function FlatSurface({
  theme,
  shape,
  yaw,
}: {
  theme: string;
  shape: State["shape"];
  yaw: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const surface = paintBoard(theme, shape ?? "diamond", 1536);
    const ctx = ref.current!.getContext("2d")!;
    ctx.clearRect(0, 0, surface.width, surface.height);
    ctx.drawImage(surface, 0, 0);
  }, [theme, shape]);
  return (
    <canvas
      aria-hidden="true"
      ref={ref}
      className="flat-surface"
      width={1536}
      height={1536}
      style={{
        width: boardSpan * flatScale(shape, yaw) + "%",
        rotate: -yaw + "rad",
      }}
    />
  );
}
const tint = (player: Player) =>
  ({ "--player": colors[player.color] }) as CSSProperties;
const ownersTiles = (g: State, id: string) =>
  tiles.filter((t) => g.properties[t.id]?.owner === id);

function PlayerPanel({
  p,
  g,
  me,
  flat,
  seat,
  inspect,
}: {
  inspect: () => void;
  p: Player;
  g: State;
  me: string;
  flat: boolean;
  seat: number;
}) {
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
      data-seat={seat}
      data-player={p.id}
      data-self={p.id === me}
      data-out={!!p.rank}
      style={tint(p)}
    >
      {g.shape === "rectangle" && (
        <span className="hero-glints" aria-hidden="true">
          <span>✦</span>
          <span>✧</span>
          {p.id === g.turn && <span>♥</span>}
        </span>
      )}
      {flat && (
        <i title={names[p.piece]}>
          {avatar(p)}
          <span className="hero-ride">
            <VehicleIcon ship={p.look?.ship} />
          </span>
        </i>
      )}
      <div>
        <b>
          <span title={p.name}>{p.name}</span>
          {p.id === me ? " (bạn)" : ""}
        </b>
        <strong>
          {money(p.cash)}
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
      {p.id !== me && (
        <button
          type="button"
          className="inspect-rival"
          aria-label={"Xem thông tin " + p.name}
          aria-haspopup="dialog"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={inspect}
        />
      )}
    </article>
  );
}

function Results({ g, me, send, three }: Props & { three: boolean }) {
  const order = [...g.players].sort((a, b) => (a.rank ?? 1) - (b.rank ?? 1));
  return (
    <>
      <AwardsBackdrop />
      <AwardFireworks />
      <section className="bp-results awards">
        <div className="award-confetti" aria-hidden>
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
        </div>
        <header className="champion" style={tint(order[0])}>
          <Crown aria-hidden="true" size={38} fill="#ffe249" />
          <h1>{order[0].name} thắng!</h1>
          <p>
            {g.timedOut
              ? "Hết giờ · Xếp hạng theo tổng tài sản"
              : "Tiền đầy ví, bạn còn mấy đứa?"}
          </p>
        </header>
        <Podium order={order} three={three} />
        <div className="award-sheet">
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
              <strong>{money(worth(g, p.id))}</strong>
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
          <button
            className="award-exit secondary"
            onClick={() => send("leave")}
          >
            <LogOut size={18} />
            Thoát về phòng thử đồ
          </button>
        </div>
      </section>
    </>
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
    [
      "build",
      (item?.level === 4 ? "Xây khách sạn −" : "Xây nhà −") +
        money(t.build ?? 0),
    ],
    [
      "sell",
      (item?.level === 5 ? "Bán khách sạn +" : "Bán nhà +") +
        money(((t.build ?? 0) * config.salePercent) / 100),
    ],
    ["mortgage", "Thế chấp +" + money(t.mortgage ?? 0)],
    ["redeem", "Chuộc −" + money(t.price ? redeemCost(t) : 0)],
  ];
  const descriptions = {
    start: "Qua hoặc dừng tại đây nhận " + money(config.salary) + ".",
    tax: "Trả ngân hàng " + money(t.tax ?? 0) + ".",
    visit:
      "Thăm tù miễn phí. Nếu bị giam, lắc đôi, nộp 50.000 ₫ hoặc dùng thẻ ra tù.",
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
            Mỗi lần dừng lại trên đất của mình, bạn được xây một cấp. Bán hết nhà trên ô trước khi thế chấp.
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
          <button onClick={() => doAction("buy")}>
            Mua ngay −{money(t.price!)}
          </button>
        )}
    </>
  );
}

function MapFilm({
  theme,
  environment,
}: {
  theme: string;
  environment: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const source = assetBase + "/film/maps/" + theme;
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const sync = () => {
      if (document.hidden || !environment) video.pause();
      else
        void video.play().catch(() => {
          // The poster stays visible when autoplay is blocked.
        });
    };
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      video.pause();
    };
  }, [environment]);
  return (
    <video
      aria-hidden="true"
      ref={ref}
      className="map-film"
      muted
      playsInline
      loop
      disablePictureInPicture
      poster={source + ".jpg"}
      src={source + ".mp4"}
      preload={environment ? "auto" : "none"}
    />
  );
}

export default function Board(props: Props) {
  const { g, me, send, now, theme = "dalat" } = props;
  const opening = useOpening(g, now, !!props.fromLobby);
  const clockNow = Math.max(now, g.openingEndsAt ?? 0);
  const left = Math.max(
    0,
    Math.ceil(((g.endsAt ?? clockNow) - clockNow) / 1000),
  );
  const display = useDisplay(g, !!props.demo);
  const arrest = useArrest(g, display);
  const prior = useRef(g);
  useEffect(() => stopVoice, []);
  useEffect(() => {
    const stepSeconds = display.reduced ? 0 : stepMs / 1000;
    for (const { cue, at } of gameCues(prior.current, g, me, stepSeconds)) {
      effect(cue, at);
      if (cue === "dice" && g.phase !== "finished") void announceDice(g.dice);
    }
    if (g.phase === "finished" || g.phase === "lobby") stopVoice();
    prior.current = g;
  }, [g, me, display.mode, display.reduced]);
  const tiles = themedTiles(theme);

  const [view, setView] = useState<
    | number
    | { rival: string }
    | "surrender"
    | "assets"
    | "log"
    | "trade"
    | "jail"
    | null
  >(null);
  const rival =
    view && typeof view === "object"
      ? g.players.find((x) => x.id === view.rival)
      : undefined;
  const menu = useRef<HTMLDialogElement>(null);
  const settings = useRef<HTMLDialogElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const { spin, trip, following } = display;
  const zoom = spin.scale > 1;
  const compact = zoom || following;
  const streets = g.shape === "rectangle";

  const skin = diceSkin(g);
  const plots = useMemo(
    () =>
      display.mode || g.shape === "rectangle"
        ? []
        : plotLayout(g.shape, display.spin.yaw, undefined, g.players),
    [g.shape, display.mode, display.spin.yaw, g.players],
  );
  const laneScale = flatScale(g.shape, display.spin.yaw);
  const lane = display.mode
    ? []
    : tracks[g.shape ?? "diamond"].anchors.map((a) => {
        const p = rotate(a, display.spin.yaw);
        return [50 + p.x * laneScale, 50 + p.z * laneScale];
      });

  useEffect(() => {
    if (view !== null) {
      menu.current?.close();
      settings.current?.close();
      dialog.current?.showModal();
    } else dialog.current?.close();
  }, [view]);

  const negotiating = g.trade?.from === me || g.trade?.to === me;
  useEffect(() => {
    if (negotiating) setView("trade");
    else
      setView((current) =>
        current === "trade" || current === "jail" ? null : current,
      );
  }, [negotiating, g.turn, g.phase]);
  if (g.phase === "finished")
    return <Results {...props} three={display.mode && !display.failure} />;
  const active = g.players.find((p) => p.id === g.turn)!;
  const mine = g.turn === me;
  const canSurrender = !props.demo && legal(g, me, "surrender");
  const secs = Math.max(
    0,
    Math.ceil((g.deadline - (g.move || g.dice.length ? now : clockNow)) / 1000),
  );
  const tile = tiles[active.pos];
  const phaseText = {
    roll: active.jail !== null ? "Lắc đôi để ra tù" : "Chờ đổ xúc xắc",
    buy: tile.name + " · " + money(tile.price ?? 0),
    end: active.jail !== null ? "Đang bị giam" : "Dừng tại " + tile.name,
    debt: "Còn nợ " + money(g.debt?.amount ?? 0) + " · Bán nhà hoặc thế chấp",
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
    .slice(-1)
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
        {g.players.find((x) => x.id === me)?.rank && !props.demo ? (
          <button className="leave-match" onClick={() => send("leave")}>
            <LogOut size={16} />
            Thoát ván
          </button>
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
          <>
            {legal(g, me, "build", tile.id) && (
              <button onClick={() => send("build", tile.id)}>
                {g.properties[tile.id].level === 4 ? "Xây khách sạn" : "Xây nhà"} · {money(tile.build!)}
              </button>
            )}
            {action("end", "Kết thúc lượt", legal(g, me, "build", tile.id))}
          </>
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
  const seats = viewerSeats(g.players, props.demo ? g.players[0].id : me);
  const arena = (
    <>
      <svg
        className="arena-floor"
        viewBox="0 0 1000 700"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="runway" x2="0" y2="1">
            <stop stopColor="var(--ramp)" />
            <stop offset="1" stopColor="var(--rim)" />
          </linearGradient>
          <radialGradient id="podium">
            <stop stopColor="var(--rim)" />
            <stop offset=".94" stopColor="var(--rim)" />
            <stop offset="1" stopColor="var(--ramp)" />
          </radialGradient>
        </defs>
        <g stroke="#fff6dc" strokeWidth="3" fill="url(#runway)">
          <path d="M-640 -342L1640 888V1060L-640 -170Z" />
          <path d="M1640 -342L-640 888V1060L1640 -170Z" />
          <ellipse
            cx="500"
            cy="372"
            rx="488"
            ry="285"
            fill="var(--skirt)"
            stroke="none"
          />
          <ellipse cx="500" cy="354" rx="488" ry="285" fill="url(#podium)" />
          <ellipse
            cx="500"
            cy="354"
            rx="478"
            ry="276"
            fill="none"
            strokeOpacity=".55"
          />
        </g>
      </svg>
      <div className="corner-cast">
        {g.players.map((p, i) => (
          <PlayerPanel
            inspect={() => setView({ rival: p.id })}
            seat={seats[i]}
            flat={!display.mode || compact}
            key={p.id}
            p={p}
            g={g}
            me={me}
          />
        ))}
      </div>
    </>
  );
  return (
    <main
      className={"bp-game" + (display.mode ? " three-game" : "")}
      data-opening={opening.start !== null || undefined}
      style={opening.start !== null ? openingStyle(g) : undefined}
      data-zoom={spin.scale}
      data-following={following || undefined}
      data-compact={compact || undefined}
      data-companions={(streets && !compact) || undefined}
      data-theme={theme}
      data-shape={g.shape ?? "diamond"}
    >
      <MapFilm key={theme} theme={theme} environment={display.environment} />
      <dialog
        className="arena-menu"
        ref={menu}
        aria-label="Menu ván chơi"
        onClick={(e) => {
          if (e.target === e.currentTarget) menu.current?.close();
        }}
      >
        <div className="menu-content">
          <header>
            <div className="match-code">
              <MapPin size={16} /> Phòng {g.code}
            </div>
            {g.endsAt && (
              <div className="club-info" role="timer">
                Còn {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
              </div>
            )}

            <button
              className="menu-dismiss"
              aria-label="Đóng menu"
              onClick={() => menu.current?.close()}
            >
              <X size={19} />
            </button>
          </header>
          <div
            className="match-tools"
            onClickCapture={(e) => {
              if (
                e.currentTarget.contains(e.target as Node) &&
                (e.target as Element).closest("button")
              )
                menu.current?.close();
            }}
          >
            <button onClick={() => setView("assets")}>
              <Wallet />
              Tài sản
            </button>
            <button onClick={() => setView("log")}>
              <ScrollText />
              Nhật ký
            </button>
            <button
              aria-pressed={zoom}
              onClick={() => spin.focus(zoom ? 1 / spin.scale : 1.55)}
            >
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
          </div>
          {display.failure && (
            <small role="alert">Không tải được 3D, đã chuyển sang 2D.</small>
          )}
          <div className="match-feed">
            <strong>
              <Radio size={17} />
              <span>Diễn biến</span>
            </strong>
            <div aria-live="polite" aria-atomic="true">
              {events.map((entry, i) => (
                <p key={entry + i}>{localLog(entry, tiles)}</p>
              ))}
            </div>
          </div>
        </div>
      </dialog>
      {opening.start !== null && (
        <MatchOpening
          g={g}
          me={me}
          theme={theme}
          start={opening.start}
          skip={opening.skip}
        />
      )}
      <section className="arena-play" inert={opening.start !== null}>
        <EventCard draw={g.card} moving={!!trip} />
        {props.chat}
        <button
          type="button"
          className="menu-toggle"
          aria-label="Mở menu ván chơi"
          aria-haspopup="dialog"
          title="Menu ván chơi"
          onClick={() => menu.current?.showModal()}
        >
          <Menu size={22} strokeWidth={2.6} />
        </button>
        <div
          className="camera-tools"
          role="group"
          aria-label="Điều khiển bàn cờ"
        >
          <button
            aria-label="Phóng to bàn cờ"
            title="Phóng to"
            disabled={spin.scale >= 3.5}
            onClick={() => spin.focus(1.28)}
          >
            <Plus />
          </button>
          <output>{Math.round(spin.scale * 100)}%</output>
          <button
            aria-label="Thu nhỏ bàn cờ"
            title="Thu nhỏ"
            disabled={!zoom}
            onClick={() => spin.focus(1 / 1.28)}
          >
            <Minus />
          </button>
          <button
            aria-label="Đặt lại bàn cờ"
            title="Về góc ban đầu"
            onClick={spin.reset}
          >
            <Scan />
          </button>
        </div>
        {display.mode ? (
          <TableView
            openingStart={opening.start}
            seats={seats}
            arena={arena}
            arrest={arrest}
            preview={props.preview}
            g={g}
            tiles={tiles}

            theme={theme}
            display={display}
            view={typeof view === "number" ? view : null}
            select={setView}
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
          </TableView>
        ) : (
          <div className="bp-scroll">
            <div
              {...display.spin.handlers}
              data-yaw={display.spin.yaw}
              className="bp-board hex-flat"
            >
              <div className="camera-frame">
                <div className="board-camera" style={spin.transform}>
                  <FlatSurface
                    theme={theme}
                    shape={g.shape}
                    yaw={display.spin.yaw}
                  />
                  {lane.map(([x, y], id) => (
                    <div
                      className="tokens lane-chips"
                      key={id}
                      style={{ left: x + "%", top: y + "%" }}
                    >
                      {g.players
                        .filter(
                          (p) =>
                            !p.rank &&
                            p.id !== display.movingId &&
                            p.pos === id,
                        )
                        .map((p) => (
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
                  ))}
                  {display.movingId &&
                    g.players
                      .filter((p) => p.id === display.movingId && !p.rank)
                      .map((p) => (
                        <div
                          className="tokens lane-chips"
                          data-runner
                          key={p.id}
                        >
                          <i
                            style={tint(p)}
                            title={p.name}
                            className="current-token"
                          >
                            {avatar(p)}
                          </i>
                        </div>
                      ))}
                  {streets ? (
                    <StreetTrack
                      movingId={display.movingId}
                      {...{ g, tiles, theme }}
                      yaw={spin.yaw}
                      select={setView}
                      selected={typeof view === "number" ? view : null}
                    />
                  ) : (
                    tiles.map((t) => {
                      const item = g.properties[t.id];
                      const owner = g.players.find((p) => p.id === item?.owner);
                      const here = g.players.filter(
                        (p) => !p.rank && p.pos === t.id,
                      );
                      return (
                        <button
                          key={t.id}
                          className={
                            "bp-tile plot-label bp-" +
                            t.kind +
                            (owner ? " owned-plot" : "") +
                            (active.pos === t.id ? " turn3" : "")
                          }
                          style={{
                            ...plots[t.id],
                            ...{ "--strip": plotDetails(t, g).tone },
                            ...(owner
                              ? { "--owner": colors[owner.color] }
                              : {}),
                            ...Object.fromEntries(
                              here.map((p, i) => [
                                "--occupant" + i,
                                colors[p.color],
                              ]),
                            ),
                          }}
                          data-kind={t.kind}
                          data-cell={t.id}
                          data-occupied={!!here.length || undefined}
                          data-long={t.name.split(" ").length > 2 || undefined}
                          data-filled={!!here.length || !!owner}
                          onClick={() => setView(t.id)}
                          aria-label={t.name}
                          title={
                            t.name +
                            (owner ? " · Chủ đất " + owner.name : "") +
                            (here.length
                              ? " · Đang đứng " +
                                here.map((p) => p.name).join(", ")
                              : "")
                          }
                        >
                          <span key={item?.level}>
                            {owner && (
                              <i
                                title={"Chủ · " + owner.name}
                                style={tint(owner)}
                              >
                                {avatar(owner)}
                              </i>
                            )}
                            {item?.mortgaged ? (
                              "🔒"
                            ) : item?.level ? (
                              <em className="plot-level">
                                {owner?.look?.house ? (
                                  <u
                                    className={
                                      "house-sample fig-" +
                                      (owner.look.house - 1)
                                    }
                                  />
                                ) : item.level === 5 ? (
                                  <Hotel />
                                ) : (
                                  <House />
                                )}
                                {item.level === 5 ? "★" : item.level}
                              </em>
                            ) : (
                              ""
                            )}
                          </span>
                          <TileArt theme={theme} tile={t} compact />
                          <strong className="tile-caption">
                            <b>{t.name}</b>
                            <small>
                              {t.price
                                ? t.price + "K"
                                : t.tax
                                  ? "−" + t.tax + "K"
                                  : t.kind === "start"
                                    ? "+" + config.salary + "K"
                                    : plotDetails(t, g).info}
                            </small>
                          </strong>
                          {spin.scale >= 1.45 && t.price && (
                            <strong className="plot-extra">
                              {plotDetails(t, g).info}
                            </strong>
                          )}
                        </button>
                      );
                    })
                  )}
                  {arrest}
                </div>
              </div>
              {arena}
              <div className="bp-middle" inert={following} style={tint(active)}>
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
                    <DeckEmblem deck="chance" />
                    <b>CƠ HỘI</b>
                  </div>
                  <div
                    key={g.move?.seq}
                    className={"bp-dice" + (skin ? " custom" : "")}
                    style={
                      {
                        "--shell": diceStyles[skin][0],
                        "--pip": diceStyles[skin][1],
                      } as CSSProperties
                    }
                  >
                    <Die n={g.dice[0] || 1} />
                    <Die n={g.dice[1] || 1} />
                  </div>
                  <div className="bp-deck">
                    <DeckEmblem deck="luck" />
                    <b>KHÍ VẬN</b>
                  </div>
                </div>
                {controls}
              </div>
            </div>
          </div>
        )}
        {controls}
      </section>
      {props.demo}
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
        {rival ? (
          <div className="rival-card" style={tint(rival)}>
            <header>
              {avatar(rival)}
              <div>
                <h2>{rival.name}</h2>
                <span>
                  {names[rival.piece]} ·{" "}
                  {rival.rank
                    ? rival.surrendered
                      ? "Đầu hàng"
                      : "Phá sản"
                    : rival.bot
                      ? "Bot"
                      : rival.online
                        ? "Trực tuyến"
                        : "Mất kết nối"}
                </span>
              </div>
            </header>
            <dl>
              <div>
                <dt>Tiền mặt</dt>
                <dd>{money(rival.cash)}</dd>
              </div>
              <div>
                <dt>Tổng tài sản</dt>
                <dd>{money(worth(g, rival.id))}</dd>
              </div>
            </dl>
            <p>
              <MapPin size={16} />
              {rival.jail !== null ? "Đang bị giam" : tiles[rival.pos].name}
            </p>
            <strong>Nhà đất · {ownersTiles(g, rival.id).length}</strong>
            <div className="rival-deeds">
              {ownersTiles(g, rival.id).map((t) => {
                const prop = g.properties[t.id]!;
                return (
                  <button key={t.id} onClick={() => setView(t.id)}>
                    {tiles[t.id].name} ·{" "}
                    {prop.mortgaged
                      ? "Thế chấp"
                      : prop.level === 5
                        ? "Khách sạn"
                        : prop.level
                          ? prop.level + " nhà"
                          : "Đất"}
                  </button>
                );
              })}
            </div>
            {props.toss && (
              <>
                <strong>Ném đồ cho {rival.name}</strong>
                <div className="rival-items">
                  {throwables.map((item) => (
                    <button
                      key={item}
                      aria-label={"Ném " + item + " cho " + rival.name}
                      onClick={() => {
                        props.toss?.(rival.id, item);
                        setView(null);
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        ) : view === "surrender" && canSurrender ? (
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
        ) : view === "trade" ? (
          <Trade {...{ g, me, send, tiles, secs }} />
        ) : view === "jail" ? (
          <>
            <h2>Ra tù</h2>
            <p className="jail-info">
              Bạn có {money(active.cash)} và {active.freeCards ?? 0} thẻ ra tù.
              Sau khi trả tiền hoặc dùng thẻ, bạn vẫn được đổ xúc xắc.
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
                  {a === "bail" ? "Nộp 50.000 ₫" : "Dùng thẻ"}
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
                  {avatar(p)} {p.name} · {money(worth(g, p.id))}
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
