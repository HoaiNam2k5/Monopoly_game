import { Wardrobe } from "./Wardrobe";
import { vnd } from "./currency";
import { AlbumProvider } from "./Album";
import { SkyCover } from "./SkyCover";
import { Chat, Standings } from "./Club";
import { canStart, stakes, limits, type ChatLine } from "./shared";
import { assetBase } from "./assetBase";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef, useMemo } from "react";
import { io } from "socket.io-client";
import {
  Bot,
  BookOpen,
  Plus,
  LogIn,
  LogOut,
  UsersRound,
  Link2,
  Check,
  X,
  ArrowLeft,
  Dices,
  Crown,
} from "lucide-react";
import "@fontsource-variable/nunito";
import "./site.css";
import "./comic.css";
import "./world.css";
import Board from "./Board";
import { tracks } from "./layout";
import { boardShapes, type BoardShape, worlds } from "./shared";
import rules from "./RULES.md?raw";
import { FacePicker, faceUrl } from "./FacePicker";
import { colors, avatar, names } from "./ui";
import { Account, Characters, accountApi } from "./Account";
import type { State, Reply, Action, Command } from "./shared";
const socket = io(import.meta.env.VITE_SERVER_URL || location.origin, {
  autoConnect: false,
  withCredentials: true,
});
const room = () =>
  new URLSearchParams(location.search).get("phong")?.trim().toUpperCase() || "";
import { Mixer } from "./Mixer";
import { sound } from "./audio";
function App() {
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [capital, setCapital] = useState(1500),
    [minutes, setMinutes] = useState(0);
  const [faces, setFaces] = useState<Record<string, string>>({});
  const [state, set] = useState<State>(),
    [me, identify] = useState(""),
    [nick, name] = useState<string | null | undefined>(undefined),
    [code, change] = useState(room),
    [joining, join] = useState(!!room()),
    [message, tell] = useState(""),
    [online, connect] = useState(false),
    [busy, lock] = useState(false),
    [now, tick] = useState(Date.now()),
    [replaced, replace] = useState(false);
  const g = useMemo(
    () =>
      state && {
        ...state,
        players: state.players.map((p) => ({ ...p, face: faces[p.id] })),
      },
    [state, faces],
  );
  function updateFace(face?: string) {
    if (!socket.connected || busy || replaced)
      return tell("Chưa thể đổi ảnh. Thử lại nhé.");
    lock(true);
    socket
      .timeout(8000)
      .emit("face", { face: face ?? null }, (err: Error, r: Reply) => {
        lock(false);
        if (err || r.error) tell(r?.error || "Chưa đổi được ảnh.");
      });
  }
  const offset = useRef(0),
    help = useRef<HTMLDialogElement>(null);
  function sync(state: State, time: number) {
    offset.current = time - Date.now();
    tick(time);
    set((prev) =>
      prev && prev.code === state.code && prev.version > state.version
        ? prev
        : state,
    );
  }
  function seat(key: string) {
    return "seat-" + nick + "-" + key;
  }
  function signOut() {
    set(undefined);
    identify("");
    name(null);
    setFaces({});
    setLines([]);
    lock(false);
    replace(false);
  }
  async function logout() {
    lock(true);
    try {
      await accountApi("logout", {});
      signOut();
    } catch (err) {
      tell((err as Error).message);
    } finally {
      lock(false);
    }
  }
  function enter(code?: string, token?: string) {
    if (busy) return;
    if (!socket.connected) return tell("Đang kết nối lại…");
    lock(true);
    socket.timeout(8000).emit(
      "enter",
      {
        code,
        token,
        expectedName: nick,
        shape: code ? undefined : shape,
        capital: code ? undefined : capital,
        minutes: code ? undefined : minutes,
        world: code ? undefined : preferred.id,
      },
      (err: Error, r: Reply) => {
        lock(false);
        if (err) return tell("Chưa nhận được phản hồi. Hãy tải lại trang.");
        if (r.authRequired) {
          signOut();
          return tell(r.error!);
        }
        if (!r.state || !r.me) {
          if (token) {
            set(undefined);
            identify("");
            join(true);
            change(code!);
            if (r.invalidSession) {
              localStorage.removeItem(seat(code!));
              localStorage.removeItem("seat-" + code);
            }
          }
          return tell(r.error || "Chưa vào được phòng.");
        }
        const key = r.state.code;
        localStorage.setItem(seat(key), r.token || token!);
        localStorage.removeItem("seat-" + key);
        history.replaceState(null, "", "?phong=" + key);
        identify(r.me);
        sync(r.state, r.now!);
        tell("");
      },
    );
  }
  function send(
    action: Action,
    index?: number,
    details?: Pick<Command, "offer" | "amount" | "look">,
  ) {
    if (!g || busy || !socket.connected || replaced) return;
    lock(true);
    socket.timeout(8000).emit(
      "command",
      {
        action,
        index,
        ...details,
        version: g.version,
        id: Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-"),
      },
      (err: Error, r: Reply) => {
        lock(false);
        if (err)
          return tell("Chưa nhận được phản hồi. Hãy tải lại để đồng bộ.");
        if (r.authRequired) {
          signOut();
          return tell(r.error!);
        }
        if (r.error) return tell(r.error);
        if (action === "leave") {
          localStorage.removeItem(seat(g.code));
          home();
          setFaces({});
          set(undefined);
          identify("");
          return;
        }
        if (r.state) sync(r.state, r.now!);
      },
    );
  }
  function home() {
    history.replaceState(null, "", location.pathname);
    change("");
    join(false);
  }
  useEffect(() => {
    accountApi("me")
      .then(name)
      .catch((err) => {
        name(null);
        tell(err.message);
      });
  }, []);
  useEffect(() => {
    if (!nick) return;
    socket
      .on("connect", async () => {
        const connection = socket.id;
        try {
          const current = await accountApi("me");
          if (!socket.connected || socket.id !== connection) return;
          if (current !== nick) {
            signOut();
            name(current);
            tell(
              "Tài khoản đã thay đổi. Ghế cũ vẫn được giữ trong thời gian chờ.",
            );
            return;
          }
        } catch {
          if (socket.connected && socket.id === connection) {
            signOut();
            tell("Chưa kiểm tra được tài khoản. Hãy tải lại trang.");
          }
          return;
        }
        connect(true);
        const key = room(),
          token =
            localStorage.getItem(seat(key)) ??
            localStorage.getItem("seat-" + key);
        if (key && token) enter(key, token);
      })
      .on("disconnect", () => connect(false))
      .on("authRequired", signOut)
      .on("state", sync)
      .on("chatHistory", setLines)
      .on("chatLine", (_code: string, line: ChatLine) =>
        setLines((old) => [...old.slice(-39), line]),
      )
      .on("faces", (photos: Record<string, string>) => {
        setFaces(
          Object.fromEntries(
            Object.entries(photos).map(([id, pixels]) => [id, faceUrl(pixels)]),
          ),
        );
      })
      .on("replaced", () => {
        replace(true);
        socket.disconnect();
      });
    socket.connect();
    const timer = setInterval(() => tick(Date.now() + offset.current), 300);
    return () => {
      clearInterval(timer);
      socket.removeAllListeners();
      socket.disconnect();
      connect(false);
    };
  }, [nick]);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => tell(""), 4200);
      return () => clearTimeout(t);
    }
  }, [message]);
  useEffect(() => {
    if (g?.turn === me && me) sound(880);
  }, [g?.turn, g?.deadline, me]);
  const player = g?.players.find((p) => p.id === me);
  const waiting = !g || g.phase === "lobby";
  // A restored session should open directly on the current board.
  const [lobbyCode, rememberLobby] = useState<string>();
  useEffect(() => {
    if (waiting) rememberLobby(g?.code);
  }, [waiting, g?.code]);
  const [shape, setShape] = useState<BoardShape>("diamond");
  const [preferred, setWorld] = useState(
    () => worlds.find((w) => w.id === localStorage.world) ?? worlds[0],
  );
  const currentShape = g ? (g.shape ?? "diamond") : shape;
  const previewSuffix = currentShape === "diamond" ? "" : "-" + currentShape;
  const world = g
    ? (worlds.find((w) => w.id === g.world) ?? worlds[0])
    : preferred;
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      tell("Đã sao chép liên kết mời!");
    } catch {
      window.prompt("Sao chép liên kết này để mời bạn", location.href);
    }
  }
  return (
    <div
      className={waiting ? "welcome" : "playing"}
      style={
        {
          "--tone": world.tone,
          "--landscape":
            'url("' + assetBase + "/vistas/" + world.id + '.webp")',
        } as React.CSSProperties
      }
      onClick={(e) => {
        if ((e.target as Element).closest("button")) sound();
      }}
    >
      {waiting && <SkyCover theme={world.id} />}
      {g?.phase === "finished" && (
        <div className="scene comic-scene" aria-hidden>
          <div className="hills" />
          <i />
          <i />
          <i />
        </div>
      )}
      {(waiting || g?.phase === "finished") && (
        <header className="top">
          <div className="brand">
            <Dices size={27} />
            {!waiting ? (
              <strong>
                Tỷ Phú <br />
                <span>Gay</span>
              </strong>
            ) : (
              <>
                <UsersRound size={19} />{" "}
                {g ? "2–4 ghế" : "Chơi với bot hoặc bạn bè"}
              </>
            )}
          </div>

          <button
            aria-label="Cách chơi"
            className="secondary help"
            onClick={() => help.current?.showModal()}
          >
            <BookOpen size={19} /> <span>Cách chơi</span>
          </button>
          <Mixer track={waiting ? "lobby" : ""} />
        </header>
      )}
      {!g ? (
        <main className={nick ? "landing signed" : "landing"}>
          <section className="comic-title">
            <GameLogo />
            <p>
              {nick
                ? "Vào phòng, chọn mặt, thu tiền thuê!"
                : "Tiền thì ảo, tình bạn mất là thật."}
            </p>
          </section>
          {nick === undefined ? (
            <div role="status">Đang tải…</div>
          ) : !nick ? (
            <Account signedIn={name} invite={room()} />
          ) : (
            <form
              className="paper selection"
              onSubmit={(e) => {
                e.preventDefault();
                if (joining && !code) return tell("Hãy nhập mã phòng.");
                enter(
                  joining ? code : undefined,
                  localStorage.getItem(seat(code!)) || undefined,
                );
              }}
            >
              <div className="identity">
                <strong>{nick}</strong>
                <Standings socket={socket} />
                <button type="button" disabled={busy} onClick={logout}>
                  <LogOut size={16} /> Đăng xuất
                </button>
              </div>
              <div className="pick-title">
                {joining ? "Tham gia bằng mã" : "Mở phòng mới"}
              </div>
              <small className="room-hint">
                Bạn sẽ chọn nhân vật trong phòng chờ.
              </small>
              {!joining && (
                <>
                  <fieldset className="map-choice">
                    <legend>Chọn bản đồ</legend>
                    {worlds.map((w) => (
                      <button
                        type="button"
                        key={w.id}
                        aria-pressed={preferred.id === w.id}
                        onClick={() => {
                          setWorld(w);
                          localStorage.world = w.id;
                        }}
                      >
                        <img
                          src={
                            assetBase +
                            "/preview/" +
                            w.id +
                            previewSuffix +
                            ".jpg"
                          }
                          alt=""
                        />
                        <span>{w.name}</span>
                        {preferred.id === w.id && (
                          <Check size={16} aria-hidden />
                        )}
                      </button>
                    ))}
                  </fieldset>
                  <fieldset className="shape-choice">
                    <legend>Kiểu bàn</legend>
                    {(Object.keys(boardShapes) as BoardShape[]).map((id) => (
                      <button
                        type="button"
                        key={id}
                        aria-pressed={id === shape}
                        onClick={() => setShape(id)}
                      >
                        <i
                          aria-hidden
                          style={{ clipPath: tracks[id].clipPath }}
                        />
                        {boardShapes[id]}
                      </button>
                    ))}
                  </fieldset>
                  <div className="club-options">
                    <div>
                      Vốn mỗi người
                      <select
                        aria-label="Vốn mỗi người"
                        value={capital}
                        onChange={(e) => setCapital(Number(e.target.value))}
                      >
                        {stakes.map((n) => (
                          <option key={n} value={n}>
                            {vnd(n)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      Thời gian ván
                      <select
                        aria-label="Thời gian ván"
                        value={minutes}
                        onChange={(e) => setMinutes(Number(e.target.value))}
                      >
                        {limits.map((n) => (
                          <option key={n} value={n}>
                            {n ? n + " phút" : "Không giới hạn"}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}
              {joining && (
                <label>
                  Mã phòng
                  <div>
                    <Dices />
                    <input
                      required
                      autoCapitalize="characters"
                      placeholder="Nhập mã phòng"
                      maxLength={10}
                      value={code}
                      onChange={(e) => {
                        change(e.target.value.trim().toUpperCase());
                      }}
                    />
                  </div>
                </label>
              )}
              <button disabled={busy || !online}>
                {joining ? (
                  <>
                    <LogIn /> Vào phòng
                  </>
                ) : (
                  <>
                    <Plus /> Tạo phòng
                  </>
                )}
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => (joining ? home() : join(true))}
              >
                {joining ? (
                  <>
                    <ArrowLeft /> Quay lại
                  </>
                ) : (
                  <>
                    <LogIn /> Vào phòng
                  </>
                )}
              </button>
            </form>
          )}
        </main>
      ) : g.phase === "lobby" && player ? (
        <main className="comic-room">
          <section className="comic-title">
            <GameLogo />
          </section>
          <div className="lobby paper">
            <div className="invite">
              <div>
                Mã phòng<strong>{g.code}</strong>
              </div>
              <button className="secondary" onClick={copy}>
                <Link2 /> Chép link mời
              </button>
            </div>
            <h2>Phòng chờ · {g.players.length}/4</h2>
            <div className="room-map">
              <img
                src={
                  assetBase + "/preview/" + world.id + previewSuffix + ".jpg"
                }
                alt=""
              />
              {world.name} · {boardShapes[currentShape]}
            </div>
            <div className="club-info">
              <span>
                {vnd(g.capital ?? 1500)} ·{" "}
                {g.minutes ? g.minutes + " phút" : "Không giới hạn"}
              </span>
              <Chat socket={socket} me={me} lines={lines} />
            </div>
            <div className="seats">
              {[0, 1, 2, 3].map((i) => {
                const p = g.players[i];
                return p ? (
                  <div
                    key={p.id}
                    style={{
                      borderColor: "var(--ink)",
                      background: colors[p.color] + "14",
                    }}
                  >
                    <b style={{ background: colors[p.color] }}>
                      {p.piece < 0 ? "?" : avatar(p)}
                    </b>
                    <strong>
                      {p.id === g.host && <Crown size={15} />} {p.name}
                      {p.id === me ? " (bạn)" : ""}
                    </strong>
                    {p.bot && me === g.host ? (
                      <button
                        className="bot-seat remove"
                        aria-label={"Gỡ " + p.name}
                        onClick={() => send("removeBot", i)}
                      >
                        <X size={14} /> Gỡ bot
                      </button>
                    ) : (
                      <small data-ready={p.ready && p.online}>
                        {!p.online
                          ? "Mất kết nối"
                          : p.piece < 0
                            ? "Đang chọn nhân vật"
                            : p.ready
                              ? "✓ Sẵn sàng"
                              : "Đang chuẩn bị"}
                      </small>
                    )}
                  </div>
                ) : (
                  <div key={i}>
                    {me === g.host && i === g.players.length ? (
                      <button
                        className="bot-seat"
                        disabled={busy}
                        onClick={() => send("addBot")}
                      >
                        <Bot size={20} /> Thêm bot
                      </button>
                    ) : (
                      <>
                        <UsersRound /> Ghế trống
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="choices">
              <div>
                Màu của bạn
                <section>
                  {colors.map((c, i) => (
                    <button
                      key={i}
                      aria-label={
                        ["Xanh ngọc", "San hô", "Xanh dương", "Tím"][i]
                      }
                      aria-pressed={player.color === i}
                      disabled={g.players.some(
                        (p) => p.id !== me && p.color === i,
                      )}
                      style={{ background: c }}
                      onClick={() => send("color", i)}
                    >
                      {player.color === i && <Check />}
                    </button>
                  ))}
                </section>
              </div>
              <div>
                {player.piece < 0
                  ? "Chọn nhân vật để sẵn sàng"
                  : "Nhân vật · " + names[player.piece]}
                <Characters
                  look={player.look}
                  face={player.face}
                  selected={player.piece}
                  choose={(i) => {
                    if (i !== player.piece) send("piece", i);
                  }}
                  taken={g.players
                    .filter((p) => p.id !== me)
                    .map((p) => p.piece)}
                />
                {player.piece >= 0 && (
                  <>
                    <Wardrobe
                      key={player.piece}
                      p={player}
                      disabled={busy || !online || replaced}
                      save={(look) => send("dress", undefined, { look })}
                    />
                    <FacePicker
                      piece={player.piece}
                      face={player.face}
                      save={updateFace}
                      disabled={busy || !online || replaced}
                    />
                  </>
                )}
              </div>
            </div>
            <div className="lobbyActions">
              <button className="secondary" onClick={() => send("leave")}>
                Rời phòng
              </button>
              <button
                className={player.ready ? "secondary" : ""}
                disabled={player.piece < 0 || busy || !online || replaced}
                onClick={() => send("ready")}
              >
                {player.ready ? "Hủy sẵn sàng" : "Sẵn sàng"}
              </button>
              {me === g.host && (
                <button disabled={!canStart(g)} onClick={() => send("start")}>
                  Bắt đầu
                </button>
              )}
            </div>
          </div>
        </main>
      ) : player ? (
        <Board
          fromLobby={lobbyCode === g.code}
          {...{ g, me, send, now }}
          chat={<Chat socket={socket} me={me} lines={lines} />}
          theme={world.id}
          help={() => help.current?.showModal()}
        />
      ) : null}
      {((nick && !online) || message) && (
        <div role="status" className="notice">
          {replaced
            ? "Phiên đang chơi ở tab khác. Tải lại để lấy quyền."
            : nick && !online
              ? "Đang kết nối máy chủ…"
              : message}
        </div>
      )}
      <dialog className="guide paper" ref={help}>
        <button
          className="secondary"
          aria-label="Đóng"
          onClick={() => help.current?.close()}
        >
          <X />
        </button>
        <h2>Cách chơi</h2>
        <p>
          Sau khi đăng nhập, tạo phòng hoặc vào phòng bằng mã hay liên kết mời.
          Chủ phòng chọn bản đồ lúc tạo phòng và có thể thêm bot để chơi một
          mình. Trong phòng chờ, chọn một nhân vật còn trống rồi bấm Sẵn sàng.
          Khi có 2–4 người và tất cả đều sẵn sàng, chủ phòng bấm Bắt đầu.
        </p>
        <p>
          Đổ xúc xắc, mua đất và thu tiền thuê. Chạm ô để xem giá, xây nhà hay
          thế chấp. Đừng quên kết thúc lượt!
        </p>
        {rules
          .split("\n")
          .slice(1)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) =>
            line.startsWith("## ") ? (
              <h3 key={line}>{line.slice(3)}</h3>
            ) : (
              <p key={line}>{line}</p>
            ),
          )}
      </dialog>
    </div>
  );
}
import "./gameComic.css";
import "./match.css";
import "./hex.css";
createRoot(document.getElementById("root")!).render(
  <AlbumProvider>
    <App />
  </AlbumProvider>,
);

function GameLogo() {
  return (
    <div className="comic-logo">
      <Crown className="comic-crown" aria-hidden="true" />
      <h1>
        <span>TỶ PHÚ</span> <span>GAY</span>
      </h1>
      <i aria-hidden="true" />
    </div>
  );
}
