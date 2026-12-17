import { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, Send, Trophy, X } from "lucide-react";
import type { Socket } from "socket.io-client";
import type { Reply, ChatLine } from "./shared";
import "./club.css";

export function Standings({ socket }: { socket: Socket }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [data, set] = useState<Reply["standings"]>();
  const [error, fail] = useState("");
  function open() {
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
      <button type="button" className="club-button" onClick={open}>
        <Trophy size={16} /> Xếp hạng
      </button>
      {createPortal(
        <dialog className="club" ref={ref} aria-label="Bảng xếp hạng">
          <header>
            <Trophy />
            Bảng xếp hạng
            <button
              aria-label="Đóng bảng xếp hạng"
              onClick={() => ref.current?.close()}
            >
              <X />
            </button>
          </header>
          {data ? (
            <>
              <strong>{data.mine.name}</strong>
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
                Top 20 theo số trận thắng. Chỉ tính ván không có bot kể từ khi
                cập nhật.
              </small>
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
}: {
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
        onClick={() => {
          ref.current?.showModal();
          mark(false);
          if (list.current) list.current.scrollTop = list.current.scrollHeight;
        }}
      >
        <MessageCircle size={16} />
        Trò chuyện{unread && <i aria-label="Có tin mới" />}
      </button>
      {createPortal(
        <dialog ref={ref} className="club" aria-label="Trò chuyện trong phòng">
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
                {m.text}
              </div>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (pending || !draft.trim()) return;
              if (!socket.connected) return fail("Đang kết nối lại…");
              wait(true);
              fail("");
              socket
                .timeout(5000)
                .emit(
                  "chat",
                  { text: draft.trim() },
                  (err: Error, r: Reply) => {
                    wait(false);
                    if (err || r.error) fail(r?.error || "Chưa gửi được tin.");
                    else write("");
                  },
                );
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
          {error && <p role="alert">{error}</p>}
        </dialog>,
        document.body,
      )}
    </>
  );
}
