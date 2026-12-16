import { assetBase } from "./assetBase";
import { useRef } from "react";
import { Map, ChevronDown, X, Check } from "lucide-react";
import "./world.css";
export const worlds = [
  { id: "dalat", name: "Đà Lạt Mộng Mơ", tone: "#d2b0ff" },
  { id: "hoian", name: "Hội An Đèn Lồng", tone: "#ffad52" },
  { id: "space", name: "Vũ Trụ Vô Tri", tone: "#9edaff" },
  { id: "dragon", name: "Đảo Rồng Báo Đời", tone: "#63edcc" },
];
type World = (typeof worlds)[number];
export function Scenery({ world }: { world: World }) {
  return (
    <div className={"scenery " + world.id} aria-hidden="true">
      <img src={assetBase + "/art/" + world.id + ".png"} alt="" fetchPriority="high" />
      {Array.from({ length: 32 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 47) % 103) + "%",
            top: ((i * 29) % 97) + "%",
            animationDelay: -i * 0.63 + "s",
            animationDuration: 5 + (i % 6) + "s",
          }}
        />
      ))}
    </div>
  );
}
export function WorldPicker({
  world,
  onChange,
  playing,
}: {
  world: World;
  onChange: (w: World) => void;
  playing: boolean;
}) {
  const picker = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        className="world-picker"
        aria-label="Đổi phong cảnh"
        onClick={() => picker.current?.showModal()}
      >
        <Map size={19} />
        <span>{playing ? world.name : "Phong cảnh"}</span>
        <ChevronDown size={17} />
      </button>
      <dialog
        className="worlds paper"
        ref={picker}
        aria-label="Chọn phong cảnh"
      >
        <button
          className="secondary"
          aria-label="Đóng"
          onClick={() => picker.current?.close()}
        >
          <X size={18} />
        </button>
        <h2>Chọn phong cảnh</h2>
        <p>Chỉ thay đổi giao diện trên máy của bạn.</p>
        <section>
          {worlds.map((w) => (
            <button
              key={w.id}
              aria-pressed={w.id === world.id}
              onClick={() => {
                onChange(w);
                picker.current?.close();
              }}
            >
              <img loading="lazy" src={assetBase + "/preview/" + w.id + ".jpg"} alt="" />
              <b>
                {w.name} {w === world && <Check size={17} />}
              </b>
            </button>
          ))}
        </section>
      </dialog>
    </>
  );
}
