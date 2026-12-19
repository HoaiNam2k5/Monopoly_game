import { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import {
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

import { avatar, colors, names } from "./ui";
import type { Appearance, Reply } from "./shared";
import boutique from "./boutique.webp";
import "./journey.css";

const Fitting = lazy(() => import("./Fitting"));

// Keyed by screen, never by a room update or a turn timer.
export function useHeroHold(active: boolean) {
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const [expired, setExpired] = useState(false);
  useLayoutEffect(() => {
    if (!active) {
      setReady(false);
      setEntered(false);
      setExpired(false);
      return;
    }
    const intro = window.setTimeout(() => setEntered(true), 240);
    // Let users reach the fallback or connection controls even on a stalled GPU.
    const limit = window.setTimeout(() => setExpired(true), 12000);
    return () => {
      window.clearTimeout(intro);
      window.clearTimeout(limit);
    };
  }, [active]);
  return { hold: active && !expired && (!entered || !ready), setReady };
}

export function SceneFlight({ scene, hold }: { scene: string; hold: boolean }) {
  const hero = scene === "hero";
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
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
        {hero && <strong>Đang chuẩn bị tướng…</strong>}
      </div>
    </div>
  );
}

function Preview({
  hero,
  world,
  onReady,
}: {
  hero: Appearance;
  world: string;
  onReady: (value: boolean) => void;
}) {
  const yaw = useRef(0);
  const lastX = useRef(0);
  function setAngle(el: HTMLDivElement, radians: number) {
    yaw.current = radians;
    const degrees = Math.round((radians * 180) / Math.PI);
    el.setAttribute("aria-valuenow", String(((degrees % 360) + 360) % 360));
  }
  const [backdrop, setBackdrop] = useState(false);
  const [ready, setReady] = useState(false);
  const [flat, setFlat] = useState(
    () => localStorage.viewMode === "2d" || !window.WebGL2RenderingContext,
  );
  const loaded = ready || (flat && backdrop);
  useLayoutEffect(() => {
    if (loaded) onReady(true);
  }, [loaded, onReady]);
  return (
    <div className="journey-preview" data-loaded={loaded}>
      {!flat && ready && (
        <div
          className="hero-spin"
          role="slider"
          aria-label="Xoay nhân vật"
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuenow={0}
          tabIndex={0}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            lastX.current = e.clientX;
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!e.isPrimary || !e.currentTarget.hasPointerCapture(e.pointerId))
              return;
            setAngle(
              e.currentTarget,
              yaw.current + (e.clientX - lastX.current) * 0.018,
            );
            lastX.current = e.clientX;
          }}
          onKeyDown={(e) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key))
              return;
            e.preventDefault();
            const angle =
              e.key === "Home"
                ? 0
                : e.key === "End"
                  ? (359 * Math.PI) / 180
                  : yaw.current +
                    ((e.key === "ArrowRight" ? 1 : -1) * Math.PI) / 6;
            setAngle(e.currentTarget, angle);
          }}
          onDoubleClick={(e) => setAngle(e.currentTarget, 0)}
          title="Kéo để xoay · Nhấp đúp để nhìn thẳng"
        >
          <span>↔ Kéo để xoay</span>
        </div>
      )}
      {(flat || !ready) && (
        <img
          alt=""
          className="fitting-set"
          src={boutique}
          onLoad={() => setBackdrop(true)}
          onError={() => setBackdrop(true)}
        />
      )}
      {!flat && (
        <div className="studio-3d" style={{ opacity: ready ? 1 : 0 }}>
          <PreviewGuard fallback={() => setFlat(true)}>
            <Suspense fallback={null}>
              <Fitting
                {...hero}
                boutique
                tab="skin"
                world={world}
                color={colors[0]}
                yaw={yaw}
                ready={() => setReady(true)}
              />
            </Suspense>
          </PreviewGuard>
        </div>
      )}
      {(flat || !ready) && <div className="journey-flat">{avatar(hero)}</div>}
    </div>
  );
}

export function HeroChoice({
  onReady,
  outfits,
  initial,
  nick,
  world,
  logout,
  disabled,
  save,
  standings,
  children,
}: {
  onReady: (value: boolean) => void;
  outfits: Reply["outfits"];
  initial: Appearance;
  nick: string;
  world: string;
  logout: () => void;
  disabled: boolean;
  save: (choice: Appearance, finish: (error?: string) => void) => void;
  standings: React.ReactNode;
  children: (hero: Appearance) => React.ReactNode;
}) {
  const [hero, choose] = useState(initial);

  const { piece, look } = hero;
  const drafts = useRef({ ...outfits });
  function cycle(step: number) {
    const nextPiece = (piece + step + names.length) % names.length;
    drafts.current[piece] = look;
    choose({ piece: nextPiece, look: drafts.current[nextPiece] ?? look });
  }
  return (
    <section className="hero-choice" aria-labelledby="journey-title">
      <div className="journey-sky">
        <Preview onReady={onReady} hero={hero} world={world} />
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
      <div className="fitting-controls selection">
        <div className="identity">
          <strong>{nick}</strong>
          {standings}
          <button
            type="button"
            disabled={disabled}
            onClick={logout}
            aria-label="Đăng xuất"
            title="Đăng xuất"
          >
            <LogOut size={16} /> <span className="logout-label">Đăng xuất</span>
          </button>
        </div>
        <h2 id="journey-title">Chọn nhân vật</h2>
        <div className="journey-actions">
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
                }
                finish(message);
              })
            }
          />
        </div>
        {children(hero)}
      </div>
    </section>
  );
}
