import { Pause, Play } from "lucide-react";
import { useReducedMotion } from "./motion";
import {
  Component,
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import "./sky.css";
const SkyTown = lazy(() => import("./SkyTown"));
class SkyGuard extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export function SkyCover({ theme }: { theme: string }) {
  const reduced = useReducedMotion();
  const movie = useRef<HTMLVideoElement>(null);
  const [failed, fail] = useState(false);
  const [paused, setPaused] = useState(false);
  const light =
    localStorage.viewMode === "2d" || localStorage.quality === "low" || reduced;
  useEffect(() => {
    const video = movie.current;
    if (!video) return;
    let active = true;
    function sync() {
      if (!video) return;
      if (document.hidden || paused) video.pause();
      else
        void video.play().catch(() => {
          if (active && !document.hidden && video.paused) setPaused(true);
        });
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", sync);
    };
  }, [light, failed, paused]);
  return (
    <>
      {" "}
      <div className="scene sky-cover" data-sky={theme} aria-hidden>
        <div className="sky-horizon" />
        <div className="sky-stars" />
        {light ? (
          <img className="land-rush" alt="" src="/film/land-rush.jpg" />
        ) : !failed ? (
          <video
            className="land-rush"
            ref={movie}
            muted
            autoPlay={!paused}
            loop
            playsInline
            disablePictureInPicture
            poster="/film/land-rush.jpg"
            src="/film/land-rush.mp4"
            onError={() => fail(true)}
          />
        ) : (
          <SkyGuard>
            <Suspense fallback={null}>
              <SkyTown theme={theme} />
            </Suspense>
          </SkyGuard>
        )}
      </div>
      {!light && !failed && (
        <button
          type="button"
          className="film-control"
          aria-label={paused ? "Phát tiếp video nền" : "Tạm dừng video nền"}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
      )}
    </>
  );
}
