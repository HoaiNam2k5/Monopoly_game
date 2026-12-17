import { checkAudio, playlist, useLocalMusic } from "./localMusic";
import {
  createContext,
  useCallback,
  useEffect,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Disc3, X } from "lucide-react";
import { levels, changeTrack } from "./audio";
const path = "/vn/album/tam-th%C3%A1i-t%E1%BB%AD/6808542758";
const AlbumContext = createContext<{
  selected: boolean;
  local: boolean;
  title?: string;
  sync: () => void;
  open: () => void;
  maps: () => void;
  stop: () => void;
} | null>(null);
export const useAlbum = () => useContext(AlbumContext);
export function AlbumProvider({ children }: { children: ReactNode }) {
  const [source, select] = useState(localStorage.soundtrack ?? "album");
  const selected = source !== "maps",
    local = source === "local";
  const [files, setFiles] = useState<File[]>([]);
  const [index, position] = useState(0);
  const [message, notify] = useState("");
  const [busy, wait] = useState(true);
  const picker = useRef<HTMLInputElement>(null);
  const next = useCallback(
    () => position((i) => (i + 1) % files.length),
    [files.length],
  );
  const player = useLocalMusic(local ? files[index] : undefined, next);
  useEffect(() => {
    playlist()
      .then((list) => {
        setFiles(list);
        if (!list.length && localStorage.soundtrack === "local") {
          choose("album");
          notify("Hãy chọn lại nhạc trên thiết bị này.");
        }
      })
      .catch(() => notify("Trình duyệt không cho truy cập nhạc đã lưu."))
      .finally(() => wait(false));
  }, []);
  function choose(value: string) {
    localStorage.soundtrack = value;
    select(value);
  }
  async function save(list: File[]) {
    wait(true);
    notify("");
    try {
      for (const file of list) await checkAudio(file);
      await playlist(list);
      setFiles(list);
      position(0);
      if (list.length) {
        useFiles();
      } else if (local) apple();
    } catch (e) {
      notify(
        e instanceof Error && e.message.startsWith("Không đọc")
          ? e.message
          : "Không lưu được danh sách. Kiểm tra dung lượng trình duyệt.",
      );
    } finally {
      wait(false);
    }
  }
  function useFiles() {
    changeTrack("");
    load(false);
    choose("local");
    player.setPaused(false);
  }

  const [loaded, load] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const stop = () => {
    dialog.current?.close();
    load(false);
  };
  function maps() {
    stop();
    choose("maps");
  }
  function apple() {
    changeTrack("");

    choose("album");
    load(!levels.muted);
  }
  function open() {
    if (!local) apple();
    dialog.current?.showModal();
  }
  return (
    <AlbumContext.Provider
      value={{
        selected,
        local,
        title: files[index]?.name,
        sync: player.sync,
        open,
        maps,
        stop,
      }}
    >
      {children}
      <audio
        ref={player.audio}
        loop={local && files.length === 1}
        data-local-music
        hidden
      />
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
          <div className="local-library">
            <input
              ref={picker}
              type="file"
              multiple
              hidden
              accept="audio/*"
              aria-label="Chọn tệp nhạc"
              onChange={(e) => {
                const list = Array.from(e.target.files ?? []);
                e.target.value = "";
                if (list.length) void save(list);
              }}
            />
            <button disabled={busy} onClick={() => picker.current?.click()}>
              {busy
                ? "Đang đọc nhạc…"
                : files.length
                  ? "Đổi danh sách"
                  : "Chọn nhạc J97 từ máy"}
            </button>
            <small>
              Chọn nhiều bài một lần để tự phát khi vào game. Nhạc chỉ lưu trên
              trình duyệt này.
            </small>
            {files.length > 0 && (
              <>
                {local ? (
                  <>
                    <select
                      aria-label="Bài đang chọn"
                      value={index}
                      onChange={(e) => {
                        position(+e.target.value);
                        player.setPaused(false);
                      }}
                    >
                      {files.map((f, i) => (
                        <option key={i} value={i}>
                          {i + 1}. {f.name}
                        </option>
                      ))}
                    </select>
                    <div className="local-actions">
                      <button onClick={() => player.setPaused(!player.paused)}>
                        {player.paused ? "Phát tiếp" : "Tạm dừng"}
                      </button>
                      {files.length > 1 && (
                        <button onClick={next}>Bài tiếp</button>
                      )}
                      <button onClick={apple}>Apple Music</button>
                    </div>
                    {levels.muted || !levels.music ? (
                      <small>Nhạc nền đang tắt trong phần Âm thanh.</small>
                    ) : player.blocked ? (
                      <small>Chạm vào màn hình để bật nhạc.</small>
                    ) : null}
                  </>
                ) : (
                  <button onClick={useFiles}>
                    Dùng {files.length} bài đã lưu
                  </button>
                )}
                <button
                  className="forget"
                  disabled={busy}
                  onClick={() => void save([])}
                >
                  Xóa nhạc đã lưu
                </button>
              </>
            )}
            {(message || (local && player.error)) && (
              <small role="alert">{message || player.error}</small>
            )}
          </div>
          {loaded && (
            <iframe
              title="Tam Thái Tử · Jack – J97"
              src={"https://embed.music.apple.com" + path}
              allow="autoplay; encrypted-media; fullscreen"
              sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation allow-popups-to-escape-sandbox"
            />
          )}
          {!local && levels.muted && (
            <small>Bật âm trong cài đặt để mở Apple Music.</small>
          )}
          {!local && !levels.muted && (
            <>
              <small>
                Bấm phát trong Apple Music. Có thể chỉ nghe được bản xem trước
                nếu chưa đăng nhập.
              </small>
              <a
                href={"https://music.apple.com" + path}
                target="_blank"
                rel="noopener noreferrer"
              >
                Mở trên Apple Music ↗
              </a>
            </>
          )}
          <footer>
            <button onClick={maps}>Nhạc theo map</button>
            {!local && <button onClick={stop}>Dừng</button>}
            <button onClick={() => dialog.current?.close()}>Thu gọn</button>
          </footer>
        </section>
      </dialog>
    </AlbumContext.Provider>
  );
}
