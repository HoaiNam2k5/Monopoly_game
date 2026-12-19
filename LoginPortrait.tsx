import portrait from "./kitten.webp";
import type { CSSProperties } from "react";

function Paw({ right = false }: { right?: boolean }) {
  return (
    <g transform={right ? "translate(200 0) scale(-1 1)" : undefined}>
      <g
        className="portrait-arm"
        stroke="#79361e"
        strokeWidth="3"
        strokeLinejoin="round"
      >
        <path fill="url(#fur)" d="M-4 207Q3 149 30 110L80 134Q59 168 58 215Z" />
        <path
          d="M12 152q7 4 21 3l-24 11m-5 7q11 5 22 3L1 187"
          fill="#eb852c"
          stroke="none"
        />
        <path
          fill="url(#paw)"
          d="M25 117Q18 107 23 92Q25 78 38 80C44 63 57 62 64 70C80 58 91 73 87 85C104 90 97 110 91 120C78 147 41 148 25 117Z"
        />
        <g fill="#ff9695" stroke="#e97a70" strokeWidth="1.7">
          <ellipse cx="36" cy="94" rx="6" ry="8" />
          <ellipse cx="53" cy="82" rx="6" ry="8" />
          <ellipse cx="73" cy="81" rx="6" ry="8" />
          <ellipse cx="85" cy="98" rx="6" ry="8" />
          <path d="M44 109Q60 87 73 108Q84 125 67 123Q60 119 52 123Q34 127 44 109Z" />
        </g>
      </g>
    </g>
  );
}
export function LoginPortrait({ look }: { look: number }) {
  return (
    <div
      className="login-portrait"
      aria-hidden="true"
      style={{ "--look": look + "deg" } as CSSProperties}
    >
      <img src={portrait} alt="" draggable={false} />
      <svg viewBox="0 0 200 200" focusable="false">
        <defs>
          <linearGradient id="fur">
            <stop stopColor="#ffae49" />
            <stop offset="1" stopColor="#ffda90" />
          </linearGradient>
          <linearGradient id="paw" x2=".2" y2="1">
            <stop stopColor="white" />
            <stop offset="1" stopColor="#ffddb4" />
          </linearGradient>
        </defs>
        <Paw />
        <Paw right />
      </svg>
    </div>
  );
}
