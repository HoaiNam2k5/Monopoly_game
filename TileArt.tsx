import { memo } from "react";
import type { Tile } from "./shared";
import "./tileArt.css";

const ink = "#432648";
const scenes = {
  dalat: ["#8cd5ff", "#ae9bda", "#367465", "#6bba6c"],
  hoian: ["#7351ac", "#db638e", "#61397c", "#286eae"],
  dragon: ["#66dacd", "#7baec2", "#226d76", "#66ad62"],
  space: ["#241653", "#62419b", "#a063cf", "#693eb8"],
};
type Theme = keyof typeof scenes;
const star = (
  <path
    d="M0 -6 1.8 -1.6 6 0 1.8 1.7 0 6 -1.7 1.7 -6 0 -1.7 -1.6Z"
    fill="#fff9a3"
  />
);
const pine = (
  <g stroke="#174d55" strokeLinejoin="round" strokeWidth="1">
    <path d="M0 0V-12" strokeWidth="2" />
    <path d="M0-26 -6-14H-3L-9-4H9L3-14H6Z" fill="#158875" />
    <path d="M0-24 -5-14 0-16 -6-6 0-9Z" fill="#a6e863" stroke="none" />
  </g>
);
function Backdrop({ theme, id }: { theme: Theme; id: number }) {
  const [sky, haze, ridge, grass] = scenes[theme];
  const night = theme === "space";
  return (
    <>
      <rect width="104" height="40" fill={sky} />
      <path d="M0 22Q29 3 59 16T104 8V40H0Z" fill={haze} opacity=".55" />
      <circle
        cx={id % 2 ? 21 : 84}
        cy="13"
        r="10"
        fill="#fff3ba"
        opacity=".35"
      />
      <circle
        cx={id % 2 ? 21 : 84}
        cy="13"
        r="7"
        fill={night ? "#fc7bb5" : "#ffed93"}
      />
      {night ? (
        <>
          <path d="M-4 39Q56 13 110 34V40H-4" fill={grass} />
          <path
            d="M0 37Q56 14 104 33"
            fill="none"
            stroke="#dfb6ff"
            strokeWidth="2"
          />
          {[7, 34, 62, 76, 95, 21, 88].map((x, i) => (
            <g
              key={x}
              transform={`translate(${x} ${4 + ((i * 11 + id) % 25)}) scale(${i % 2 ? 0.4 : 0.74})`}
            >
              {star}
            </g>
          ))}
        </>
      ) : (
        <>
          <path
            fill="#fff9ed"
            opacity=".88"
            d="M0 12h6q3-10 9-4 7 0 7 5H0M78 17q1-6 7-5 6-12 12-1 7-1 7 6Z"
          />
          <path
            d="M0 22 12 15 23 23 34 11 48 22 63 13 77 25 91 12 104 22V40H0Z"
            fill={haze}
          />
          <path d="M0 17Q18 34 41 23T86 24L104 15V40H0Z" fill={ridge} />
          <path d="M0 32Q26 25 49 32T104 27V40H0Z" fill={grass} />
          {theme === "hoian" ? (
            <>
              <path
                d="M0 1Q52 17 104 1"
                stroke={ink}
                strokeWidth="2"
                fill="none"
              />
              {[7, 21, 83, 97].map((x, i) => (
                <g
                  key={x}
                  transform={`translate(${x} ${i === 1 || i === 2 ? 12 : 9})`}
                >
                  <path d="M0-6V9" stroke="#ffcf41" strokeWidth="2" />
                  <ellipse
                    rx="4"
                    ry="5"
                    fill={i % 2 ? "#ffad29" : "#ff465a"}
                    stroke="#702254"
                  />
                  <ellipse rx="1.6" ry="4" fill="#ffec7b" />
                </g>
              ))}
            </>
          ) : (
            [3, 13, 26, 82, 94, 103].map((x, i) => (
              <g
                key={x}
                transform={`translate(${x} ${36 - (i % 3) * 2}) scale(${0.42 + ((i + id) % 4) * 0.16})`}
              >
                {pine}
              </g>
            ))
          )}
        </>
      )}
    </>
  );
}

// Each motif uses local coordinates around the centre of a 104 × 40 panorama.
function SpecialTile({ tile: t }: { tile: Tile }) {
  const i = t.id;
  const accent = ["#ff5764", "#ff9e23", "#bf65ee", "#1bc7ca"][i % 4];
  switch (t.kind) {
    case "start":
      return (
        <>
          <path d="M-14 16V-15L15-12V6L-14 3" fill="#fffbea" />
          <path
            fill={ink}
            stroke="none"
            d="M-13-14l9 1v8l-9-1M-4-5l9 1v8l-9-1M5-12l9 1v8l-9-1"
          />
        </>
      );
    case "tax":
      return (
        <>
          <path
            fill="#ffbd22"
            d="M-7-6 -11-15 -3-12 1-16 10-14 6-6Q28 16 1 16T-7-6Z"
          />
          <path
            d="M-7-6H7M0-2V13M5 0Q-9-3-4 5L4 7Q8 13-5 11"
            fill="none"
            strokeWidth="3"
          />
        </>
      );
    case "park":
      return (
        <>
          <rect x="-16" y="-16" width="32" height="32" rx="6" fill="#2c79f6" />
          <path
            d="M-5 10V-9H2C11-9 11 3 2 3H-5"
            stroke="white"
            strokeWidth="5"
            fill="none"
          />
        </>
      );
    case "jail":
    case "visit":
      return (
        <>
          <rect x="-16" y="-13" width="32" height="28" rx="4" fill="#a195b6" />
          <rect x="-12" y="-9" width="24" height="17" fill="#33244c" />
          <path stroke="#e6dfff" strokeWidth="3" d="M-7-9V8M0-9V8M7-9V8" />
          <path
            d="M-18-12H18"
            stroke={t.kind === "jail" ? "#ff493c" : "#ffc91e"}
            strokeWidth="5"
          />
        </>
      );
    case "rail":
      return (
        <>
          <rect x="-16" y="-15" width="32" height="27" rx="6" fill={accent} />
          <rect x="-12" y="-10" width="24" height="11" rx="2" fill="#ccf9ff" />
          <path d="M0-10V1M-9 12l-5 5M9 12l5 5" strokeWidth="3" />
          <circle cx="-9" cy="7" r="3" fill="#ffeb6d" />
          <circle cx="9" cy="7" r="3" fill="#ffeb6d" />
        </>
      );
    case "utility":
      return i === 12 ? (
        <path fill="#ffec35" d="M0-17 13-17 4-4H14L-8 17 -4 3H-15Z" />
      ) : (
        <>
          <path d="M0-17Q-28 15 0 16Q28 15 0-17" fill="#20baff" />
          <path d="M-7 3q0 5 4 6" stroke="white" strokeWidth="3" />
        </>
      );
    case "chance":
      return (
        <>
          <rect
            x="-13"
            y="-15"
            width="26"
            height="31"
            rx="4"
            fill="#ffb625"
            transform="rotate(10)"
          />
          <path
            d="M-6-6Q-5-13 3-10T2 0Q-1 1-1 4M-1 10h.2"
            stroke="#fff"
            strokeWidth="5"
            fill="none"
          />
        </>
      );
    case "luck":
      return (
        <>
          <circle r="15" fill="#9c4aca" />
          <g transform="scale(2)" stroke="none">
            {star}
          </g>
          <g transform="translate(15 -10)" stroke="none">
            {star}
          </g>
        </>
      );
  }
}

// Rows in the transparent 6 × 6 Blender sheet, keyed by board position.
const landmarks: Record<Theme, Record<number, number>> = {
  dalat: {
    1: 13,
    3: 15,
    6: 9,
    8: 10,
    9: 11,
    11: 18,
    13: 19,
    14: 20,
    16: 0,
    18: 2,
    19: 1,
    21: 16,
    23: 16,
    24: 12,
    26: 35,
    27: 0,
    29: 1,
    31: 17,
    32: 17,
    34: 17,
    37: 15,
    39: 13,
  },
  hoian: {
    1: 21,
    3: 12,
    6: 18,
    8: 19,
    9: 18,
    11: 35,
    13: 23,
    14: 35,
    16: 4,
    18: 21,
    19: 3,
    21: 22,
    23: 22,
    24: 22,
    26: 16,
    27: 23,
    29: 19,
    31: 3,
    32: 5,
    34: 4,
    37: 18,
    39: 19,
  },
  space: {
    1: 28,
    3: 27,
    6: 24,
    8: 25,
    9: 26,
    11: 29,
    13: 27,
    14: 31,
    16: 30,
    18: 29,
    19: 28,
    21: 30,
    23: 28,
    24: 27,
    26: 33,
    27: 26,
    29: 33,
    31: 30,
    32: 28,
    34: 32,
    37: 27,
    39: 31,
  },
  dragon: {
    1: 15,
    3: 13,
    6: 20,
    8: 20,
    9: 19,
    11: 14,
    13: 14,
    14: 14,
    16: 6,
    18: 7,
    19: 8,
    21: 34,
    23: 34,
    24: 34,
    26: 6,
    27: 7,
    29: 8,
    31: 17,
    32: 17,
    34: 17,
    37: 7,
    39: 8,
  },
};
export const TileArt = memo(
  function TileArt({
    tile,
    theme,
    compact,
  }: {
    tile: Tile;
    theme: string;
    compact?: boolean;
  }) {
    if (tile.kind === "land") {
      const index = landmarks[theme as Theme][tile.id];
      return (
        <div
          className="tile-art miniature"
          aria-hidden="true"
          data-model={index}
          style={{
            backgroundPosition:
              (index % 6) * 20 + "% " + Math.floor(index / 6) * 20 + "%",
          }}
        />
      );
    }
    return (
      <svg
        className="tile-art"
        aria-hidden="true"
        viewBox={compact ? "32 0 40 40" : "0 0 104 40"}
        preserveAspectRatio="none"
      >
        <Backdrop theme={theme as Theme} id={tile.id} />
        <g
          transform="translate(52 20)"
          stroke={ink}
          strokeWidth="2.2"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <SpecialTile tile={tile} />
        </g>
      </svg>
    );
  },
  (a, b) =>
    a.tile.id === b.tile.id && a.theme === b.theme && a.compact === b.compact,
);
