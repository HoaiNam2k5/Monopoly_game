import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { avatar, names, diceStyles } from "./ui";
import type { Player, Look } from "./shared";
import "./closet.css";
const base: Look = { gender: "default", outfit: 0, dice: 0, house: 0 };
const genders = ["default", "male", "female"] as const;
export function Wardrobe({
  p,
  disabled,
  save,
}: {
  p: Player;
  disabled: boolean;
  save: (look: Look) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [look, set] = useState(p.look ?? base);
  return (
    <>
      <button
        className="open-closet"
        disabled={disabled}
        onClick={() => {
          set(p.look ?? base);
          dialog.current?.showModal();
        }}
      >
        ✦ Tủ đồ · Nhân vật, xúc xắc & nhà
      </button>
      {createPortal(
        <dialog className="closet" ref={dialog} aria-label="Tủ đồ">
          <header>
            <strong>✦ Tủ đồ</strong>
            <button aria-label="Đóng" onClick={() => dialog.current?.close()}>
              ×
            </button>
          </header>
          <div className="closet-body">
            <div className="fitting">
              {avatar({ ...p, look })}
              <strong>{names[p.piece]}</strong>
            </div>
            <div className="rack">
              {(["gender", "outfit", "dice", "house"] as const).map(
                (key, j) => (
                  <div
                    key={key}
                    role="group"
                    aria-label={
                      ["Giới tính", "Trang phục", "Xúc xắc", "Nhà"][j]
                    }
                  >
                    <b>{["Giới tính", "Trang phục", "Xúc xắc", "Nhà"][j]}</b>
                    <div>
                      {[
                        ["Nguyên bản", "Nam", "Nữ"],
                        ["Gốc", "Hoàng gia", "Thiên sứ", "Pha lê"],
                        ["Sứ", "Hồng ngọc", "Lam băng", "Hắc kim"],
                        ["Theo map", "Đà Lạt", "Hội An", "Vũ trụ", "Đảo Rồng"],
                      ][j].map((label, i) => {
                        const value = key === "gender" ? genders[i] : i;
                        return (
                          <button
                            key={label}
                            aria-label={label}
                            aria-pressed={look[key] === value}
                            onClick={() => set({ ...look, [key]: value })}
                          >
                            {key === "outfit" ? (
                              avatar({ ...p, look: { ...look, outfit: i } })
                            ) : key === "dice" ? (
                              <i
                                style={{
                                  background: diceStyles[i][0],
                                  color: diceStyles[i][1],
                                }}
                              >
                                ⚄
                              </i>
                            ) : key === "house" ? (
                              i ? (
                                <span
                                  className={"house-sample fig-" + (i - 1)}
                                />
                              ) : (
                                <span>🗺️</span>
                              )
                            ) : null}
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ),
              )}
            </div>
          </div>
          <footer>
            <button onClick={() => set(base)}>Về mặc định</button>
            <button
              disabled={disabled}
              onClick={() => {
                save(look);
                dialog.current?.close();
              }}
            >
              Lưu cho {names[p.piece]}
            </button>
          </footer>
        </dialog>,
        document.body,
      )}
    </>
  );
}
