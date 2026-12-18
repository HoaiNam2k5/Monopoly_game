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
const AlbumContext = createContext<{
  local: boolean;
  title?: string;
  sync: () => void;
  open: () => void;
  classical: () => void;
} | null>(null);
export const useAlbum = () => useContext(AlbumContext);
export function AlbumProvider({ children }: { children: ReactNode }) {
  // Old preferences belonged to the previous album player. Keep the user's
  // files but use classical music until they explicitly select them again.
  const [local, select] = useState(localStorage.musicSource === "local");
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
        if (!list.length && localStorage.musicSource === "local") {
          choose("classical");
          notify("Hãy chọn lại nhạc trên thiết bị này.");
        }
      })
      .catch(() => {
        choose("classical");
        notify("Trình duyệt không cho truy cập nhạc đã lưu.");
      })
      .finally(() => wait(false));
  }, []);
  function choose(value: "classical" | "local") {
    localStorage.musicSource = value;
    select(value === "local");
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
      } else if (local) choose("classical");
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
    choose("local");
    player.setPaused(false);
  }

  const dialog = useRef<HTMLDialogElement>(null);
  function classical() {
    choose("classical");
    dialog.current?.close();
  }
  function open() {
    dialog.current?.showModal();
  }
  return (
    <AlbumContext.Provider
      value={{
        local,
        title: files[index]?.name,
        sync: player.sync,
        open,
        classical,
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
        className="music-player"
        aria-label="Nhạc nền"
        ref={dialog}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        <section>
          <header>
            <Disc3 /> Nhạc nền{" "}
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
                  : "Chọn nhạc từ máy"}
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
          {!local && (
            <small>
              Nhạc cổ điển tự phát theo bản đồ. Nếu chưa nghe thấy, hãy chạm vào
              màn hình hoặc kiểm tra âm lượng.
            </small>
          )}
          <footer>
            <button onClick={classical}>Nhạc cổ điển</button>
            <button onClick={() => dialog.current?.close()}>Thu gọn</button>
          </footer>
        </section>
      </dialog>
    </AlbumContext.Provider>
  );
}
