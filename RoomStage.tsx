import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Bot,
  Check,
  Clock3,
  Coins,
  Crown,
  Link2,
  LogOut,
  MapPin,
  Play,
  UserRoundPlus,
  WifiOff,
  X,
} from "lucide-react";
import { canStart, type Player, type State, type Action } from "./shared";
import { avatar, colors, names } from "./ui";
import { vnd } from "./currency";
import { PreviewGuard } from "./Wardrobe";
import { VehicleIcon } from "./VehicleIcon";
import { stageSounds } from "./audio";
import "./theatre.css";

const RoomCast = lazy(() => import("./RoomCast"));
type Props = {
  g: State;
  player: Player;
  disabled: boolean;
  send: (action: Action, index?: number) => void;
  copy: () => void;
  tools: ReactNode;
  children: ReactNode;
};

const modelKey = (p: Player) =>
  [p.id, p.piece, p.look?.gender, p.look?.outfit].join("-");
function Drapes({ onReveal }: { onReveal: () => void }) {
  const [opened, setOpened] = useState(false);
  if (opened) return null;
  return (
    <div className="velvet" aria-hidden>
      <i onAnimationStart={onReveal} onAnimationEnd={() => setOpened(true)} />
      <i />
    </div>
  );
}

function Arrival({ applaud }: { applaud?: () => void }) {
  // Removing the drapes changes the stars' delay and can restart the animation.
  const welcomed = useRef(false);
  function welcome() {
    if (welcomed.current || !applaud) return;
    welcomed.current = true;
    applaud();
  }
  return (
    <div className="arrival-fx" aria-hidden>
      <span onAnimationStart={welcome}>✦</span>
      <span>✦</span>
      <span>✧</span>
      <span>✦</span>
    </div>
  );
}

function Scenery() {
  return (
    <div className="playhouse" aria-hidden>
      <div className="theatre-stars" />
      <div className="city-lights">
        {Array.from({ length: 37 }, (_, i) => (
          <i
            key={i}
            style={{
              height: 21 + ((i * 37) % 61) + "%",
              opacity: 0.42 + (i % 5) * 0.13,
            }}
          />
        ))}
      </div>
      <div className="stage-floor" />
      <div className="stage-wings">
        <i />
        <i />
      </div>
      <div className="swag">
        {Array.from({ length: 5 }, (_, i) => (
          <i key={i} />
        ))}
      </div>
      <div className="footlights" />
    </div>
  );
}

function Nameplate({
  p,
  host,
  self,
  canRemove,
  remove,
  disabled,
}: {
  p: Player;
  host: boolean;
  self: boolean;
  canRemove: boolean;
  remove: () => void;
  disabled: boolean;
}) {
  return (
    <div className="billing">
      <strong title={p.name}>
        {host && (
          <Crown className="room-crown" aria-label="Chủ phòng" size={19} />
        )}
        <span>{p.name}</span>
        {self && <em>Bạn</em>}
      </strong>
      {canRemove ? (
        <button
          type="button"
          className="dismiss-bot"
          disabled={disabled}
          aria-label={"Gỡ " + p.name}
          onClick={remove}
        >
          <X size={14} /> Gỡ bot
        </button>
      ) : (
        <small data-ready={p.ready && p.online}>
          {!p.online ? (
            <>
              <WifiOff size={14} />
              Mất kết nối
            </>
          ) : p.piece < 0 ? (
            "Đang chọn tướng"
          ) : p.ready ? (
            <>
              <Check size={15} />
              Sẵn sàng
            </>
          ) : (
            "Đang chuẩn bị"
          )}
        </small>
      )}
    </div>
  );
}

export function RoomStage({
  g,
  player,
  disabled,
  send,
  copy,
  tools,
  children,
}: Props) {
  const host = player.id === g.host;
  return (
    <Theatre
      g={g}
      me={player.id}
      mode="lobby"
      header={
        <>
          <header className="house-bar">
            <button
              className="exit-stage"
              aria-label="Rời phòng"
              onClick={() => send("leave")}
              disabled={disabled}
            >
              <LogOut size={18} />
              <span>Rời phòng</span>
            </button>
            <div className="ticket">
              <span>Mã phòng</span>
              <strong>{g.code}</strong>
              <button
                type="button"
                onClick={copy}
                aria-label="Chép link mời"
                title="Chép link mời"
              >
                <Link2 size={18} />
                <span>Chép link mời</span>
              </button>
            </div>
            <div className="house-tools">{tools}</div>
          </header>
          <section className="stage-heading">
            <h2>
              <span>Phòng chờ</span>
              <b> · {g.players.length}/4</b>
            </h2>
            <div className="show-info">
              <span className="room-map">
                <MapPin aria-hidden />
                Bàn chữ nhật · Bản đồ ngẫu nhiên
              </span>
              <span>
                <Coins aria-hidden />
                {vnd(g.capital ?? 1500)}
              </span>
              <span>
                <Clock3 aria-hidden />
                {g.minutes ? g.minutes + " phút" : "Không giới hạn"}
              </span>
            </div>
          </section>
        </>
      }
      footer={
        <footer className="stage-controls">
          <div className="stage-colors" role="group" aria-label="Màu của bạn">
            {colors.map((color, i) => (
              <button
                key={color}
                aria-label={["Xanh ngọc", "San hô", "Xanh dương", "Tím"][i]}
                title={["Xanh ngọc", "San hô", "Xanh dương", "Tím"][i]}
                aria-pressed={player.color === i}
                disabled={
                  disabled ||
                  g.players.some((p) => p.id !== player.id && p.color === i)
                }
                style={{ backgroundColor: color }}
                onClick={() => send("color", i)}
              >
                {player.color === i && <Check size={18} />}
              </button>
            ))}
          </div>
          <div className="dress-rail">{children}</div>
          <div className="go-rail">
            <button
              className="ready-stage"
              aria-pressed={player.ready}
              disabled={disabled || player.piece < 0}
              onClick={() => send("ready")}
            >
              <Check size={20} />
              {player.ready ? "Hủy sẵn sàng" : "Sẵn sàng"}
            </button>
            {host && (
              <button
                className="start-show"
                disabled={!canStart(g) || disabled}
                onClick={() => send("start")}
              >
                <Play size={19} fill="currentColor" />
                Bắt đầu
              </button>
            )}
          </div>
        </footer>
      }
      nameplate={(p, i) => (
        <Nameplate
          p={p}
          host={p.id === g.host}
          self={p.id === player.id}
          canRemove={!!p.bot && host}
          disabled={disabled}
          remove={() => send("removeBot", i)}
        />
      )}
      vacant={(i) => {
        const bot = host && i === g.players.length;
        return (
          <button
            className="empty-podium"
            type="button"
            onClick={() => (bot ? send("addBot") : copy())}
            disabled={bot && disabled}
          >
            {bot ? <Bot /> : <UserRoundPlus />}
            <span>{bot ? "Thêm bot" : "Mời bạn"}</span>
          </button>
        );
      }}
    />
  );
}
export function Theatre({
  g,
  me,
  mode,
  header,
  footer,
  nameplate,
  vacant,
}: {
  g: State;
  me: string;
  mode: "lobby" | "quick-search" | "quick-intro";
  header: ReactNode;
  footer?: ReactNode;
  nameplate?: (p: Player, i: number) => ReactNode;
  vacant?: (i: number) => ReactNode;
}) {
  const intro = mode === "quick-intro";
  const [sounds] = useState(stageSounds);
  useEffect(() => sounds.stop, [sounds]);
  const Root = intro ? "section" : "main";
  // Quick matches reuse vacant colors and shuffle turn order at kickoff.
  const seats =
    mode === "lobby"
      ? g.players
      : colors.map((_, i) => g.players.find((p) => p.color === i));
  const initial = useRef(new Set(g.players.map((p) => p.id)));
  const [flat, setFlat] = useState(
    () => localStorage.viewMode === "2d" || !window.WebGL2RenderingContext,
  );
  const [rendered, mark] = useState<Record<string, string>>({});
  const [lit, light] = useState(false);
  const ready = useCallback(
    (p: Player) => mark((old) => ({ ...old, [p.id]: modelKey(p) })),
    [],
  );
  const fallback = useCallback(() => setFlat(true), []);
  const prepared =
    flat ||
    g.players.every(
      (p) =>
        p.piece < 0 ||
        !initial.current.has(p.id) ||
        rendered[p.id] === modelKey(p),
    );
  useEffect(() => {
    if (lit || !prepared) return;
    const id = setTimeout(() => light(true), 120);
    return () => clearTimeout(id);
  }, [lit, prepared]);
  const pending =
    !flat &&
    g.players.some((p) => p.piece >= 0 && rendered[p.id] !== modelKey(p));
  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(
      fallback,
      mode === "lobby" ? 6000 : intro ? 900 : 2200,
    );
    return () => clearTimeout(id);
  }, [pending, fallback, mode, intro]);
  return (
    <Root
      aria-label={mode === "quick-search" ? "Ghép nhanh" : undefined}
      className={"theatre " + mode}
      data-lit={lit}
      data-world={g.world}
      data-mode={flat ? "2d" : "3d"}
    >
      <Scenery />
      {header}
      <section className="stage-window" aria-label="Người chơi">
        <div className="stage-seats">
          {[0, 1, 2, 3].map((i) => {
            const p = seats[i];

            const here = p && p.piece >= 0;
            return (
              <article
                className="stage-place"
                key={p?.id ?? "free" + i}
                style={
                  {
                    "--hue": p ? colors[p.color] : "#b29ce5",
                    "--stagger": i * 0.115 + "s",
                  } as CSSProperties
                }
                data-self={p && p.id === me}
                data-piece={p?.piece}
                data-outfit={
                  p &&
                  (p.look?.gender ?? "default") + "-" + (p.look?.outfit ?? 0)
                }
                data-portrait={!!p?.face || undefined}
                data-arrived={
                  !!p && (!here || flat || rendered[p.id] === modelKey(p))
                }
                data-offline={(p && !p.online) || undefined}
              >
                <div className="spot" aria-hidden />
                <div className="plinth" aria-hidden>
                  <i />
                </div>
                {p ? (
                  <>
                    {here && flat && (
                      <div className="flat-performer">
                        {avatar(p)}
                        <VehicleIcon ship={p.look?.ship} />
                      </div>
                    )}
                    <Arrival applaud={here ? sounds.applause : undefined} />
                    {here && (
                      <span className="actor-description">
                        {names[p.piece]}
                      </span>
                    )}
                    {nameplate ? (
                      nameplate(p, i)
                    ) : (
                      <div className="billing">
                        <strong title={p.name}>
                          <span>{p.name}</span>
                          {p.id === me && <em>Bạn</em>}
                        </strong>
                        <small data-ready="true">
                          {p.bot ? "Bot" : "Đã vào"}
                        </small>
                      </div>
                    )}
                    {(intro || !initial.current.has(p.id)) && (
                      <Drapes onReveal={sounds.curtain} />
                    )}
                  </>
                ) : (
                  <>
                    {vacant ? (
                      vacant(i)
                    ) : (
                      <div className="empty-podium">
                        <UserRoundPlus aria-hidden />
                        <span>Đang tìm…</span>
                      </div>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
        {!flat && (
          <PreviewGuard fallback={fallback}>
            <Suspense fallback={null}>
              <RoomCast players={seats} ready={ready} fail={fallback} />
            </Suspense>
          </PreviewGuard>
        )}
      </section>
      {!intro && (
        <div className="curtain-call">
          <Drapes onReveal={sounds.curtain} />
        </div>
      )}
      {footer}
    </Root>
  );
}
