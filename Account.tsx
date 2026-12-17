import { LoginPortrait } from "./LoginPortrait";
import { useState } from "react";
import {
  Eye,
  EyeOff,
  LockKeyhole,
  UserRound,
  ArrowRight,
  Check,
} from "lucide-react";
import { names, avatar } from "./ui";
import "./account.css";

export async function accountApi(
  path: string,
  data?: object,
): Promise<string | null> {
  const res = await fetch(
    (import.meta.env.VITE_SERVER_URL || "") + "/api/" + path,
    {
      credentials: "include",
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
      ...(data
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          }
        : {}),
    },
  ).catch(() => null);
  if (!res || !res.headers.get("content-type")?.includes("application/json"))
    throw Error("Chưa kết nối được máy chủ. Thử lại nhé!");
  const result = await res.json();
  if (!res.ok || result.error)
    throw Error(result.error || "Không thể xác thực tài khoản.");
  return result.name ?? null;
}
export function Account({
  signedIn,
  invite,
}: {
  signedIn: (s: string) => void;
  invite: string;
}) {
  const [look, turn] = useState(0),
    [register, mode] = useState(false),
    [visible, show] = useState(""),
    [error, warn] = useState(""),
    [busy, lock] = useState(false);
  return (
    <form
      className="paper account"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const fields = new FormData(e.currentTarget);
        const name = String(fields.get("username")).trim(),
          password = String(fields.get("password"));
        if (name.length < 2) return warn("Tên cần ít nhất 2 ký tự.");
        if (password.length < 8 || !password.trim())
          return warn("Mật khẩu cần ít nhất 8 ký tự.");
        if (register && fields.get("confirmPassword") !== password) {
          e.currentTarget
            .querySelector<HTMLInputElement>('[name="confirmPassword"]')
            ?.focus();
          return warn("Mật khẩu xác nhận chưa khớp. Anh em mình thử lại nhé!");
        }
        lock(true);
        warn("");
        try {
          const user = await accountApi(register ? "register" : "login", {
            name,
            password,
          });
          if (user) signedIn(user);
          else warn("Vui lòng đăng nhập lại.");
        } catch (e) {
          warn((e as Error).message);
        } finally {
          lock(false);
        }
      }}
    >
      <div className="teller">
        <LoginPortrait look={look} />
        <div className="banter" aria-hidden="true">
          <span className="hello">
            {register
              ? "Đặt tên cho ngầu, lát phá sản cho oách!"
              : "Ủa, còn tiền mà quay lại hả?"}
          </span>
          <span className="naming">
            {register ? "Tên này lên sổ đỏ đẹp nè!" : "Để tui tra sổ nợ coi…"}
          </span>
          <span className="secret">Tui che rồi, gõ đi!</span>
          <span className="peek">Tui có nhìn đâu!</span>
        </div>
      </div>
      <div className="auth-tabs">
        {["Đăng nhập", "Đăng ký"].map((label, i) => (
          <button
            key={label}
            type="button"
            disabled={busy}
            aria-pressed={register === (i === 1)}
            onClick={() => {
              mode(i === 1);
              warn("");
              show("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {invite && <small>Đang tham gia phòng {invite}</small>}
      <label>
        Tên tài khoản
        <div>
          <UserRound size={21} />
          <input
            name="username"
            onSelect={(e) =>
              turn(Math.min(6, (e.currentTarget.selectionStart ?? 0) * 0.8 - 5))
            }
            onBlur={() => turn(0)}
            placeholder="Tên hiển thị trong game"
            autoComplete="username"
            required
            minLength={2}
            maxLength={18}
          />
        </div>
      </label>
      {(register ? ["password", "confirmPassword"] : ["password"]).map(
        (field) => {
          const confirmation = field === "confirmPassword";
          const revealed = visible === field;
          const label = confirmation ? "Xác nhận mật khẩu" : "Mật khẩu";
          return (
            <label
              key={field}
              className="password-field"
              data-reveal={revealed}
            >
              {label}
              <div>
                <LockKeyhole size={21} />
                <input
                  name={field}
                  type={revealed ? "text" : "password"}
                  aria-label={label}
                  placeholder={
                    confirmation ? "Nhập lại mật khẩu" : "Ít nhất 8 ký tự"
                  }
                  autoComplete={register ? "new-password" : "current-password"}
                  required
                  minLength={confirmation ? undefined : 8}
                  maxLength={128}
                  onChange={() => warn("")}
                />
                <button
                  type="button"
                  className="reveal-pass"
                  aria-label={
                    (revealed ? "Ẩn" : "Hiện") +
                    (confirmation ? " mật khẩu xác nhận" : " mật khẩu")
                  }
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    show(revealed ? "" : field);
                    e.currentTarget.parentElement
                      ?.querySelector("input")
                      ?.focus({ preventScroll: true });
                  }}
                >
                  {revealed ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </label>
          );
        },
      )}
      {error && <small role="alert">{error}</small>}
      <button className="enter-game" disabled={busy}>
        {busy ? "Đang xử lý…" : register ? "Tạo tài khoản" : "Vào game"}
        <ArrowRight size={21} />
      </button>
      <small>
        {register
          ? "Dùng mật khẩu riêng cho game nhé."
          : "Cho mượn tiền, đừng cho mượn mật khẩu."}
      </small>
    </form>
  );
}
export function Characters({
  selected,
  look,
  face,
  choose,
  taken,
}: {
  selected: number;
  look?: import("./shared").Look;
  face?: string;
  choose: (i: number) => void;
  taken: number[];
}) {
  return (
    <div className="roster" role="group" aria-label="Chọn nhân vật">
      {names.map((n, i) => (
        <button
          type="button"
          key={n}
          aria-label={n}
          aria-pressed={selected === i}
          disabled={taken.includes(i)}
          onClick={() => choose(i)}
        >
          {avatar({
            piece: i,
            look: selected === i ? look : undefined,
            face: selected === i ? face : undefined,
          })}
          <small>{taken.includes(i) ? "Đã có chủ" : n}</small>
          {selected === i && <Check size={16} />}
        </button>
      ))}
    </div>
  );
}
