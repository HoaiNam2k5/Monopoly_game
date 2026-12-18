import { useLayoutEffect, useRef, useState } from "react";
import { boardScale, project, rotate, tracks, worldPoint } from "./layout";
import { flatScale } from "./plotLayout";
import { travelMs, type State } from "./shared";
import type { useBoardSpin } from "./useBoardSpin";

export type Trip = {
  id: string;
  start: number;
  step: number;
  stops: number[];
};
export { stepMs } from "./shared";
const cameraHold = 400;
const cameraReturn = 600;
const ease = (t: number) => {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
};

// Both renderers and the tracking camera sample the same clock. A restored
// snapshot has a move too, but only a new sequence should start a trip.
export function useBoardMotion(
  g: State,
  spin: ReturnType<typeof useBoardSpin>,
  tilt?: number,
) {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [following, follow] = useState(false);
  const previous = useRef(g);
  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = g;
    const move = g.move;
    if (!move || g.code !== before.code || g.phase === "finished") {
      setTrip(null);
      return;
    }
    if (move.seq === before.move?.seq) return;
    const from = before.players.find((p) => p.id === move.id)?.pos;
    if (from === undefined || !move.path.length || document.hidden) {
      setTrip(null);
      return;
    }
    const start = performance.now();
    setTrip((old) => {
      const remaining =
        old?.id === move.id
          ? old.stops.slice(Math.floor((start - old.start) / old.step))
          : [];
      const stops = [...(remaining.length ? remaining : [from]), ...move.path];
      return {
        id: move.id,
        stops,
        start,
        step: travelMs(stops.length - 1) / (stops.length - 1),
      };
    });
    follow(!spin.interacting());
  }, [g]);
  const shape = g.shape ?? "diamond";
  const { yaw: rotation, stage, interrupt, view } = spin;
  useLayoutEffect(() => {
    const camera = stage.current?.querySelector<HTMLElement>(".board-camera");
    if (!camera || !trip) {
      follow(false);
      return;
    }
    const { stops, start, step } = trip;
    const yaw = rotation + (tilt === undefined ? 0 : tracks[shape].initialYaw);
    const fit =
      tilt === undefined ? flatScale(shape, yaw) : boardScale(tilt, yaw, shape);
    const path = stops.map((id) => {
      const a = tracks[shape].anchors[id];
      if (tilt === undefined) {
        const b = rotate(a, yaw);
        return { x: b.x * fit, y: b.z * fit };
      }
      const b = worldPoint(a, yaw, fit);
      const p = project(b.x, b.z, tilt);
      return { x: parseFloat(p.left) - 50, y: parseFloat(p.top) - 50 };
    });
    const runner = camera.querySelector<HTMLElement>("[data-runner]");
    const cells = camera.querySelectorAll<HTMLElement>("[data-cell]");
    const duration = (stops.length - 1) * step;
    const width = camera.clientWidth,
      height = camera.clientHeight;

    const finish = () => setTrip(null);
    let frame = 0,
      previousIndex = -1;
    const clear = () =>
      cells.forEach((el) => el.removeAttribute("data-crossing"));
    const tick = () => {
      const ms = Math.max(0, performance.now() - start);
      const index = Math.min(Math.floor(ms / step), path.length - 1);
      const a = path[index],
        b = path[index + 1] ?? a;
      const t = ms / step - index;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      if (index !== previousIndex) {
        clear();
        if (index < path.length - 1) {
          for (const i of [index, index + 1])
            cells[stops[i]]?.setAttribute("data-crossing", "");
        }
        previousIndex = index;
      }
      if (runner) {
        runner.style.left = 50 + x + "%";
        runner.style.top = 50 + y + "%";
      }
      if (following) {
        const weight =
          ease(ms / 400) *
          (1 - ease((ms - duration - cameraHold) / cameraReturn));
        const scale =
          view.scale + (Math.max(view.scale, 1.65) - view.scale) * weight;
        const dx =
          view.x * (1 - weight) - (x * width * (scale - 0.36) * weight) / 100;
        const dy =
          view.y * (1 - weight) -
          ((y - 1.7) * height * (scale - 0.46) * weight) / 100;
        camera.style.setProperty(
          "--tracking",
          `translate(${dx}px,${dy}px) scale(${scale})`,
        );
      }
      if (ms < duration + (following ? cameraHold + cameraReturn : 0))
        frame = requestAnimationFrame(tick);
      else finish();
    };
    interrupt.current = () => follow(false);
    document.addEventListener("visibilitychange", finish);
    tick();
    return () => {
      interrupt.current = null;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", finish);
      clear();
      camera.style.removeProperty("--tracking");
    };
  }, [trip, following, stage, interrupt, view, rotation, shape, tilt]);
  return { trip, following };
}
