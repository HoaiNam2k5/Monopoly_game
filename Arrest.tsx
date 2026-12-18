import { useEffect, useState, useRef, type CSSProperties } from "react";
import { config } from "./data";
import {
  tracks,
  project,
  boardScale,
  worldPoint,
  rotate,
  laneRadius,
} from "./layout";
import { flatScale } from "./plotLayout";
import { arrestSound, stopSiren } from "./audio";
import type { State } from "./shared";
import "./arrest.css";

const chase = 800;
export function useArrest(
  g: State,
  display: {
    mode: boolean;
    reduced: boolean;
    tilt: number;
    spin: { yaw: number };
  },
) {
  const move = g.move;
  const last = useRef(move?.seq);
  const [caught, setCaught] = useState<{ name: string; seq: number }>();
  useEffect(() => {
    const previous = last.current;
    last.current = move?.seq;
    setCaught(undefined);
    if (
      !move ||
      previous === move.seq ||
      document.hidden ||
      move.path.at(-1) !== config.jail
    )
      return;
    const player = g.players.find((p) => p.id === move.id);
    if (!player || player.jail !== 0) return;
    const run = display.reduced ? 0 : chase;
    const travel = display.mode
      ? Math.min(1800, 150 * move.path.length)
      : 75 * (move.path.length - 1);
    const delay = run ? Math.max(0, travel - run) : 0;
    const start = window.setTimeout(() => {
      if (document.hidden) return;
      setCaught({ name: player.name, seq: move.seq });
      arrestSound(run);
    }, delay);
    const finish = window.setTimeout(
      () => {
        setCaught(undefined);
        stopSiren();
      },
      delay + run + 1400,
    );
    return () => {
      clearTimeout(start);
      clearTimeout(finish);
      stopSiren();
    };
  }, [move?.seq]);
  if (!caught) return null;
  const yaw =
    display.spin.yaw +
    (display.mode ? tracks[g.shape ?? "diamond"].initialYaw : 0);
  const { anchors } = tracks[g.shape ?? "diamond"];
  const scale = boardScale(display.tilt, yaw, g.shape);
  const jail = anchors[config.jail];
  const anchor = { x: jail.x * laneRadius, z: jail.z * laneRadius };
  const a = worldPoint(anchor, yaw, scale);
  const flat = rotate(anchor, yaw);
  const unit = flatScale(g.shape, yaw);
  const point = display.mode
    ? project(a.x, a.z, display.tilt, 0.32 * scale)
    : { left: 50 + flat.x * unit + "%", top: 50 + flat.z * unit + "%" };
  return (
    <div
      role="status"
      key={caught.seq}
      className="arrest"
      data-still={display.reduced}
      style={{ ...point, "--chase": chase + "ms" } as CSSProperties}
    >
      <svg className="cell-door" viewBox="0 0 80 80" aria-hidden="true">
        {[9, 19, 33, 47, 61, 71].map((x) => (
          <path
            key={x}
            d={"M" + x + " 6v68"}
            stroke="#24314b"
            strokeWidth="5"
          />
        ))}
        <path d="M4 8H76M4 72H76" stroke="#182236" strokeWidth="10" />
        <path
          d="M4 6H76M4 70H76M8 9V69M32 9V69M60 9V69"
          stroke="#bce2ff"
          strokeWidth="2"
        />
        <rect
          x="52"
          y="29"
          width="22"
          height="24"
          rx="5"
          fill="#ffc331"
          stroke="#482709"
          strokeWidth="3"
        />
        <path d="M63 39v7" stroke="#492700" strokeWidth="5" />
        <circle cx="63" cy="38" r="4" fill="#492700" />
      </svg>
      <div className="patrol">
        <svg
          viewBox="0 0 110 132"
          aria-hidden="true"
          stroke="#182038"
          strokeWidth="3"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <ellipse
            cx="55"
            cy="124"
            rx="35"
            ry="5"
            fill="#22143855"
            stroke="none"
          />
          <g className="stride">
            <path fill="#156052" d="M38 97h16v23H37Z" />
            <rect x="29" y="114" width="25" height="10" rx="5" fill="#272842" />
          </g>
          <g className="stride back">
            <path fill="#156052" d="M56 97h16v23H56Z" />
            <rect x="50" y="114" width="25" height="10" rx="5" fill="#272842" />
          </g>
          <g className="bounce">
            <path fill="#28aa77" d="M32 78Q55 66 78 78L76 106H34Z" />
            <path fill="#ffe163" d="M44 77l10 17 11-17M62 87h9v5h-9Z" />
            <path d="M35 99h40" strokeWidth="7" />
            <rect x="49" y="95" width="12" height="9" fill="#ffca31" />
            <g className="stride back">
              <path d="M36 83L16 92" strokeWidth="15" stroke="#147255" />
              <circle cx="14" cy="92" r="9" fill="#ffce97" />
            </g>
            <g className="stride">
              <path d="M76 82L91 97" strokeWidth="16" stroke="#147255" />
              <circle cx="92" cy="97" r="9" fill="#ffce97" />
            </g>
            <rect x="13" y="20" width="85" height="59" rx="28" fill="#392940" />
            <rect x="18" y="32" width="72" height="47" rx="22" fill="#ffce97" />
            <path d="M26 46l12 4m28-5-13 5" strokeWidth="5" />
            <path d="M33 55v5m26-5v5" strokeWidth="7" />
            <path d="M41 70q5-12 11 0Z" fill="#eb5264" />
            <path d="M25 65h5m34 0h6" stroke="#f68074" strokeWidth="5" />
            <path d="M18 35L8 18Q54 -9 102 18L90 35Z" fill="#199665" />
            <path d="M17 27Q53 20 92 27L90 36H18Z" fill="#e03835" />
            <path d="M14 34Q50 30 86 35Q39 49 14 34Z" fill="#262943" />
            <circle cx="49" cy="23" r="12" fill="#ffc537" />
            <path
              d="M49 13l3 7 7 .3-6 5 2 7-6-4-6 4 2-7-6-5 7-.3Z"
              fill="#e43b33"
              stroke="none"
            />
          </g>
        </svg>
      </div>
      <div className="arrest-tag">{caught.name} bị bắt!</div>
    </div>
  );
}
