import { RoomStage } from "./RoomStage";
import { Friends } from "./Friends";
import { Wardrobe } from "./Wardrobe";
import { HeroChoice, SceneFlight, useHeroHold } from "./Journey";
import { vnd } from "./currency";
import { AlbumProvider } from "./Album";
import { SkyCover } from "./SkyCover";
import { Chat, Standings } from "./Club";
import { stakes, limits, type Appearance, type ChatLine } from "./shared";
import { assetBase } from "./assetBase";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef, useMemo } from "react";
import { io } from "socket.io-client";
import {
  BookOpen,
  Plus,
  LogIn,
  UsersRound,
  X,
  ArrowLeft,
  Dices,
  Zap,
  Crown,
} from "lucide-react";
import "@fontsource-variable/nunito";
import "./site.css";
import "./comic.css";
import "./world.css";
import Board from "./Board";
import { QuickMatch } from "./MatchOpening";
import { worlds } from "./shared";
import rules from "./RULES.md?raw";
import { FacePicker, faceUrl } from "./FacePicker";
import { Account, accountApi } from "./Account";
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
  const [style, wear] = useState<Appearance>();
  const [outfits, remember] = useState<Reply["outfits"]>({});
  const [loadFailed, setLoadFailed] = useState(false);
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
    wear(undefined);
    remember({});
    setLoadFailed(false);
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
  function enter(code?: string, token?: string, quick = false) {
    if (busy) return;
    if (!socket.connected) return tell("Đang kết nối lại…");
    lock(true);
    socket.timeout(8000).emit(
      "enter",
      {
        code,
        token,
        expectedName: nick,
        quick,
        ...(!code && !quick && { capital, minutes }),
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
              if (history.state?.quick) {
                home();
                return tell("Lượt ghép đã kết thúc. Anh em mình tìm lại nhé!");
              }
            }
          }
          return tell(r.error || "Chưa vào được phòng.");
        }
        const key = r.state.code;
        localStorage.setItem(seat(key), r.token || token!);
        localStorage.removeItem("seat-" + key);
        history.replaceState(
          { quick: r.state.matchUntil !== undefined },
          "",
          "?phong=" + key,
        );
        // The last seat can receive a running game in the entry acknowledgement.
        if (quick) rememberLobby(key);
        remember(r.outfits);
        identify(r.me);
        sync(r.state, r.now!);
        tell("");
      },
    );
  }
  function send(
    action: Action,
    index?: number,
    details?: Pick<Command, "offer" | "look">,
    finish?: (error?: string) => void,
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
        finish?.(err ? "Chưa lưu được tủ đồ. Thử lại nhé." : r.error);
        if (err)
          return tell("Chưa nhận được phản hồi. Hãy tải lại để đồng bộ.");
        if (r.authRequired) {
          signOut();
          return tell(r.error!);
        }
        if (r.error) return tell(r.error);
        if (action === "dress" && index !== undefined && details?.look)
          remember((old) => ({ ...old, [index]: details.look }));
        if (action === "leave") {
          localStorage.removeItem(seat(g.code));
          localStorage.removeItem("seat-" + g.code);
          setLines([]);
          rememberLobby(undefined);
          home();
          // The player might have changed outfits in this room.
          wear(undefined);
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
  // A new invitation still needs a hero. A seat being restored takes priority.
  const needOutfit = !state && !style && !busy && !loadFailed;
  useEffect(() => {
    if (!online || !nick || !needOutfit) return;
    let current = true;
    socket.timeout(8000).emit("wardrobe", {}, (err: Error, r: Reply) => {
      if (!current) return;
      if (r?.authRequired) return signOut();
      if (err || !r.appearance) return setLoadFailed(true);
      remember(r.outfits);
      wear(r.appearance);
    });
    return () => {
      current = false;
    };
  }, [online, nick, needOutfit]);
  function saveStyle(choice: Appearance, finish: (error?: string) => void) {
    lock(true);
    socket.timeout(8000).emit("wardrobe", choice, (err: Error, r: Reply) => {
      lock(false);
      if (r?.authRequired) return signOut();
      if (err || !r.appearance)
        return finish(r?.error || "Chưa lưu được tủ đồ. Thử lại nhé.");
      remember((old) => ({ ...old, [choice.piece]: choice.look }));
      wear(choice);
      finish();
    });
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
  const searching = g?.phase === "lobby" && g.matchUntil !== undefined;
  const scene = g
    ? searching
      ? "search"
      : "room"
    : nick === null
      ? "login"
      : style
        ? "hero"
        : undefined;
  // Keep one transition mounted across the wardrobe request and the first render.
  const flight = scene ?? (nick && !loadFailed ? "hero" : undefined);
  const { hold, setReady: setHeroReady } = useHeroHold(
    waiting && flight === "hero",
  );
  // The static splash also covers initial JS and session restoration.
  useEffect(() => {
    const splash = document.getElementById("boot");
    if (!splash) return;
    // A saved login still needs the socket and wardrobe before the fitting room.
    const ready = !!scene || loadFailed;
    const delay = ready ? Math.max(0, 850 - performance.now()) : 12000;
    const timer = window.setTimeout(() => {
      splash.classList.add("leaving");
      window.setTimeout(() => splash.remove(), 330);
    }, delay);
    return () => clearTimeout(timer);
  }, [scene, loadFailed]);
  // A restored session should open directly on the current board.
  const [lobbyCode, rememberLobby] = useState<string>();
  useEffect(() => {
    if (waiting) rememberLobby(g?.code);
  }, [waiting, g?.code]);
  const world = worlds.find((w) => w.id === g?.world) ?? worlds[0];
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
      {!g && nick === null && <SkyCover theme={world.id} />}
      {waiting && flight && (
        <SceneFlight key={flight} scene={flight} hold={hold} />
      )}

      {(!g || g?.phase === "finished") && (
        <header className="top">
          <div className="brand">
            <Dices size={27} />
            {!waiting ? (
              <strong>
                Còn Thở <br />
                <span>Còn Gỡ</span>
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
        <main inert={hold} className={nick ? "landing signed" : "landing"}>
          <section className="comic-title">
            <GameLogo />
            <p>
              {!nick
                ? "Tiền thì ảo, tình bạn mất là thật."
                : "Chọn tướng, lên đồ, sẵn sàng cất cánh!"}
            </p>
          </section>
          {nick === undefined ? (
            <div role="status">Đang tải…</div>
          ) : !nick ? (
            <Account signedIn={name} invite={room()} />
          ) : loadFailed ? (
            <button className="secondary" onClick={() => setLoadFailed(false)}>
              Chưa tải được tủ đồ. Thử lại
            </button>
          ) : !style ? (
            <div className="journey-loading" role="status">
              {busy ? "Đang trở lại phòng…" : "Đang chuẩn bị tướng…"}
            </div>
          ) : (
            <HeroChoice
              onReady={setHeroReady}
              outfits={outfits}
              initial={style}
              world={world.id}
              logout={logout}
              disabled={!online || busy}
              save={saveStyle}
              standings={(hero) => (
                <>
                  <Friends socket={socket} />
                  <Standings socket={socket} hero={hero} nick={nick} />
                </>
              )}
            >
              {(hero) => {
                function play(quick = false) {
                  if (busy || !online) return;
                  if (joining && !code) return tell("Hãy nhập mã phòng.");
                  const start = () =>
                    enter(
                      joining ? code : undefined,
                      joining
                        ? localStorage.getItem(seat(code!)) || undefined
                        : undefined,
                      quick,
                    );
                  if (hero === style) return start();
                  saveStyle(hero, (error) => (error ? tell(error) : start()));
                }
                return (
                  <form
                    className="room-entry"
                    onSubmit={(e) => {
                      e.preventDefault();
                      play();
                    }}
                  >
                    {!joining && (
                      <button
                        type="button"
                        className="quick-start"
                        aria-label="Ghép nhanh"
                        disabled={busy || !online}
                        onClick={() => play(true)}
                      >
                        <Zap aria-hidden fill="currentColor" /> Ghép nhanh
                        <span>4 ghế · 10 giây</span>
                      </button>
                    )}

                    {!joining && (
                      <>
                        <p className="random-board">
                          <Dices size={18} aria-hidden /> Bàn chữ nhật · Bản đồ
                          ngẫu nhiên
                        </p>
                        <div className="club-options">
                          <div>
                            Vốn mỗi người
                            <select
                              disabled={busy}
                              aria-label="Vốn mỗi người"
                              value={capital}
                              onChange={(e) =>
                                setCapital(Number(e.target.value))
                              }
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
                              disabled={busy}
                              aria-label="Thời gian ván"
                              value={minutes}
                              onChange={(e) =>
                                setMinutes(Number(e.target.value))
                              }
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
                            disabled={busy}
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
                    <div className="room-buttons">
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
                        disabled={busy}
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
                    </div>
                  </form>
                );
              }}
            </HeroChoice>
          )}
        </main>
      ) : searching && player ? (
        <QuickMatch
          {...{ g, me, now, send }}
          disabled={busy || !online || replaced}
        />
      ) : g.phase === "lobby" && player ? (
        <RoomStage
          key={g.code}
          {...{ g, player, send, copy }}
          disabled={busy || !online || replaced}
          tools={
            <>
              <Chat socket={socket} me={me} lines={lines} />
              <button
                aria-label="Cách chơi"
                onClick={() => help.current?.showModal()}
              >
                <BookOpen size={19} />
              </button>
              <Mixer track="lobby" />
            </>
          }
        >
          <Wardrobe
            outfits={outfits}
            p={player}
            world={world.id}
            disabled={busy || !online || replaced}
            save={({ piece, look }, finish) =>
              send("dress", piece, { look }, finish)
            }
          />
          <FacePicker
            piece={player.piece}
            look={player.look}
            face={player.face}
            save={updateFace}
            disabled={busy || !online || replaced}
          />
        </RoomStage>
      ) : player ? (
        <Board
          toss={(target, text) => {
            socket
              .timeout(5000)
              .emit("chat", { target, text }, (err: Error, r: Reply) => {
                if (err || r?.error) tell(r?.error || "Chưa gửi được món đồ.");
              });
          }}
          fromLobby={lobbyCode === g.code}
          {...{ g, me, send, now }}
          chat={
            <Chat socket={socket} me={me} lines={lines} players={g.players} />
          }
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
          Ghép nhanh tìm tối đa 4 người trên một bàn ngẫu nhiên. Chọn trang phục
          trước khi ghép. Đủ người là vào trận ngay, sau 10 giây bot sẽ lấp các
          ghế trống.
        </p>
        <p>
          Chọn tướng ngay trong phòng thử đồ, rồi tạo phòng hoặc vào phòng bằng
          mã hay liên kết mời. Mỗi ván dùng bàn chữ nhật. Máy chủ bốc bản đồ khi
          bắt đầu. Chủ phòng có thể thêm bot để chơi một mình. Dùng Tủ đồ ở
          phòng thử đồ hoặc phòng chờ để đổi nhân vật và skin. Nhiều người có
          thể dùng chung skin. Khi vào phòng, bấm Sẵn sàng. Khi có 2–4 người và
          tất cả đều sẵn sàng, chủ phòng bấm Bắt đầu.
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
        <span>CÒN THỞ</span> <span>CÒN GỠ</span>
      </h1>
      <i aria-hidden="true" />
    </div>
  );
}
