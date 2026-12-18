import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Socket } from "socket.io-client";
import type { ChatLine } from "./shared";

function Reaction({ line, done }: { line: ChatLine; done: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const seats = Array.from(
      document.querySelectorAll<HTMLElement>(".corner-cast [data-player]"),
    );
    const from = seats
      .find((s) => s.dataset.player === line.sender)
      ?.getBoundingClientRect();
    const to = seats
      .find((s) => s.dataset.player === line.target)
      ?.getBoundingClientRect();
    if (!from || (line.target && !to)) return done();
    const limit = (x: number, w: number, viewport: number) =>
      Math.min(viewport - w / 2 - 6, Math.max(w / 2 + 6, x));
    const width = el.offsetWidth,
      height = el.offsetHeight;
    const point = (x: number, y: number, extra = "") =>
      `translate(${limit(x, width, innerWidth)}px,${limit(y, height, innerHeight)}px) ${extra}`;
    const x = from.left + from.width / 2,
      y = from.top + from.height / 2;
    let anim: Animation;
    if (to) {
      const tx = to.left + to.width / 2,
        ty = to.top + to.height / 2;
      const rise = Math.min(150, innerHeight * 0.18);
      const arc = (y + ty) / 2 < rise ? rise : -rise;
      const frames = Array.from({ length: 21 }, (_, i) => {
        const t = i / 20;
        return {
          offset: t * 0.72,
          transform: point(
            x + (tx - x) * t,
            y + (ty - y) * t + arc * 4 * t * (1 - t),
            `rotate(${t * 360}deg) scale(${0.7 + 0.54 * Math.sin(t * Math.PI)})`,
          ),
        };
      });
      anim = el.animate(
        [
          ...frames,
          {
            offset: 0.82,
            transform: point(tx, ty, "rotate(360deg) scale(1.45)"),
            opacity: 1,
          },
          { transform: point(tx, ty, "rotate(380deg) scale(.6)"), opacity: 0 },
        ],
        { duration: 1150, fill: "both" },
      );
    } else {
      const top =
        from.bottom + height + 10 > innerHeight
          ? from.top - height / 2 - 8
          : from.bottom + height / 2 + 8;
      anim = el.animate(
        [
          { transform: point(x, top + 6, "scale(.7)"), opacity: 0 },
          { offset: 0.08, transform: point(x, top), opacity: 1 },
          { offset: 0.85, transform: point(x, top), opacity: 1 },
          { transform: point(x, top - 6), opacity: 0 },
        ],
        { duration: 2400, fill: "both" },
      );
    }
    anim.onfinish = done;
    return () => anim.cancel();
  }, [line]);
  return (
    <div
      ref={ref}
      aria-hidden
      className={line.target ? "table-throw" : "table-bubble"}
    >
      {line.text}
    </div>
  );
}

// Listen only to live messages. Rejoining a room must not replay chat history.
export function TableReactions({ socket }: { socket: Socket }) {
  const [items, set] = useState<ChatLine[]>([]);
  useEffect(() => {
    const receive = (_room: string, line: ChatLine) => {
      if (document.hidden) return;
      set((old) => [
        ...old
          .filter((m) => m.target || line.target || m.sender !== line.sender)
          .slice(-7),
        line,
      ]);
    };
    socket.on("chatLine", receive);
    return () => {
      socket.off("chatLine", receive);
    };
  }, [socket]);
  return createPortal(
    items.map((line) => (
      <Reaction
        key={line.id}
        line={line}
        done={() => set((old) => old.filter((m) => m.id !== line.id))}
      />
    )),
    document.body,
  );
}
