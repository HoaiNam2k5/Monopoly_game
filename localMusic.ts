import { useEffect, useRef, useState } from "react";
import { levels, localMusicGain } from "./audio";

// Replace the whole list atomically. A quota error leaves the previous list intact.
export function playlist(files?: File[]): Promise<File[]> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("typhugay-music", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("playlists");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction(
          "playlists",
          files ? "readwrite" : "readonly",
        );
        const store = tx.objectStore("playlists");
        const op = files
          ? files.length
            ? store.put(files, "local")
            : store.delete("local")
          : store.get("local");
        tx.oncomplete = () => resolve(files ?? op.result ?? []);
        tx.onabort = () => reject(tx.error);
      } catch (e) {
        reject(e);
      } finally {
        db.close();
      }
    };
  });
}
export function checkAudio(file: File): Promise<void> {
  return new Promise((resolve, reject) => {
    const probe = new Audio(),
      url = URL.createObjectURL(file);
    const timer = setTimeout(() => finish(false), 12000);
    function finish(ok: boolean) {
      clearTimeout(timer);
      probe.onloadedmetadata = probe.onerror = null;
      probe.removeAttribute("src");
      URL.revokeObjectURL(url);
      if (ok) resolve();
      else reject(new Error("Không đọc được " + file.name));
    }
    probe.preload = "metadata";
    probe.onloadedmetadata = () => finish(true);
    probe.onerror = () => finish(false);
    probe.src = url;
  });
}
export function useLocalMusic(file: File | undefined, next: () => void) {
  const audio = useRef<HTMLAudioElement>(null);
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState("");
  const [blocked, setBlocked] = useState(false);
  function sync() {
    const el = audio.current;
    if (!el || !file) return;
    el.volume = (levels.music / 100) * localMusicGain();
    if (document.hidden || paused || levels.muted || !levels.music) {
      el.pause();
      return;
    }
    if (!el.paused || !el.src || el.error) return;
    const src = el.src;
    void el
      .play()
      .then(() => setBlocked(false))
      .catch((e) => {
        if (el.src !== src || e.name === "AbortError") return;
        if (e.name === "NotAllowedError") setBlocked(true);
        else setError("Không thể phát bài này. Hãy chọn bài khác.");
      });
  }
  useEffect(() => {
    const el = audio.current!;
    setError("");
    setBlocked(false);
    if (!file) return;
    const url = URL.createObjectURL(file);
    el.src = url;
    el.onerror = () => setError("Không thể phát bài này. Hãy chọn bài khác.");
    return () => {
      el.pause();
      el.onerror = null;
      el.removeAttribute("src");
      el.load();
      URL.revokeObjectURL(url);
    };
  }, [file]);
  useEffect(() => {
    const el = audio.current!;
    if (!file) return;
    el.onended = () => {
      el.currentTime = 0;
      next();
    };
    sync();
    const retry = () => {
      if (!el.ended) sync();
    };
    const events = [
      "award-volume",
      "click",
      "keydown",
      "pointerup",
      "visibilitychange",
    ];
    for (const name of events) document.addEventListener(name, retry, true);
    return () => {
      el.onended = null;
      for (const name of events)
        document.removeEventListener(name, retry, true);
    };
  }, [file, paused, next]);
  return { audio, paused, setPaused, sync, error, blocked };
}
