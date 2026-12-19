import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { X } from "lucide-react";
import { effectText } from "./data";
import type { Card, State } from "./shared";
import "./eventCard.css";

const readMs = 4500;

export function DeckEmblem({ deck }: { deck: Card["deck"] }) {
  const id = useId();
  const luck = deck === "luck";
  return (
    <svg className="deck-emblem" aria-hidden viewBox="0 0 100 100" fill="none">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={luck ? "#a6faff" : "#fffdb0"} />
          <stop offset=".5" stopColor={luck ? "#b887ff" : "#ffcc28"} />
          <stop offset="1" stopColor={luck ? "#5021bc" : "#f47a0b"} />
        </linearGradient>
      </defs>
      <g
        stroke={luck ? "#371477" : "#922e08"}
        strokeWidth="4"
        strokeLinejoin="round"
      >
        {luck ? (
          <>
            <path fill="#ffb740" d="M31 75h38l9 12H22z" />
            <circle cx="50" cy="47" r="34" fill={"url(#" + id + ")"} />
            <path
              d="M56 25Q40 54 72 55A23 23 0 1 1 56 25"
              fill="#fff59c"
              stroke="none"
            />
            <path
              d="M18 48C-9 82 84 63 95 35Q96 27 83 29"
              stroke="#ffde65"
              fill="none"
              strokeLinecap="round"
            />
            <path d="M29 34Q35 23 45 22" stroke="white" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path
              fill="#fffbea"
              d="M32 41L3 30q0 14 9 19l-5 1q3 13 13 15l-4 3q9 10 21 2m31-29 29-11q0 14-9 19l5 1q-3 13-13 15l4 3q-9 10-21 2"
            />
            <circle cx="50" cy="51" r="31" fill="#f78b13" />
            <circle cx="50" cy="47" r="30" fill={"url(#" + id + ")"} />
            <circle
              cx="50"
              cy="47"
              r="23"
              stroke="#fff196"
              strokeWidth="3"
              fill="none"
            />
            <path
              d="M40 39C40 25 64 26 60 40Q59 43 53 47Q49 49 49 53M49 63v.5"
              strokeLinecap="round"
              strokeWidth="8"
              fill="none"
            />
          </>
        )}
      </g>
      <path
        stroke="none"
        fill="#fffde0"
        d="M79 3l3 10 9 3-9 3-3 10-3-10-9-3 9-3zM16 9l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM68 33l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"
      />
    </svg>
  );
}

// A later roll clears the server snapshot. Keep the drawn card readable locally.
export function EventCard({
  draw,
  moving,
}: {
  draw: State["card"];
  moving: boolean;
}) {
  const [shown, show] = useState<State["card"]>(null);
  const pending = useRef<State["card"]>(null);
  const seq = draw?.seq;
  useEffect(() => {
    if (draw) pending.current = draw;
  }, [seq]);
  useEffect(() => {
    if (!pending.current || moving) return;
    const frame = requestAnimationFrame(() => {
      show(pending.current);
      pending.current = null;
    });
    return () => cancelAnimationFrame(frame);
  }, [seq, moving]);
  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => show(null), readMs);
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") show(null);
    };
    window.addEventListener("keydown", close);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", close);
    };
  }, [shown?.seq]);
  if (!shown) return null;
  const { value } = shown;
  const luck = value.deck === "luck";
  return (
    <button
      type="button"
      key={shown.seq}
      className={"bp-card event-ticket bp-" + value.deck}
      style={{ "--reading": readMs + "ms" } as CSSProperties}
      onClick={() => show(null)}
      title="Chạm để đóng"
    >
      <span className="ticket-art">
        <DeckEmblem deck={value.deck} />
        <span>{luck ? "Khí vận" : "Cơ hội"}</span>
      </span>
      <span className="ticket-copy" aria-live="polite">
        {shown.drawnBy && (
          <span className="ticket-owner">{shown.drawnBy} rút thẻ</span>
        )}
        <b>{value.title}</b>
        <span>{value.text}</span>
        <strong>{effectText(value.effect)}</strong>
      </span>
      <X className="ticket-x" aria-label="Đóng thẻ" size={20} />
    </button>
  );
}
