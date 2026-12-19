import { memo } from "react";

// The theatre stretches with the screen. The round stage stays with the podium.
export const AwardsBackdrop = memo(function AwardsBackdrop() {
  return (
    <div className="award-night" aria-hidden="true">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="none">
        <defs>
          <linearGradient id="award-beam" x2="0" y2="1">
            <stop stopColor="#fffbc1" stopOpacity=".82" />
            <stop offset="1" stopColor="#ffb649" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="award-velvet" x2="1" y2=".1">
            {[
              "#600e55",
              "#d83068",
              "#891150",
              "#f63a6c",
              "#77174e",
              "#dd2159",
              "#670c47",
            ].map((color, i) => (
              <stop key={color} offset={i / 6} stopColor={color} />
            ))}
          </linearGradient>
          <pattern
            id="award-windows"
            width="46"
            height="34"
            patternUnits="userSpaceOnUse"
          >
            <rect width="46" height="34" fill="#241758" />
            <path fill="#ffaf77" d="M9 6h6v9H9zM30 22h6v8h-6z" />
            <path fill="#9090f6" d="M22 6h6v9h-6zM3 22h6v8H3z" />
          </pattern>
          <g id="award-wing">
            <path fill="url(#award-beam)" d="M140 54h23L985 715H380z" />
            <path
              fill="url(#award-beam)"
              opacity=".44"
              d="M420 34h15L690 720H90z"
            />
            <path
              fill="#562472"
              d="M0 605h100V475h65v45h55v110h60V488h50v-60h40v60h35v105h135V465h98v211h84v110H0z"
            />
            <path
              fill="url(#award-windows)"
              d="M0 544h85v-94h55v136h60v60h130v-80h80v67h85V530h45v125h89v-54h93v187H0z"
            />
            <path
              fill="url(#award-velvet)"
              stroke="#ffbd54"
              strokeWidth="5"
              d="M-4 -8H560Q410 117 214 102Q174 308 42 381Q98 540 54 781H-5z"
            />
            <path
              fill="none"
              stroke="#ffe08c"
              strokeWidth="6"
              d="M0 381l48 -8M0 398l54 -9M0 292Q174 223 214 102Q375 97 484 0"
            />
            <path
              fill="none"
              stroke="#401345"
              strokeWidth="4"
              d="M21 0Q230 300 647 0"
            />
            {Array.from({ length: 22 }, (_, i) => {
              const t = (i + 1) / 23;
              return (
                <circle
                  key={i}
                  cx={21 + 418 * t + 208 * t * t}
                  cy={600 * t * (1 - t)}
                  r="6"
                  fill="#fff6ac"
                  className="award-bulb"
                />
              );
            })}
          </g>
        </defs>
        <use href="#award-wing" />
        <use href="#award-wing" transform="translate(1440) scale(-1 1)" />
        <path
          fill="#241344"
          stroke="#fa658f"
          strokeWidth="8"
          d="M-10 706Q720 632 1450 706V910H-10z"
        />
        <path
          fill="#3a1b64"
          stroke="#ffbf5b"
          strokeWidth="4"
          d="M-10 733Q720 655 1450 733V910H-10z"
        />
        <path
          fill="#bd2767"
          stroke="#ffae63"
          strokeWidth="6"
          d="M534 690Q720 682 906 690L1230 906H210z"
        />
        {Array.from({ length: 33 }, (_, i) => (
          <circle
            key={i}
            className="award-bulb"
            fill="#fff5b5"
            cx={16 + i * 44}
            cy={784 + 0.19 * (i - 16) ** 2}
            r="6"
          />
        ))}
      </svg>
    </div>
  );
});
