import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import type { Socket } from "socket.io-client";
import { UsersRound, UserPlus, X } from "lucide-react";
import type { FriendAction, FriendList, Reply } from "./shared";
import "./friends.css";

export function Friends({ socket }: { socket: Socket }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [friends, setFriends] = useState<FriendList>();
  const [name, setName] = useState("");
  const [removing, confirm] = useState("");
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const request = useCallback(
    (action: FriendAction = "list", target?: string) => {
      if (!socket.connected) return fail("Đang kết nối lại…");
      if (action !== "list") wait(true);
      fail("");
      socket
        .timeout(5000)
        .emit("friends", { action, name: target }, (err: Error, r: Reply) => {
          if (action !== "list") wait(false);
          if (r?.authRequired) {
            setFriends(undefined);
            confirm("");
            setName("");
            return fail("Phiên đã hết hạn. Vui lòng đăng nhập lại.");
          }
          if (err || !r?.friends)
            return fail(
              r?.error || "Chưa cập nhật được danh sách. Thử lại nhé!",
            );
          setFriends(r.friends);
          if (action === "send") setName("");
          if (action === "remove") confirm("");
        });
    },
    [socket],
  );
  useEffect(() => {
    const refresh = () => request();
    socket.on("friendsChanged", refresh).on("connect", refresh);
    refresh();
    return () => {
      socket.off("friendsChanged", refresh).off("connect", refresh);
    };
  }, [socket, request]);
  const count = friends?.incoming.length ?? 0;
  return (
    <>
      <button
        type="button"
        aria-label="Bạn bè"
        className="friends-button"
        onClick={() => {
          dialog.current?.showModal();
          request();
        }}
      >
        <UsersRound size={16} />
        Bạn bè{count > 0 && <span>{count}</span>}
      </button>
      {createPortal(
        <dialog
          className="club friends-dialog"
          ref={dialog}
          aria-label="Danh sách bạn bè"
          onClose={() => confirm("")}
        >
          <header>
            <UsersRound />
            Bạn bè
            <button
              aria-label="Đóng bạn bè"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </header>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy && name.trim()) request("send", name);
            }}
          >
            <input
              placeholder="Tên tài khoản"
              aria-label="Tên tài khoản bạn bè"
              maxLength={18}
              required
              minLength={2}
              disabled={busy}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button disabled={busy || !name.trim()}>
              <UserPlus size={17} />
              Kết bạn
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
          {!friends && !error && <p>Đang tải…</p>}
          {friends && (
            <>
              {count > 0 && (
                <section className="friends-incoming">
                  <h3>Lời mời đã nhận · {count}</h3>
                  {friends.incoming.map((n) => (
                    <div key={n}>
                      <b>{n}</b>
                      <button
                        disabled={busy}
                        onClick={() => request("accept", n)}
                      >
                        Đồng ý
                      </button>
                      <button
                        disabled={busy}
                        className="secondary"
                        onClick={() => request("reject", n)}
                      >
                        Từ chối
                      </button>
                    </div>
                  ))}
                </section>
              )}
              <section className="friends-list">
                <h3>Danh sách bạn bè · {friends.accepted.length}</h3>
                {!friends.accepted.length && (
                  <p>Chưa có bạn bè. Nhập tên tài khoản để gửi lời mời nhé!</p>
                )}
                {friends.accepted.map((n) => (
                  <div key={n}>
                    <b>{n}</b>
                    {removing === n ? (
                      <>
                        <button
                          disabled={busy}
                          onClick={() => request("remove", n)}
                        >
                          Xác nhận
                        </button>
                        <button
                          disabled={busy}
                          className="secondary"
                          onClick={() => confirm("")}
                        >
                          Giữ lại
                        </button>
                      </>
                    ) : (
                      <button
                        disabled={busy}
                        className="secondary"
                        onClick={() => confirm(n)}
                      >
                        Hủy kết bạn
                      </button>
                    )}
                  </div>
                ))}
              </section>
              {friends.outgoing.length > 0 && (
                <section className="friends-outgoing">
                  <h3>Đã gửi · {friends.outgoing.length}</h3>
                  {friends.outgoing.map((n) => (
                    <div key={n}>
                      <b>{n}</b>
                      <button
                        disabled={busy}
                        className="secondary"
                        onClick={() => request("cancel", n)}
                      >
                        Thu hồi
                      </button>
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
        </dialog>,
        document.body,
      )}
    </>
  );
}
