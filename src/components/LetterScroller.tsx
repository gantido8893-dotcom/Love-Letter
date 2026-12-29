"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CardConfig } from "@/lib/card";
import { Letter } from "./Letter";

export function LetterScroller({
  letter,
  accent,
}: {
  letter: CardConfig["letter"];
  accent: string;
}) {
  const slotRef = useRef<HTMLElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const idleTimer = useRef<number | undefined>(undefined);
  const [metrics, setMetrics] = useState({ overflow: false, thumbPct: 20, topPct: 0 });
  const [active, setActive] = useState(false);

  const measure = useCallback(() => {
    const el = slotRef.current;
    if (!el) return;
    const scrollable = el.scrollHeight > el.clientHeight + 2;
    const thumbPct = scrollable
      ? Math.max(10, Math.min(90, (el.clientHeight / el.scrollHeight) * 100))
      : 100;
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    const topPct = (el.scrollTop / maxScroll) * (100 - thumbPct);
    setMetrics({ overflow: scrollable, thumbPct, topPct });
  }, []);

  useEffect(() => {
    const el = slotRef.current;
    if (!el) return;
    const frame = requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [measure, letter]);

  useEffect(() => {
    const el = slotRef.current;
    if (!el) return;
    const onScroll = () => {
      measure();
      setActive(true);
      window.clearTimeout(idleTimer.current);
      idleTimer.current = window.setTimeout(() => setActive(false), 950);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.clearTimeout(idleTimer.current);
    };
  }, [measure]);

  const jumpFromPointer = useCallback(
    (clientY: number) => {
      const rail = railRef.current;
      const el = slotRef.current;
      if (!rail || !el) return;
      const rect = rail.getBoundingClientRect();
      const yPct = ((clientY - rect.top) / rect.height) * 100;
      const travel = 100 - metrics.thumbPct;
      const ratio = travel > 0 ? (yPct - metrics.thumbPct / 2) / travel : 0;
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      el.scrollTop = Math.min(1, Math.max(0, ratio)) * maxScroll;
    },
    [metrics.thumbPct]
  );

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    railRef.current?.setPointerCapture(e.pointerId);
    setActive(true);
    jumpFromPointer(e.clientY);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!railRef.current?.hasPointerCapture(e.pointerId)) return;
    jumpFromPointer(e.clientY);
  };

  return (
    <>
      <section ref={slotRef} className="scene-letter-slot" aria-label="Letter">
        <Letter letter={letter} accent={accent} interactive />
      </section>
      {metrics.overflow ? (
        <div
          ref={railRef}
          className={`letter-scroll-rail ${active ? "is-active" : ""}`}
          style={{
            ["--thumb-pct" as string]: `${metrics.thumbPct}%`,
            ["--thumb-top" as string]: `${metrics.topPct}%`,
          }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          aria-hidden="true"
        >
          <span className="letter-scroll-thumb" />
        </div>
      ) : null}
    </>
  );
}
