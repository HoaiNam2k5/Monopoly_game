import { assetBase } from "./assetBase";
import { useRef } from "react";
import { Map, ChevronDown, X, Check } from "lucide-react";
import "./world.css";
import { worlds } from "./shared";
export { worlds };
type World = (typeof worlds)[number];
export function Scenery({ world }: { world: World }) {
  return (
    <div className={"scenery " + world.id} aria-hidden="true">
      <img
        src={assetBase + "/vistas/" + world.id + ".webp"}
        alt=""
        fetchPriority="high"
      />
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
  locked = false,
  room = false,
}: {
  world: World;
  onChange: (w: World) => void;
  playing: boolean;
  locked?: boolean;
  room?: boolean;
}) {
  const picker = useRef<HTMLDialogElement>(null);
  if (locked)
    return (
      <button
        className="world-picker"
        disabled
        title="Chỉ chủ phòng được đổi bản đồ"
      >
        <Map size={19} />
        <span>{world.name}</span>
      </button>
    );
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
        <p>
          {room
            ? "Bản đồ và nhạc nền sẽ đổi cho cả phòng."
            : "Chọn bản đồ để xem trước."}
        </p>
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
              <img
                loading="lazy"
                src={assetBase + "/preview/" + w.id + ".jpg"}
                alt=""
              />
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
