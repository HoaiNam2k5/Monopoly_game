import { useEffect, useState, type CSSProperties } from "react";
import { ChevronsRight, Dices, Crown } from "lucide-react";
import { openingMs, worlds, type State } from "./shared";
import { avatar, colors } from "./ui";
import { effect } from "./audio";
import { tracks } from "./layout";
import { flatScale } from "./plotLayout";
import "./opening.css";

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
    "--start-x": -x * flatScale * 0.76 + "%",
    "--start-y": -z * flatScale * 0.76 + "%",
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
      <div className="opening-lineup">
        <div className="opening-map">
          <Dices aria-hidden />
          {world.name}
        </div>
        <h1>
          Trận đấu <em>bắt đầu!</em>
        </h1>
        <ol>
          {g.players.map((p, i) => (
            <li
              key={p.id}
              data-self={p.id === me}
              style={
                {
                  "--player": colors[p.color],
                  "--delay": i * 85 + 115 + "ms",
                } as CSSProperties
              }
            >
              <div>{avatar(p)}</div>
              <b>{p.name}</b>
              {p.id === me && <small>Bạn</small>}
            </li>
          ))}
        </ol>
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
