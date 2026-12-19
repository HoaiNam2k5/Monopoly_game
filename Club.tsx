import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, Send, Trophy, X } from "lucide-react";
import type { Socket } from "socket.io-client";
import { TableReactions } from "./TableReactions";
import { throwables, type Player, type Reply, type ChatLine } from "./shared";
import { avatar, names } from "./ui";
import type { Appearance } from "./shared";
import "./club.css";

export function Standings({
  socket,
  hero,
  nick,
}: {
  socket: Socket;
  hero: Appearance;
  nick: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [data, set] = useState<Reply["standings"]>();
  const [error, fail] = useState("");
  const [profile, setProfile] = useState(false);
  function open(personal: boolean) {
    setProfile(personal);
    ref.current?.showModal();
    fail("");
    set(undefined);
    socket.timeout(5000).emit("standings", {}, (err: Error, r: Reply) => {
      if (err || !r?.standings) fail("Chưa tải được bảng hạng. Hãy thử lại.");
      else set(r.standings);
    });
  }
  return (
    <>
      <button
        type="button"
        className="club-profile"
        onClick={() => open(true)}
        aria-label={"Hồ sơ của " + nick}
      >
        {avatar(hero)}
        <span>
          <b>{nick}</b>
          <small>Hồ sơ ›</small>
        </span>
      </button>
      <button type="button" className="club-button" onClick={() => open(false)}>
        <Trophy size={16} /> Xếp hạng
      </button>
      {createPortal(
        <dialog
          className="club"
          ref={ref}
          aria-label={profile ? "Hồ sơ người chơi" : "Bảng xếp hạng"}
        >
          <header>
            <Trophy />
            {profile ? "Hồ sơ người chơi" : "Bảng xếp hạng"}
            <button
              aria-label={profile ? "Đóng hồ sơ" : "Đóng bảng xếp hạng"}
              onClick={() => ref.current?.close()}
            >
              <X />
            </button>
          </header>
          {data ? (
            <>
              {profile ? (
                <div className="club-portrait">
                  {avatar(hero)}
                  <strong>{data.mine.name}</strong>
                  <span>{names[hero.piece]}</span>
                </div>
              ) : (
                <strong>{data.mine.name}</strong>
              )}
              <div className="club-score">
                <span>
                  <b>{data.mine.played}</b>Đã chơi
                </span>
                <span>
                  <b>{data.mine.wins}</b>Thắng
                </span>
                <span>
                  <b>
                    {data.mine.played
                      ? Math.round((data.mine.wins * 100) / data.mine.played) +
                        "%"
                      : "–"}
                  </b>
                  Tỉ lệ thắng
                </span>
              </div>
              <small>
                {!profile && "Top 20 theo số trận thắng. "}Chỉ tính ván không có
                bot.
              </small>
              {!profile && (
                <>
                  <ol>
                    {data.top.map((p, i) => (
                      <li key={p.name} data-me={p.name === data.mine.name}>
                        <b>{["🥇", "🥈", "🥉"][i] ?? i + 1}</b>
                        <strong>{p.name}</strong>
                        <span>
                          {p.wins} thắng · {p.played} trận
                        </span>
                      </li>
                    ))}
                  </ol>
                  {!data.top.length && (
                    <p>Chưa có kết quả. Ai sẽ lên ngôi đầu tiên?</p>
                  )}
                </>
              )}
            </>
          ) : (
            <p>{error || "Đang tải…"}</p>
          )}
        </dialog>,
        document.body,
      )}
    </>
  );
}

export function Chat({
  socket,
  me,
  lines,
  players,
}: {
  players?: Player[];
  socket: Socket;
  me: string;
  lines: ChatLine[];
}) {
  const ref = useRef<HTMLDialogElement>(null),
    list = useRef<HTMLDivElement>(null);
  const [draft, write] = useState(""),
    [error, fail] = useState(""),
    [pending, wait] = useState(false);
  const [unread, mark] = useState(false);
  const [target, aim] = useState("");
  const others = players?.filter((p) => p.id !== me);
  const recipient = others?.find((p) => p.id === target) ?? others?.[0];
  const playerName = (id: string) =>
    id === me
      ? "bạn"
      : (players?.find((p) => p.id === id)?.name ?? "người chơi");
  function send(text: string, to?: string, clear = false) {
    if (pending || !text.trim()) return;
    if (!socket.connected) return fail("Đang kết nối lại…");
    wait(true);
    fail("");
    socket
      .timeout(5000)
      .emit(
        "chat",
        { text: text.trim(), target: to },
        (err: Error, r: Reply) => {
          wait(false);
          if (err || r?.error) return fail(r?.error || "Chưa gửi được tin.");
          if (clear) write("");
          if (to) ref.current?.close();
        },
      );
  }
  useEffect(() => {
    if (!players) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") ref.current?.close();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [!!players]);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
    if (!ref.current?.open && lines.length && lines.at(-1)?.sender !== me)
      mark(true);
  }, [lines, me]);
  return (
    <>
      <button
        type="button"
        className="club-button"
        aria-label="Trò chuyện"
        title="Trò chuyện"
        onClick={() => {
          const dialog = ref.current!;
          if (dialog.open) return dialog.close();
          if (players) dialog.show();
          else dialog.showModal();
          mark(false);
          if (list.current) list.current.scrollTop = list.current.scrollHeight;
        }}
      >
        <MessageCircle size={16} />
        <span>Trò chuyện</span>
        {unread && <i aria-label="Có tin mới" />}
      </button>
      {players && <TableReactions socket={socket} />}
      {createPortal(
        <dialog
          ref={ref}
          className={players ? "club chat-game" : "club"}
          aria-label="Trò chuyện trong phòng"
        >
          <header>
            <MessageCircle />
            Chat phòng
            <button
              aria-label="Đóng trò chuyện"
              onClick={() => ref.current?.close()}
            >
              <X />
            </button>
          </header>
          <small>
            Chỉ người trong phòng thấy 40 tin gần nhất. Tin nhắn mất khi đóng
            phòng hoặc máy chủ khởi động lại.
          </small>
          <div className="club-lines" role="log" ref={list}>
            {!lines.length && <p>Rủ hội bạn vào tám chút nào!</p>}
            {lines.map((m) => (
              <div key={m.id} data-me={m.sender === me}>
                <strong>{m.sender === me ? "Bạn" : m.name}</strong>
                <span>
                  {m.target
                    ? "Ném " + m.text + " tới " + playerName(m.target)
                    : m.text}
                </span>
              </div>
            ))}
          </div>
          <div className="chat-emoji" role="group" aria-label="Gửi nhanh">
            {["😂", "🥰", "😭", "😎", "😱", "😜", "👏", "🔥"].map((icon) => (
              <button
                key={icon}
                type="button"
                disabled={pending}
                onClick={() => send(icon)}
              >
                {icon}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(draft, undefined, true);
            }}
          >
            <input
              autoComplete="off"
              aria-label="Tin nhắn"
              placeholder="Nhắn cho cả phòng…"
              value={draft}
              readOnly={pending}
              onChange={(e) => write(e.target.value)}
              maxLength={180}
            />
            <button aria-label="Gửi" disabled={pending || !draft.trim()}>
              <Send size={19} />
            </button>
          </form>
          {recipient && (
            <div className="chat-toss">
              <label>
                Ném tới{" "}
                <select
                  aria-label="Ném tới"
                  value={recipient.id}
                  onChange={(e) => aim(e.target.value)}
                >
                  {others?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="chat-emoji">
                {throwables.map((item) => (
                  <button
                    type="button"
                    aria-label={"Ném " + item + " tới " + recipient.name}
                    key={item}
                    disabled={pending}
                    onClick={() => send(item, recipient.id)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}
          {error && <p role="alert">{error}</p>}
        </dialog>,
        document.body,
      )}
    </>
  );
}
