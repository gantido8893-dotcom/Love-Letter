"use client";

import { motion } from "framer-motion";
import { Stamp } from "./Stamp";
import type { StampId } from "@/lib/card";

export function Envelope({
  stamp,
  accent,
  opening,
  onOpen,
}: {
  stamp: StampId;
  accent: string;
  opening: boolean;
  onOpen: () => void;
}) {
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      disabled={opening}
      aria-label="Open the envelope"
      className="envelope-button"
      initial={{ opacity: 0, y: 24, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      whileHover={opening ? undefined : { y: -6, rotate: -0.8 }}
      whileTap={opening ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.div
        className="envelope"
        animate={opening ? { opacity: 0, scale: 1.08, y: -14 } : { opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.55, delay: 0.55, ease: "easeInOut" }}
      >
        <div className="envelope-back" />
        <div className="envelope-inner" />
        <motion.div
          className="envelope-flap"
          animate={opening ? { rotateX: 178 } : { rotateX: 0 }}
          transition={{ duration: 0.62, delay: 0.24, ease: [0.4, 0, 0.2, 1] }}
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
      <motion.span
        className="envelope-hint"
        animate={opening ? { opacity: 0, y: 8 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        Tap the heart to open
      </motion.span>
    </motion.button>
  );
}
