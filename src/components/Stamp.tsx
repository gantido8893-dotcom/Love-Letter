import { useId } from "react";
import type { StampId } from "@/lib/card";

type Props = {
  id: StampId;
  accent?: string;
  className?: string;
};

export function Stamp({ id, accent = "#b93550", className = "" }: Props) {
  const uid = useId().replace(/:/g, "");
  const common = {
    viewBox: "0 0 120 120",
    className,
    role: "img" as const,
    "aria-label": id === "doom-helmet" ? "Dr. Doom helmet seal" : "Heart stamp",
  };

  if (id === "doom-helmet") {
    const hoodGrad = `${uid}-doom-hood`;
    const steelGrad = `${uid}-doom-steel`;
    const rimGrad = `${uid}-doom-rim`;
    return (
      <svg {...common}>
        <defs>
          <radialGradient id={rimGrad} cx="38%" cy="32%" r="70%">
            <stop offset="0%" stopColor="#3fa56e" />
            <stop offset="65%" stopColor="#1b5e3c" />
            <stop offset="100%" stopColor="#0d2f1e" />
          </radialGradient>
          <linearGradient id={hoodGrad} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2c8c58" />
            <stop offset="55%" stopColor="#175232" />
            <stop offset="100%" stopColor="#0b2818" />
          </linearGradient>
          <linearGradient id={steelGrad} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#eef3f7" />
            <stop offset="48%" stopColor="#9eaab5" />
            <stop offset="100%" stopColor="#58636e" />
          </linearGradient>
        </defs>

        {/* Emerald metallic crest seal base */}
        <circle cx="60" cy="60" r="54" fill={`url(#${rimGrad})`} stroke="#d4af5a" strokeWidth="2.4" />
        <circle cx="60" cy="60" r="48" fill="#0d1713" stroke="#d4af5a" strokeWidth="0.9" strokeDasharray="3 2.5" opacity="0.85" />

        {/* Draped Latverian hood */}
        <path
          d="M60 15 C41 15 26 29 24 52 C22 72 25 89 34 99 L86 99 C95 89 98 72 96 52 C94 29 79 15 60 15 Z"
          fill={`url(#${hoodGrad})`}
          stroke="#0a1f13"
          strokeWidth="1.5"
        />
        {/* Inner hood shadow recess */}
        <path
          d="M60 22 C45 22 33 34 32 54 C31 72 35 86 41 94 L79 94 C85 86 89 72 88 54 C87 34 75 22 60 22 Z"
          fill="#09150f"
        />

        {/* Steel helmet / mask */}
        <path
          d="M60 28 L42 36 L37 54 L39 76 L51 90 L69 90 L81 76 L83 54 L78 36 Z"
          fill={`url(#${steelGrad})`}
          stroke="#2c333a"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Center brow crest & forehead plate */}
        <path d="M60 28 L60 54" stroke="#39424b" strokeWidth="1.4" />
        <path d="M40 48 L60 55 L80 48" fill="none" stroke="#2f3740" strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M42 46 L60 52 L78 46" fill="none" stroke="#f5f8fa" strokeWidth="0.9" opacity="0.65" />

        {/* Glowing fierce eyes */}
        <path d="M43 52 L55 56 L45 58 Z" fill="#b7ffd8" />
        <path d="M77 52 L65 56 L75 58 Z" fill="#b7ffd8" />
        <path d="M41 51 L56 56 L44 59 Z" fill="none" stroke="#182026" strokeWidth="1.4" />
        <path d="M79 51 L64 56 L76 59 Z" fill="none" stroke="#182026" strokeWidth="1.4" />

        {/* Cheek rivets & armor panel lines */}
        <path d="M39 62 L46 66 L48 84" fill="none" stroke="#3a434d" strokeWidth="1.1" />
        <path d="M81 62 L74 66 L72 84" fill="none" stroke="#3a434d" strokeWidth="1.1" />
        <circle cx="43" cy="39" r="1.4" fill="#3a434d" />
        <circle cx="77" cy="39" r="1.4" fill="#3a434d" />
        <circle cx="41" cy="72" r="1.4" fill="#3a434d" />
        <circle cx="79" cy="72" r="1.4" fill="#3a434d" />

        {/* Iconic slotted mouth grille */}
        <path
          d="M49 69 L71 69 L68 84 L52 84 Z"
          fill="#20262c"
          stroke="#4d5762"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <g stroke="#9fb0be" strokeWidth="1.35" strokeLinecap="round">
          <line x1="53" y1="71.5" x2="53.5" y2="81.5" />
          <line x1="56.5" y1="71.5" x2="56.8" y2="81.5" />
          <line x1="60" y1="71.5" x2="60" y2="81.5" />
          <line x1="63.5" y1="71.5" x2="63.2" y2="81.5" />
          <line x1="67" y1="71.5" x2="66.5" y2="81.5" />
        </g>

        {/* Gold cloak clasps */}
        <circle cx="33" cy="91" r="4.2" fill="#d4af5a" stroke="#634b19" strokeWidth="1" />
        <circle cx="87" cy="91" r="4.2" fill="#d4af5a" stroke="#634b19" strokeWidth="1" />
      </svg>
    );
  }

  if (id === "botanical") {
    return (
      <svg {...common}>
        <circle cx="60" cy="60" r="54" fill="#f4e7cf" stroke={accent} strokeWidth="2" />
        <circle cx="60" cy="60" r="48" fill="none" stroke={accent} strokeWidth="0.9" strokeDasharray="2 3" opacity="0.7" />
        <g stroke={accent} strokeWidth="1.6" fill="none" strokeLinecap="round">
          <path d="M38 94 C20 76 20 44 38 26" />
          <path d="M82 94 C100 76 100 44 82 26" />
        </g>
        <g fill={accent} opacity="0.85">
          <ellipse cx="30" cy="76" rx="6" ry="3" transform="rotate(-35 30 76)" />
          <ellipse cx="25" cy="64" rx="6" ry="3" transform="rotate(-15 25 64)" />
          <ellipse cx="24" cy="50" rx="6" ry="3" transform="rotate(12 24 50)" />
          <ellipse cx="29" cy="38" rx="6" ry="3" transform="rotate(35 29 38)" />
          <ellipse cx="90" cy="76" rx="6" ry="3" transform="rotate(35 90 76)" />
          <ellipse cx="95" cy="64" rx="6" ry="3" transform="rotate(15 95 64)" />
          <ellipse cx="96" cy="50" rx="6" ry="3" transform="rotate(-12 96 50)" />
          <ellipse cx="91" cy="38" rx="6" ry="3" transform="rotate(-35 91 38)" />
        </g>
        <path
          d="M60 84 C42 72 38 60 44 52 C49 45 57 47 60 53 C63 47 71 45 76 52 C82 60 78 72 60 84 Z"
          fill={accent}
        />
        <path d="M52 55 C54 52 57 52 59 54" stroke="#f4e7cf" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.7" />
        <text x="60" y="102" textAnchor="middle" fontSize="7" letterSpacing="2" fill={accent} fontFamily="serif">
          WITH LOVE
        </text>
      </svg>
    );
  }

  if (id === "postmark") {
    return (
      <svg {...common}>
        <circle cx="60" cy="60" r="52" fill="#f2e5cb" stroke={accent} strokeWidth="2.4" />
        <circle cx="60" cy="60" r="45" fill="none" stroke={accent} strokeWidth="1" />
        <circle cx="60" cy="60" r="35" fill="none" stroke={accent} strokeWidth="0.8" strokeDasharray="3 2" />
        <g stroke={accent} strokeWidth="1.4" fill="none" opacity="0.8">
          <path d="M12 45 Q24 40 36 45 T60 45" />
          <path d="M12 53 Q24 48 36 53 T60 53" />
          <path d="M60 68 Q72 63 84 68 T108 68" />
          <path d="M60 76 Q72 71 84 76 T108 76" />
        </g>
        <path
          d="M60 79 C47 70 44 61 48 55 C52 50 58 51 60 56 C62 51 68 50 72 55 C76 61 73 70 60 79 Z"
          fill={accent}
          opacity="0.9"
        />
        <text x="60" y="34" textAnchor="middle" fontSize="7.5" letterSpacing="2.4" fill={accent} fontFamily="monospace">
          POSTED
        </text>
        <text x="60" y="95" textAnchor="middle" fontSize="7" letterSpacing="1.8" fill={accent} fontFamily="monospace">
          FOR YOU
        </text>
      </svg>
    );
  }

  if (id === "ribbon") {
    return (
      <svg {...common}>
        <circle cx="60" cy="60" r="52" fill="#f4e7cf" stroke={accent} strokeWidth="1.5" opacity="0.95" />
        <g fill={accent} opacity="0.85">
          <path d="M60 42 C46 26 30 30 36 42 C42 52 54 48 60 45 Z" />
          <path d="M60 42 C74 26 90 30 84 42 C78 52 66 48 60 45 Z" />
          <path d="M56 45 L44 82 L52 78 L57 86 L61 48 Z" />
          <path d="M64 45 L76 82 L68 78 L63 86 L59 48 Z" />
        </g>
        <path
          d="M60 92 C43 80 39 67 45 59 C50 53 57 55 60 61 C63 55 70 53 75 59 C81 67 77 80 60 92 Z"
          fill={accent}
        />
        <circle cx="60" cy="45" r="5" fill="#f4e7cf" stroke={accent} strokeWidth="1.5" />
        <path d="M50 63 C52 60 55 59 58 61" stroke="#f4e7cf" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.7" />
      </svg>
    );
  }

  if (id === "minimal") {
    return (
      <svg {...common}>
        <circle cx="60" cy="60" r="50" fill="#f4e7cf" stroke={accent} strokeWidth="1" strokeDasharray="3 4" opacity="0.85" />
        <path
          d="M60 86 C41 73 36 61 42 52 C47 45 56 47 60 54 C64 47 73 45 78 52 C84 61 79 73 60 86 Z"
          fill="none"
          stroke={accent}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M60 86 C60 74 60 64 60 54" stroke={accent} strokeWidth="0.9" opacity="0.45" />
      </svg>
    );
  }

  // Classic heart wax seal
  return (
    <svg {...common}>
      <defs>
        <radialGradient id={`${uid}-waxGrad`} cx="38%" cy="32%" r="70%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.82" />
          <stop offset="65%" stopColor={accent} />
          <stop offset="100%" stopColor="#5c1426" />
        </radialGradient>
      </defs>
      <path
        d="M60 7 C69 10 73 6 81 11 C89 15 89 12 96 19 C103 26 100 28 105 36 C110 44 106 48 111 56 C116 65 111 69 112 78 C112 88 107 90 101 97 C94 104 91 101 82 107 C73 113 69 108 60 113 C51 109 47 113 38 107 C29 102 26 104 19 97 C12 90 15 87 9 78 C4 69 9 65 8 56 C13 48 10 44 15 36 C20 28 17 26 24 19 C31 12 31 15 39 11 C47 6 51 10 60 7 Z"
        fill={`url(#${uid}-waxGrad)`}
        stroke="#4c0f20"
        strokeWidth="1.2"
      />
      <circle cx="60" cy="60" r="42" fill="none" stroke="#f4c9d0" strokeWidth="1" opacity="0.4" />
      <circle cx="60" cy="60" r="37" fill="none" stroke="#3d0a18" strokeWidth="1.8" opacity="0.5" />
      <path
        d="M60 85 C41 73 37 61 43 53 C49 46 57 48 60 55 C63 48 71 46 77 53 C83 61 79 73 60 85 Z"
        fill="#f6d0d7"
        opacity="0.92"
      />
      <path
        d="M60 83 C45 72 41 61 46 55 C51 50 57 52 60 58"
        fill="none"
        stroke="#8d2440"
        strokeWidth="1.3"
        opacity="0.45"
      />
      <path d="M48 55 C50 52 54 51 57 53" fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
    </svg>
  );
}
