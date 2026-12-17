import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Disc3, X } from "lucide-react";
import { levels, adjust, changeTrack } from "./audio";
const path = "/vn/album/tam-th%C3%A1i-t%E1%BB%AD/6808542758";
const AlbumContext = createContext<{
  selected: boolean;
  open: () => void;
  maps: () => void;
  stop: () => void;
} | null>(null);
export const useAlbum = () => useContext(AlbumContext);
export function AlbumProvider({ children }: { children: ReactNode }) {
  const [selected, select] = useState(localStorage.soundtrack !== "maps");
  const [loaded, load] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const stop = () => {
    dialog.current?.close();
    load(false);
  };
  function maps() {
    stop();
    select(false);
    localStorage.soundtrack = "maps";
  }
  function open() {
    changeTrack("");
    if (levels.muted) adjust({ muted: false });
    select(true);
    localStorage.soundtrack = "album";
    load(true);
    dialog.current?.showModal();
  }
  return (
    <AlbumContext.Provider value={{ selected, open, maps, stop }}>
      {children}
      <dialog
        className="j97-player"
        aria-label="Tam Thái Tử · Jack – J97"
        ref={dialog}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <section>
          <header>
            <Disc3 /> Jack – J97{" "}
            <button
              aria-label="Thu gọn nhạc"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          </header>
          {loaded && (
            <iframe
              title="Tam Thái Tử · Jack – J97"
              src={"https://embed.music.apple.com" + path}
              allow="autoplay; encrypted-media; fullscreen"
              sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation allow-popups-to-escape-sandbox"
            />
          )}
          <small>
            Bấm phát trong Apple Music. Có thể chỉ nghe được bản xem trước nếu
            chưa đăng nhập.
          </small>
          <a
            href={"https://music.apple.com" + path}
            target="_blank"
            rel="noopener noreferrer"
          >
            Mở trên Apple Music ↗
          </a>
          <footer>
            <button onClick={maps}>Nhạc theo map</button>
            <button onClick={stop}>Dừng</button>
            <button onClick={() => dialog.current?.close()}>Thu gọn</button>
          </footer>
        </section>
      </dialog>
    </AlbumContext.Provider>
  );
}
