"use client";

import { useMemo } from "react";

type SwarmHeart = {
  id: number;
  leftPct: number;
  bottomPct: number;
  size: number;
  riseVh: number;
  driftX: number;
  swayX: number;
  spin: number;
  delay: number;
  duration: number;
  peakOpacity: number;
  blurPx: number;
  tone: number;
};

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SWARM_COUNT = 84;
export const SWARM_LIFETIME_MS = 5200;

/**
 * Dense, dreamy swarm of glowing hearts rising from the bottom of the screen
 * upward and fading out when the envelope is opened.
 */
export function HeartSwarm({
  triggerId,
  colors,
}: {
  triggerId: number;
  colors: string[];
}) {
  const hearts = useMemo<SwarmHeart[]>(() => {
    if (triggerId <= 0) return [];
    const rng = mulberry32(triggerId * 9973 + 131);
    return Array.from({ length: SWARM_COUNT }, (_, i) => {
      const layer = i % 3; // 0 = soft background bokeh, 1 = mid, 2 = crisp foreground
      const size =
        layer === 0
          ? 24 + rng() * 20
          : layer === 1
            ? 14 + rng() * 16
            : 10 + rng() * 14;
      const delay = 0.08 + Math.pow(rng(), 1.15) * 1.95;
      const duration = 2.1 + rng() * 1.35;
      return {
        id: i,
        leftPct: 2 + rng() * 96,
        bottomPct: -6 + rng() * 16,
        size,
        riseVh: 78 + rng() * 44,
        driftX: (rng() - 0.5) * 130,
        swayX: (rng() - 0.5) * 65,
        spin: (rng() - 0.5) * 48,
        delay,
        duration,
        peakOpacity: layer === 0 ? 0.52 + rng() * 0.25 : 0.72 + rng() * 0.25,
        blurPx: layer === 0 ? 1.4 + rng() * 1.6 : layer === 1 ? 0.35 : 0,
        tone: Math.floor(rng() * 5),
      };
    });
  }, [triggerId]);

  if (triggerId <= 0 || hearts.length === 0) return null;

  const palette = colors.length
    ? colors
    : ["#e79aa8", "#f7b2c0", "#fff2e2", "#d95b78", "#f2859d"];

  return (
    <div className="heart-swarm" aria-hidden="true">
      {hearts.map((h, idx) => (
        <span
          key={`${triggerId}-${h.id}`}
          className={`swarm-heart ${idx % 2 === 1 ? "swarm-heart-desktop" : ""}`}
          style={{
            left: `${h.leftPct}%`,
            bottom: `${h.bottomPct}%`,
            width: h.size,
            height: h.size,
            color: palette[h.tone % palette.length],
            animationDelay: `${h.delay}s`,
            animationDuration: `${h.duration}s`,
            ["--rise-vh" as string]: `${h.riseVh}dvh`,
            ["--drift-x" as string]: `${h.driftX}px`,
            ["--sway-x" as string]: `${h.swayX}px`,
            ["--spin" as string]: `${h.spin}deg`,
            ["--peak-opacity" as string]: h.peakOpacity,
            ["--blur" as string]: `${h.blurPx}px`,
          }}
        >
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 21.35 10.55 20.03C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z" />
          </svg>
        </span>
      ))}
    </div>
  );
}
