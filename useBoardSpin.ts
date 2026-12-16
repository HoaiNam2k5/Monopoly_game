import { useRef, useState, type PointerEvent, type MouseEvent } from "react";

export function useBoardSpin() {
  const [yaw, setYaw] = useState(0);
  const start = useRef<{
    id: number;
    x: number;
    yaw: number;
    dragged: boolean;
  } | null>(null);
  const blockClick = useRef(false);
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0) return;
    blockClick.current = false;
    const button = (e.target as Element).closest("button");
    if (button && !button.matches(".square3,.bp-tile")) return;
    start.current = { id: e.pointerId, x: e.clientX, yaw, dragged: false };
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const first = start.current;
    if (!first || first.id !== e.pointerId) return;
    if (!e.buttons) {
      start.current = null;
      return;
    }
    const dx = e.clientX - first.x;
    if (!first.dragged) {
      if (Math.abs(dx) < 6) return;
      first.dragged = blockClick.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    setYaw(
      (first.yaw +
        (dx * Math.PI) / Math.min(820, e.currentTarget.clientWidth)) %
        (2 * Math.PI),
    );
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    if (start.current?.id === e.pointerId) start.current = null;
  }
  function click(e: MouseEvent<HTMLDivElement>) {
    if (blockClick.current && e.detail) {
      e.preventDefault();
      e.stopPropagation();
    }
    blockClick.current = false;
  }
  return {
    yaw,
    reset: () => setYaw(0),
    handlers: {
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: end,
      onPointerCancel: end,
      onLostPointerCapture: (e: PointerEvent<HTMLDivElement>) => {
        // A touch initially captured by a tile transfers to the board on drag.
        if (e.target === e.currentTarget) end(e);
      },
      onPointerLeave: (e: PointerEvent<HTMLDivElement>) => {
        if (!start.current?.dragged) end(e);
      },
      onClickCapture: click,
    },
  };
}
