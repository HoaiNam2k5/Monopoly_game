import portrait from "./toan.jpg";
import type { CSSProperties } from "react";

// Local coordinates are mirrored for the right glove.
function Glove({ right = false }: { right?: boolean }) {
  return (
    <g transform={right ? "translate(200 4) scale(-1 1)" : undefined}>
      <g
        className="portrait-arm"
        stroke="#643822"
        strokeWidth="2.4"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          fill="url(#jersey)"
          d="M-21 197 Q-7 144 39 109 L63 134 Q40 162 37 210Z"
        />
        <path
          fill="#ffe18c"
          d="M23 119 Q27 108 38 104 L66 130 Q66 140 54 144Z"
        />
        <path
          fill="url(#glove)"
          d="M30 107 Q24 94 34 82 L45 69 Q51 64 56 69 Q60 73 56 80 Q52 91 56 97 L83 102 L88 111 Q94 117 86 121 L78 122 Q81 128 73 130 L55 130 Q40 124 30 107Z"
        />
        <path
          className="portrait-finger"
          fill="url(#glove)"
          d="M46 85 Q49 79 57 78 L91 79 C101 79 102 92 93 94 L61 96"
        />
        <path
          fill="url(#glove)"
          d="M56 95 L93 94 C102 94 102 107 94 108 L61 109"
        />
        <path
          fill="url(#glove)"
          d="M57 109 L85 108 Q94 108 93 115 Q92 122 84 122 L59 121"
        />
        <path
          fill="none"
          stroke="#fff"
          strokeWidth="3"
          d="M37 90 L46 78 M66 99 L91 98"
        />
        <path
          fill="none"
          stroke="#fff4cf"
          strokeWidth="3"
          d="M27 118 L52 139"
        />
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
          {/* Follow the silhouette in the 1536 × 2048 source as the portrait tilts. */}
          <clipPath id="portrait-outline" clipPathUnits="objectBoundingBox">
            <path
              transform="scale(0.000651041667 0.00048828125)"
              d="M 350 1180 L 407 1085 Q 421 1010 517 985
                 L 658 927 Q 676 916 707 915 L 706 871
                 Q 685 840 672 799 Q 649 809 630 754
                 Q 611 698 643 686 L 649 690
                 Q 634 592 655 548 Q 660 493 709 464
                 Q 758 417 810 412 Q 881 392 938 438
                 Q 1014 475 1041 564 Q 1065 625 1038 706
                 Q 1064 723 1039 781 Q 1023 819 989 815
                 Q 971 855 944 882 L 941 945
                 Q 984 953 1005 984 L 1136 1056
                 Q 1194 1089 1234 1180 Z"
            />
          </clipPath>
          <linearGradient id="jersey" x2=".8" y2=".3">
            <stop stopColor="#b0edff" />
            <stop offset="1" stopColor="#3294ce" />
          </linearGradient>
          <linearGradient id="glove" x2=".2" y2="1">
            <stop stopColor="white" />
            <stop offset="1" stopColor="#ffddb4" />
          </linearGradient>
        </defs>
        <Glove />
        <Glove right />
      </svg>
    </div>
  );
}
