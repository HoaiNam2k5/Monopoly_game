import {
  useRef,
  useState,
  useCallback,
  type PointerEvent,
  type MouseEvent,
} from "react";

type Point = { x: number; y: number };
const center = { x: 0, y: 0 };
const initial = { ...center, scale: 1 };
const clamp = (v: number, bound: number) =>
  Math.min(bound, Math.max(-bound, v));
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Points are relative to the stage center. Hold the board under the fingers
// even while their midpoint moves. A normal drag rotates at the default zoom.
export function useBoardSpin() {
  const [yaw, setYaw] = useState(0);
  const [view, update] = useState(initial);
  const current = useRef(initial);
  const points = useRef(new Map<number, Point>());
  const dragged = useRef(false);
  const interrupt = useRef<(() => void) | null>(null);
  const stage = useRef<HTMLDivElement | null>(null);
  const focus = useCallback(
    (factor: number, from = center, to = from, manual = true) => {
      if (manual) interrupt.current?.();
      const el = stage.current;
      if (!el) return;
      const prev = current.current;
      const scale = Math.min(3.5, Math.max(1, prev.scale * factor));
      const ratio = scale / prev.scale;
      const next = {
        scale,
        x: clamp(
          to.x + (prev.x - from.x) * ratio,
          (el.clientWidth * (scale - 1)) / 2,
        ),
        y: clamp(
          to.y + (prev.y - from.y) * ratio,
          (el.clientHeight * (scale - 1)) / 2,
        ),
      };
      current.current = next;
      update(next);
    },
    [],
  );
  const bind = useCallback(
    (el: HTMLDivElement | null) => {
      stage.current = el;
      if (!el) return;
      const wheel = (e: WheelEvent) => {
        if (
          !e.deltaY ||
          (e.target as Element).closest(".stage-hud,.bp-controls")
        )
          return;
        e.preventDefault();
        const r = el.getBoundingClientRect();
        focus(
          Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), 240) * 0.0021),
          {
            x: e.clientX - r.left - r.width / 2,
            y: e.clientY - r.top - r.height / 2,
          },
        );
      };
      el.addEventListener("wheel", wheel, { passive: false });
      const observer = new ResizeObserver(() =>
        focus(1, center, center, false),
      );
      observer.observe(el);
      return () => {
        el.removeEventListener("wheel", wheel);
        observer.disconnect();
        points.current.clear();
        stage.current = null;
      };
    },
    [focus],
  );
  function reset() {
    interrupt.current?.();
    setYaw(0);
    current.current = initial;
    update(initial);
  }
  function position(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - r.left - r.width / 2,
      y: e.clientY - r.top - r.height / 2,
    };
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || points.current.size >= 2) return;
    const button = (e.target as Element).closest("button");
    if (button && !button.matches(".square3,.bp-tile")) return;
    if (!points.current.size) dragged.current = false;
    points.current.set(e.pointerId, position(e));
    if (points.current.size === 2) {
      interrupt.current?.();
      dragged.current = true;
      for (const id of points.current.keys())
        e.currentTarget.setPointerCapture(id);
    }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const active = points.current;
    const prev = active.get(e.pointerId);
    if (!prev) return;
    if (!e.buttons) {
      active.delete(e.pointerId);
      return;
    }
    const next = position(e);
    if (!dragged.current) {
      if (dist(prev, next) < 5) return;
      interrupt.current?.();
      dragged.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    active.set(e.pointerId, next);
    const other = [...active.values()].find((p) => p !== next);
    if (other) {
      const mid = (p: Point) => ({
        x: (p.x + other.x) / 2,
        y: (p.y + other.y) / 2,
      });
      focus(
        dist(next, other) / Math.max(1, dist(prev, other)),
        mid(prev),
        mid(next),
      );
    } else if (current.current.scale > 1 && !e.shiftKey) focus(1, prev, next);
    else {
      const dx =
        ((next.x - prev.x) * Math.PI) /
        Math.min(820, e.currentTarget.clientWidth);
      setYaw((y) => (y + dx) % (2 * Math.PI));
    }
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    points.current.delete(e.pointerId);
  }
  function click(e: MouseEvent<HTMLDivElement>) {
    if (
      dragged.current &&
      e.detail &&
      (e.target as Element).closest(".square3,.bp-tile")
    ) {
      e.preventDefault();
      e.stopPropagation();
    }
  }
  return {
    yaw,
    view,
    stage,
    interrupt,
    interacting: () => points.current.size > 0,
    reset,
    focus,
    scale: view.scale,
    transform: {
      transform:
        "var(--tracking, translate(" +
        view.x +
        "px," +
        view.y +
        "px) scale(" +
        view.scale +
        "))",
    },
    handlers: {
      ref: bind,
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: end,
      onPointerCancel: end,
      onLostPointerCapture: (e: PointerEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) end(e);
      },
      onPointerLeave: (e: PointerEvent<HTMLDivElement>) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) end(e);
      },
      onClickCapture: click,
    },
  };
}
