"use client";

import { motion } from "framer-motion";
import { Stamp } from "./Stamp";
import type { StampId, ThemeId } from "@/lib/card";

type BurstHeart = {
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  size: number;
  rotate: number;
  delay: number;
  duration: number;
  peakOpacity: number;
  tone: number;
};

// Varied sizes (tiny 11px sparkles to large 54px hearts) bursting from the opened envelope.
const BURST_HEARTS: BurstHeart[] = [
  { x0: -6, y0: 4, dx: -18, dy: -260, size: 52, rotate: -14, delay: 0.22, duration: 1.15, peakOpacity: 0.96, tone: 0 },
  { x0: 14, y0: 0, dx: 54, dy: -290, size: 44, rotate: 18, delay: 0.26, duration: 1.12, peakOpacity: 0.92, tone: 1 },
  { x0: -28, y0: 8, dx: -95, dy: -235, size: 38, rotate: -24, delay: 0.24, duration: 1.08, peakOpacity: 0.9, tone: 2 },
  { x0: 2, y0: 10, dx: 12, dy: -330, size: 56, rotate: 8, delay: 0.32, duration: 1.1, peakOpacity: 0.95, tone: 0 },
  { x0: 36, y0: 12, dx: 125, dy: -220, size: 34, rotate: 26, delay: 0.28, duration: 1.05, peakOpacity: 0.88, tone: 0 },
  { x0: -48, y0: 14, dx: -145, dy: -195, size: 28, rotate: -30, delay: 0.3, duration: 1.0, peakOpacity: 0.85, tone: 1 },
  { x0: -14, y0: -4, dx: -48, dy: -310, size: 30, rotate: -12, delay: 0.35, duration: 1.05, peakOpacity: 0.92, tone: 2 },
  { x0: 22, y0: -6, dx: 82, dy: -270, size: 26, rotate: 16, delay: 0.36, duration: 1.02, peakOpacity: 0.9, tone: 1 },
  { x0: -64, y0: 18, dx: -175, dy: -155, size: 22, rotate: -34, delay: 0.34, duration: 0.95, peakOpacity: 0.82, tone: 0 },
  { x0: 56, y0: 16, dx: 168, dy: -165, size: 24, rotate: 32, delay: 0.33, duration: 0.98, peakOpacity: 0.85, tone: 2 },
  { x0: 0, y0: 2, dx: -6, dy: -200, size: 20, rotate: -6, delay: 0.2, duration: 0.9, peakOpacity: 0.95, tone: 2 },
  { x0: -34, y0: 2, dx: -78, dy: -265, size: 18, rotate: -20, delay: 0.38, duration: 0.98, peakOpacity: 0.88, tone: 0 },
  { x0: 32, y0: 4, dx: 96, dy: -245, size: 19, rotate: 22, delay: 0.4, duration: 0.96, peakOpacity: 0.88, tone: 1 },
  { x0: -18, y0: 14, dx: -36, dy: -175, size: 15, rotate: -15, delay: 0.25, duration: 0.88, peakOpacity: 0.9, tone: 1 },
  { x0: 18, y0: 14, dx: 42, dy: -185, size: 14, rotate: 15, delay: 0.27, duration: 0.88, peakOpacity: 0.9, tone: 2 },
  { x0: -52, y0: 6, dx: -130, dy: -250, size: 16, rotate: -28, delay: 0.42, duration: 0.94, peakOpacity: 0.84, tone: 2 },
  { x0: 48, y0: 6, dx: 140, dy: -230, size: 15, rotate: 28, delay: 0.44, duration: 0.92, peakOpacity: 0.84, tone: 0 },
  { x0: -8, y0: 18, dx: -62, dy: -345, size: 32, rotate: -18, delay: 0.45, duration: 0.98, peakOpacity: 0.86, tone: 1 },
  { x0: 8, y0: 16, dx: 64, dy: -340, size: 40, rotate: 14, delay: 0.42, duration: 1.0, peakOpacity: 0.88, tone: 0 },
  { x0: -78, y0: 20, dx: -190, dy: -120, size: 13, rotate: -38, delay: 0.36, duration: 0.86, peakOpacity: 0.78, tone: 1 },
  { x0: 76, y0: 20, dx: 188, dy: -130, size: 12, rotate: 36, delay: 0.38, duration: 0.86, peakOpacity: 0.78, tone: 2 },
  { x0: -24, y0: -10, dx: -26, dy: -285, size: 11, rotate: -10, delay: 0.48, duration: 0.88, peakOpacity: 0.92, tone: 2 },
  { x0: 26, y0: -8, dx: 28, dy: -295, size: 12, rotate: 12, delay: 0.5, duration: 0.88, peakOpacity: 0.92, tone: 1 },
  { x0: 0, y0: -12, dx: 4, dy: -240, size: 24, rotate: 4, delay: 0.52, duration: 0.9, peakOpacity: 0.9, tone: 2 },
];

export function Envelope({
  theme = "classic",
  stamp,
  accent,
  heartColors,
  opening,
  onOpen,
}: {
  theme?: ThemeId;
  stamp: StampId;
  accent: string;
  heartColors?: string[];
  opening: boolean;
  onOpen: () => void;
}) {
  const palette = heartColors?.length ? heartColors : [accent, "#f79cac", "#fff2e2"];

  return (
    <motion.button
      type="button"
      onClick={onOpen}
      disabled={opening}
      aria-label="Open the envelope"
      className="envelope-button"
      data-theme={theme}
      initial={{ opacity: 0, y: 24, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      whileHover={opening ? undefined : { y: -6, rotate: -0.8 }}
      whileTap={opening ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.div
        className="envelope"
        animate={opening ? { opacity: 0, scale: 1.08, y: -14 } : { opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.72, ease: "easeInOut" }}
      >
        <div className="envelope-back" />
        <div className="envelope-inner" />
        <motion.div
          className="envelope-flap"
          animate={opening ? { rotateX: 178 } : { rotateX: 0 }}
          transition={{ duration: 0.62, delay: 0.2, ease: [0.4, 0, 0.2, 1] }}
        />
        <div className="envelope-fold-left" />
        <div className="envelope-fold-right" />
        <div className="envelope-front" />

        <div className="envelope-stamp-anchor">
          <motion.div
            className="envelope-stamp"
            animate={
              opening
                ? { scale: 4.4, opacity: 0, y: -26, filter: "blur(5px)" }
                : { scale: 1, opacity: 1, y: 0, filter: "blur(0px)" }
            }
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
          >
            <Stamp id={stamp} accent={accent} className="stamp-svg" />
          </motion.div>
        </div>
      </motion.div>

      {opening ? (
        <div className="envelope-hearts" aria-hidden="true">
          {BURST_HEARTS.map((h, i) => (
            <motion.span
              key={i}
              className="envelope-burst-heart"
              style={{
                width: h.size,
                height: h.size,
                left: -h.size / 2,
                top: -h.size / 2,
                color: palette[h.tone % palette.length],
              }}
              initial={{ x: h.x0, y: h.y0, scale: 0.15, opacity: 0, rotate: 0 }}
              animate={{
                x: [h.x0, h.x0 + h.dx * 0.45, h.x0 + h.dx],
                y: [h.y0, h.y0 + h.dy * 0.45, h.y0 + h.dy],
                scale: [0.15, 1.12, 0.92],
                opacity: [0, h.peakOpacity, 0],
                rotate: h.rotate,
              }}
              transition={{
                duration: h.duration,
                delay: h.delay,
                ease: [0.18, 0.72, 0.32, 1],
                times: [0, 0.28, 1],
              }}
            >
              <svg viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 21.35 10.55 20.03C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z" />
              </svg>
            </motion.span>
          ))}
        </div>
      ) : null}

      <motion.span
        className="envelope-hint"
        animate={opening ? { opacity: 0, y: 8 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        {theme === "marvel" ? "Tap the seal to assemble" : "Tap the heart to open"}
      </motion.span>
    </motion.button>
  );
}
