import { useAlbum } from "./Album";
import { useEffect, useRef, useState } from "react";
import { Music2, Volume2, VolumeX, X } from "lucide-react";
import {
  levels,
  adjust,
  changeTrack,
  unlock,
  visibility,
  effect,
} from "./audio";
import "./mixer.css";

const titles: Record<string, string> = {
  lobby: "Sảnh chờ · Ví rỗng vẫn vui",
  dalat: "Đà Lạt · Hẹn nhau trên đồi",
  hoian: "Hội An · Đèn lồng lắc lư",
  space: "Vũ Trụ · Trôi khỏi ngân hà",
  dragon: "Đảo Rồng · Cưỡi mây săn vàng",
};
export function Mixer({
  track,
  inline = false,
}: {
  track: string;
  inline?: boolean;
}) {
  const album = useAlbum();
  const selected = album?.selected;
  const dialog = useRef<HTMLDialogElement>(null);
  const [volume, set] = useState({ ...levels });
  useEffect(() => {
    document.addEventListener("pointerdown", unlock, true);
    document.addEventListener("keydown", unlock, true);
    document.addEventListener("click", unlock, true);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("keydown", unlock, true);
      document.removeEventListener("click", unlock, true);
      document.removeEventListener("visibilitychange", visibility);
      changeTrack("");
    };
  }, []);
  useEffect(() => changeTrack(selected ? "" : track), [track, selected]);
  function update(patch: Partial<typeof levels>) {
    if (patch.muted) album?.stop();
    adjust(patch);
    album?.sync();
    set({ ...levels });
  }
  const controls = (
    <>
      <p>
        <Music2 size={18} />
        {album?.local
          ? (album.title ?? "Nhạc đã lưu")
          : selected
            ? "Tam Thái Tử · Jack – J97"
            : (titles[track] ?? "Kết quả ván chơi")}
      </p>
      {album && (
        <div className="album-buttons">
          <button
            onClick={() => {
              album.open();
              set({ ...levels });
            }}
          >
            {album.local ? "Danh sách J97" : "Mở album J97"}
          </button>
          {selected && <button onClick={album.maps}>Nhạc theo map</button>}
        </div>
      )}
      {(["music", "effects"] as const).map((k) => {
        if (selected && !album?.local && k === "music")
          return (
            <small key={k}>
              Chỉnh âm lượng nhạc trong Apple Music hoặc trên thiết bị.
            </small>
          );
        const label = k === "music" ? "Nhạc nền" : "Hiệu ứng";
        return (
          <label key={k}>
            {label}
            <b>{volume[k]}%</b>
            <input
              type="range"
              aria-label={label}
              value={volume[k]}
              min="0"
              max="100"
              onChange={(e) => update({ [k]: +e.target.value })}
              onPointerUp={() => {
                if (k === "effects") effect("gain");
              }}
            />
          </label>
        );
      })}
      <label>
        Đọc điểm xúc xắc
        <input
          type="checkbox"
          checked={volume.narrator}
          onChange={(e) => update({ narrator: e.target.checked })}
        />
      </label>
      <button onClick={() => update({ muted: !volume.muted })}>
        {volume.muted ? <VolumeX /> : <Volume2 />}
        {volume.muted ? "Bật âm" : "Tắt âm"}
      </button>
    </>
  );
  if (inline)
    return (
      <section className="mix-panel inline-mix">
        <strong>Âm thanh</strong>
        {controls}
      </section>
    );
  return (
    <>
      {album && (
        <button
          className="album-launch"
          aria-label="Nghe album J97"
          onClick={() => {
            album.open();
            set({ ...levels });
          }}
        >
          <Music2 size={17} />
          J97
        </button>
      )}
      <button
        className="secondary audio"
        aria-label="Âm thanh"
        title="Âm thanh"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {volume.muted || (!volume.effects && !volume.music) ? (
          <VolumeX />
        ) : (
          <Volume2 />
        )}
      </button>
      <dialog
        ref={dialog}
        aria-label="Âm thanh"
        className="mix-panel"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current?.close();
        }}
      >
        <section>
          <header>
            <strong>Âm thanh</strong>
            <button
              className="secondary audio"
              aria-label="Đóng âm thanh"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </header>
          {controls}
        </section>
      </dialog>
    </>
  );
}
