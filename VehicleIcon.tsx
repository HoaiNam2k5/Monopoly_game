// Keep SVG previews available without loading WebGL on the 2D board.
export function VehicleIcon({ ship = 0 }: { ship?: number }) {
  return (
    <svg
      viewBox="0 0 120 55"
      width="100%"
      aria-hidden="true"
      stroke="#35204c"
      strokeWidth="3"
      strokeLinejoin="round"
    >
      {ship === 1 ? (
        <>
          <ellipse cx="60" cy="36" rx="31" ry="15" fill="#8bf9ed" />
          <ellipse cx="60" cy="27" rx="52" ry="16" fill="#6150ad" />
          <path
            d="M8 25C11 9 40 5 60 5s49 4 52 20q-52 12-104 0"
            fill="#42dcbd"
          />
          <ellipse cx="60" cy="15" rx="23" ry="7" fill="#135073" />
          {[21, 40, 60, 80, 99].map((x, i) => (
            <circle
              key={x}
              cx={x}
              cy={25 - 4 * Math.abs(i - 2)}
              r="4"
              strokeWidth="1.6"
              fill="#fff784"
            />
          ))}
        </>
      ) : ship === 2 ? (
        <>
          <path
            d="M28 15Q2 27 5 45L37 31M90 14Q112 12 117 37L89 35"
            fill="#a769fa"
          />
          <path d="M36 11Q70 -1 111 34Q75 55 29 37Z" fill="#fff6dd" />
          <path d="M75 12Q96 17 111 34Q98 42 81 43Z" fill="#944ff4" />
          <path d="M31 18Q16 10 3 23L16 26L6 33Q17 38 31 32" fill="#ffc51b" />
          <circle cx="58" cy="27" r="11" fill="#4ecdea" />
          <circle cx="61" cy="24" r="4" fill="#fff" stroke="none" />
          <path d="M44 31Q30 32 19 51L58 39" fill="#ff73aa" />
        </>
      ) : ship === 3 ? (
        <>
          <path
            d="M16 25Q2 17 11 9Q18 19 38 19Q70 10 92 22Q103 46 67 50Q21 55 16 25"
            fill="#ffcc33"
          />
          <path d="M51 23Q33 27 29 18Q22 41 51 39Q68 37 51 23" fill="#fff8cf" />
          <circle cx="86" cy="22" r="19" fill="#ffdf4a" />
          <ellipse cx="104" cy="28" rx="11" ry="5" fill="#ff813a" />
          <circle cx="88" cy="19" r="3" fill="#35204c" />
          <ellipse cx="80" cy="26" rx="6" ry="3" fill="#ff8c76" stroke="none" />
        </>
      ) : (
        <>
          <path
            d="M42 23L18 4Q2 1 5 9L26 35H94L115 9Q118 1 102 4L78 23"
            fill="#fa5663"
          />
          <path
            d="M10 24Q54 12 110 24Q119 35 100 35H20Q1 35 10 24"
            fill="#ffb842"
          />
          <ellipse cx="60" cy="29" rx="27" ry="21" fill="#ff555a" />
          <circle cx="60" cy="30" r="15" fill="#fff1d2" />
          <ellipse
            cx="60"
            cy="30"
            rx="30"
            ry="5"
            transform="rotate(-23 60 30)"
            fill="#473c78"
          />
          <circle cx="60" cy="30" r="8" fill="#ffcb34" />
        </>
      )}
    </svg>
  );
}
