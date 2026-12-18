import { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Mars,
  Plane,
  Sparkles,
  Star,
  Venus,
} from "lucide-react";
import { PreviewGuard, Wardrobe } from "./Wardrobe";
import { VehicleIcon } from "./VehicleIcon";
import { avatar, colors, names } from "./ui";
import type { Appearance, Reply } from "./shared";
import "./journey.css";

const Fitting = lazy(() => import("./Fitting"));

// Keyed by screen, never by a room update or a turn timer.
export function SceneFlight({ scene }: { scene: string }) {
  const [hold, setHold] = useState(false);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    if (scene !== "hero" && scene !== "rooms") return;
    // Cover a cold model or map load, but never block the fallback view.
    const started = performance.now();
    let timer: number;
    function check() {
      const waiting =
        scene === "hero"
          ? !document.querySelector('.journey-preview[data-loaded="true"]')
          : Array.from(
              document.querySelectorAll<HTMLImageElement>(".map-choice img"),
            ).some((img) => !img.complete);
      if (!waiting || performance.now() - started >= 1600) {
        setHold(false);
        return;
      }
      setHold(true);
      timer = window.setTimeout(check, 80);
    }
    check();
    return () => window.clearTimeout(timer);
  }, [scene]);
  return (
    <div
      className="scene-flight"
      data-scene={scene}
      data-hold={hold}
      aria-hidden
    >
      <div>
        <Star />
        <Plane />
        <Sparkles />
      </div>
    </div>
  );
}

function Preview({ hero, world }: { hero: Appearance; world: string }) {
  const yaw = useRef(0);
  const [ready, setReady] = useState(false);
  const [flat, setFlat] = useState(
    () => localStorage.viewMode === "2d" || !window.WebGL2RenderingContext,
  );
  return (
    <div
      className="journey-preview"
      data-loaded={ready || flat}
      inert
      aria-hidden
    >
      {!flat && (
        <PreviewGuard fallback={() => setFlat(true)}>
          <Suspense fallback={null}>
            <Fitting
              {...hero}
              tab="ship"
              world={world}
              color={colors[0]}
              yaw={yaw}
              ready={() => setReady(true)}
            />
          </Suspense>
        </PreviewGuard>
      )}
      {(flat || !ready) && (
        <div className="journey-flat">
          {avatar(hero)}
          <VehicleIcon ship={hero.look.ship} />
        </div>
      )}
    </div>
  );
}

export function HeroChoice({
  outfits,
  initial,
  nick,
  world,
  logout,
  disabled,
  save,
  next,
}: {
  outfits: Reply["outfits"];
  initial: Appearance;
  nick: string;
  world: string;
  logout: () => void;
  disabled: boolean;
  save: (choice: Appearance, finish: (error?: string) => void) => void;
  next: () => void;
}) {
  const [hero, choose] = useState(initial);
  const [error, report] = useState("");
  const { piece, look } = hero;
  const drafts = useRef({ ...outfits });
  function cycle(step: number) {
    const nextPiece = (piece + step + names.length) % names.length;
    drafts.current[piece] = look;
    choose({ piece: nextPiece, look: drafts.current[nextPiece] ?? look });
  }
  return (
    <section className="hero-choice paper" aria-labelledby="journey-title">
      <div className="identity">
        <strong>{nick}</strong>
        <button type="button" disabled={disabled} onClick={logout}>
          <LogOut size={16} /> Đăng xuất
        </button>
      </div>
      <h2 id="journey-title">Chọn nhân vật</h2>
      <div className="journey-sky">
        <Sparkles className="flight-glint" aria-hidden />
        <Star className="flight-star" aria-hidden />
        <Preview hero={hero} world={world} />
        <button
          aria-label="Skin trước"
          disabled={disabled}
          onClick={() => cycle(-1)}
        >
          <ChevronLeft />
        </button>
        <button
          aria-label="Skin tiếp theo"
          disabled={disabled}
          onClick={() => cycle(1)}
        >
          <ChevronRight />
        </button>
        <strong key={piece} aria-live="polite">
          {names[piece]}
        </strong>
      </div>
      <div className="journey-gender" role="group" aria-label="Nhân vật">
        {(["male", "female"] as const).map((gender) => (
          <button
            key={gender}
            aria-pressed={look.gender === gender}
            disabled={disabled}
            onClick={() => choose({ piece, look: { ...look, gender } })}
          >
            {gender === "male" ? (
              <>
                <Mars /> Nam
              </>
            ) : (
              <>
                <Venus /> Nữ
              </>
            )}
          </button>
        ))}
      </div>
      {error && <div role="alert">{error}</div>}
      <div className="journey-actions">
        <Wardrobe
          outfits={outfits}
          p={{ ...hero, color: 0 }}
          world={world}
          disabled={disabled}
          save={(choice, finish) =>
            save(choice, (message) => {
              if (!message) {
                drafts.current[choice.piece] = choice.look;
                choose(choice);
                report("");
              }
              finish(message);
            })
          }
        />
        <button
          className="journey-continue"
          disabled={disabled}
          onClick={() =>
            save(hero, (message) => (message ? report(message) : next()))
          }
        >
          Vào sảnh <ArrowRight />
        </button>
      </div>
    </section>
  );
}
