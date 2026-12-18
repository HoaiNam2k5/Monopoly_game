import { useEffect, useState, type CSSProperties } from "react";
import { ChevronsRight, Dices, Crown, UserRound, X } from "lucide-react";
import { openingMs, quickMatchMs, worlds, type State } from "./shared";
import { avatar, colors } from "./ui";
import { effect } from "./audio";
import { tracks } from "./layout";
import { flatScale } from "./plotLayout";
import "./opening.css";

function Lineup({ g, me }: { g: State; me: string }) {
  // The game shuffles turn order at kickoff. Keep quick-match seats stationary.
  const seats =
    g.matchUntil === undefined
      ? g.players
      : colors.map((_, i) => g.players.find((p) => p.color === i));
  return (
    <ol aria-live="polite">
      {seats.map((p, i) =>
        p ? (
          <li
            key={p.id + "-" + p.piece}
            data-self={p.id === me}
            data-arrival={g.phase === "lobby" || p.bot || undefined}
            style={
              {
                "--player": colors[p.color],
                "--delay": g.phase === "lobby" ? "0ms" : i * 175 + 175 + "ms",
              } as CSSProperties
            }
          >
            <div>{avatar(p)}</div>
            <b title={p.name}>{p.name}</b>
            {p.id === me ? <small>Bạn</small> : p.bot && <small>Bot</small>}
          </li>
        ) : (
          <li key={i} className="vacant">
            <div>
              <UserRound aria-hidden />
            </div>
            <b>Đang tìm…</b>
          </li>
        ),
      )}
    </ol>
  );
}

export function QuickMatch({
  g,
  me,
  now,
  send,
  disabled,
}: {
  g: State;
  me: string;
  now: number;
  send: (action: "leave", index?: number) => void;
  disabled: boolean;
}) {
  const left = Math.max(0, Math.min(quickMatchMs, g.matchUntil! - now));
  const seconds = Math.ceil(left / 1000);
  const team = g.players;

  useEffect(() => {
    if (localStorage.viewMode === "2d") return;
    const timer = setTimeout(() => {
      void import("./Diorama")
        .then(({ preloadMatch }) => preloadMatch(g))
        .catch(() => {
          /* TableView handles unavailable 3D. */
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [g]);
  useEffect(() => {
    effect("card");
  }, [team.length]);
  return (
    <main className="quick-search" aria-label="Ghép nhanh">
      <div className="opening-lineup" data-quick>
        <div className="lineup-heading">
          <div className="opening-map">
            <Dices aria-hidden />
            {worlds.find((w) => w.id === g.world)?.name}
          </div>
          <h1>
            Đang tìm đối thủ <em>{team.length}/4</em>
          </h1>
          <div
            className="search-clock"
            role="timer"
            aria-label={seconds + " giây còn lại"}
            style={
              {
                "--search-angle": (left / quickMatchMs) * 360 + "deg",
              } as CSSProperties
            }
          >
            <strong>{seconds}</strong>
          </div>
        </div>
        <Lineup g={g} me={me} />
        <div className="search-actions">
          <p>Hết giờ, bot sẽ vào ghế trống.</p>

          <button
            type="button"
            className="stop-search"
            onClick={() => send("leave")}
            disabled={disabled}
          >
            <X aria-hidden size={18} /> Hủy tìm
          </button>
        </div>
      </div>
    </main>
  );
}

// Mount once per lobby -> game transition. A reconnect, a duplicate server
// acknowledgement or a late model load must not restart the animation.
export function useOpening(g: State, now: number, fromLobby: boolean) {
  const [start, setStart] = useState(() => {
    const left = Math.min(openingMs, (g.openingEndsAt ?? 0) - now);
    return fromLobby && left > 0 ? performance.now() + left - openingMs : null;
  });
  const active =
    g.phase === "roll" &&
    !g.move &&
    !g.dice.length &&
    g.turn === g.players[0].id &&
    !g.trade;
  useEffect(() => {
    if (start === null) return;
    if (!active) {
      setStart(null);
      return;
    }
    const skip = () => setStart(null);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip();
    };
    const finish = window.setTimeout(
      skip,
      Math.max(0, start + openingMs - performance.now()),
    );
    window.addEventListener("keydown", key);
    return () => {
      clearTimeout(finish);
      window.removeEventListener("keydown", key);
    };
  }, [active, start]);
  return { start: active ? start : null, skip: () => setStart(null) };
}

export function openingStyle(g: State): CSSProperties {
  const { x, z } = tracks[g.shape ?? "diamond"].anchors[0];
  return {
    "--opening-ms": openingMs + "ms",
    "--start-x": -x * flatScale(g.shape) * 0.76 + "%",
    "--start-y": -z * flatScale(g.shape) * 0.76 + "%",
  } as CSSProperties;
}

export function MatchOpening({
  g,
  theme,
  me,
  skip,
  start,
}: {
  g: State;
  theme: string;
  me: string;
  skip: () => void;
  start: number;
}) {
  const first = g.players[0];
  const world = worlds.find((w) => w.id === theme)!;
  useEffect(() => {
    effect("card");
    const timer = setTimeout(
      () => effect("gain"),
      Math.max(0, start + openingMs * 0.74 - performance.now()),
    );
    return () => clearTimeout(timer);
  }, [start]);
  return (
    <div
      className="match-opening"
      role="dialog"
      aria-label="Mở màn ván chơi"
      aria-modal="true"
    >
      <div
        className="opening-lineup"
        data-quick={g.matchUntil !== undefined || undefined}
      >
        <div className="lineup-heading">
          <div className="opening-map">
            <Dices aria-hidden />
            {world.name}
          </div>
          <h1>
            Trận đấu <em>bắt đầu!</em>
          </h1>
        </div>
        <Lineup g={g} me={me} />
      </div>
      <div
        className="opening-first"
        role="status"
        style={{ "--player": colors[first.color] } as CSSProperties}
      >
        <Crown aria-hidden />
        <strong>{first.id === me ? "Bạn" : first.name}</strong> đi trước!
      </div>
      <button autoFocus type="button" className="opening-skip" onClick={skip}>
        Bỏ qua <ChevronsRight aria-hidden />
      </button>
    </div>
  );
}
