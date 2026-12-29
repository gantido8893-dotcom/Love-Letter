"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LetterConfig } from "@/lib/card";

type Point = { x: number; y: number };

function signedDist(pt: Point, mid: Point, normal: Point): number {
  return (pt.x - mid.x) * normal.x + (pt.y - mid.y) * normal.y;
}

function clipHalfPlane(poly: Point[], mid: Point, normal: Point, keepPositive: boolean): Point[] {
  const out: Point[] = [];
  const sign = keepPositive ? 1 : -1;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = signedDist(a, mid, normal) * sign;
    const db = signedDist(b, mid, normal) * sign;
    if (da >= 0) {
      out.push(a);
      if (db < 0) {
        const t = da / (da - db);
        out.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
      }
    } else if (db >= 0) {
      const t = da / (da - db);
      out.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
    }
  }
  return out;
}

function toPolygonCss(pts: Point[], w: number, h: number): string {
  return `polygon(${pts
    .map((p) => `${((p.x / w) * 100).toFixed(2)}% ${((p.y / h) * 100).toFixed(2)}%`)
    .join(", ")})`;
}

export function Letter({
  letter,
  accent = "#b93550",
  className = "",
  interactive = false,
}: {
  letter: LetterConfig;
  accent?: string;
  className?: string;
  interactive?: boolean;
}) {
  const paperRef = useRef<HTMLElement | null>(null);
  const animRaf = useRef<number>(0);
  const dragState = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    baseTarget: Point;
    width: number;
    height: number;
    moved: boolean;
  } | null>(null);

  // Normalized drag target relative to the paper (anchor is bottom-left (0, 1)).
  const [normTarget, setNormTarget] = useState<Point>({ x: 0, y: 1 });
  const [dragging, setDragging] = useState(false);
  const [size, setSize] = useState({ w: 420, h: 520 });

  useEffect(() => {
    const el = paperRef.current;
    if (!el || !interactive) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ w: el.offsetWidth || rect.width, h: el.offsetHeight || rect.height });
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [interactive]);

  useEffect(() => {
    return () => cancelAnimationFrame(animRaf.current);
  }, []);

  const animateTo = useCallback(
    (from: Point, to: Point, durationMs = 380) => {
      cancelAnimationFrame(animRaf.current);
      const start = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, (now - start) / durationMs);
        const eased = 1 - Math.pow(1 - t, 3);
        setNormTarget({
          x: from.x + (to.x - from.x) * eased,
          y: from.y + (to.y - from.y) * eased,
        });
        if (t < 1) {
          animRaf.current = requestAnimationFrame(step);
        }
      };
      animRaf.current = requestAnimationFrame(step);
    },
    []
  );

  const fold = useMemo(() => {
    if (!interactive) return null;
    const w = size.w;
    const h = size.h;
    const anchor: Point = { x: 0, y: h };
    const target: Point = { x: normTarget.x * w, y: normTarget.y * h };
    const dx = target.x - anchor.x;
    const dy = target.y - anchor.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return null;

    const mid: Point = { x: (anchor.x + target.x) / 2, y: (anchor.y + target.y) / 2 };
    const normal: Point = { x: dx / dist, y: dy / dist };
    const rect: Point[] = [
      { x: 0, y: 0 },
      { x: w, y: 0 },
      { x: w, y: h },
      { x: 0, y: h },
    ];

    const unfoldedPts = clipHalfPlane(rect, mid, normal, true);
    const foldedSrcPts = clipHalfPlane(rect, mid, normal, false);
    if (unfoldedPts.length < 3 || foldedSrcPts.length < 3) return null;

    const flapPts = foldedSrcPts.map((pt) => {
      const d = signedDist(pt, mid, normal);
      return {
        x: pt.x - 2 * d * normal.x,
        y: pt.y - 2 * d * normal.y,
      };
    });

    const creaseAngleDeg = (Math.atan2(-normal.x, normal.y) * 180) / Math.PI;
    const progress = Math.min(1, dist / Math.hypot(w * 0.9, h * 0.78));

    return {
      unfoldedClip: toPolygonCss(unfoldedPts, w, h),
      flapClip: toPolygonCss(flapPts, w, h),
      midPctX: (mid.x / w) * 100,
      midPctY: (mid.y / h) * 100,
      creaseAngleDeg,
      progress,
    };
  }, [interactive, normTarget.x, normTarget.y, size.h, size.w]);

  const isFolded = Boolean(fold && fold.progress > 0.14);

  const startDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!interactive || e.button !== 0) return;
    const el = paperRef.current;
    if (!el) return;
    cancelAnimationFrame(animRaf.current);
    const w = el.offsetWidth || size.w;
    const h = el.offsetHeight || size.h;
    setSize({ w, h });
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragState.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      baseTarget: normTarget,
      width: w,
      height: h,
      moved: false,
    };
  };

  const moveDrag = (e: React.PointerEvent<HTMLElement>) => {
    const st = dragState.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startClientX;
    const dy = e.clientY - st.startClientY;
    if (Math.hypot(dx, dy) > 3) st.moved = true;

    const nx = Math.min(0.98, Math.max(0, st.baseTarget.x + dx / st.width));
    const ny = Math.min(1, Math.max(0.08, st.baseTarget.y + dy / st.height));
    setNormTarget({ x: nx, y: ny });
  };

  const endDrag = (e: React.PointerEvent<HTMLElement>) => {
    const st = dragState.current;
    if (!st || st.pointerId !== e.pointerId) return;
    dragState.current = null;
    setDragging(false);

    if (!st.moved) {
      if (isFolded) {
        animateTo(normTarget, { x: 0, y: 1 }, 400);
      }
      return;
    }
    const distNorm = Math.hypot(normTarget.x, 1 - normTarget.y);
    if (distNorm < 0.24) {
      animateTo(normTarget, { x: 0, y: 1 }, 280);
    }
  };

  const toggleFold = () => {
    if (isFolded) {
      animateTo(normTarget, { x: 0, y: 1 }, 400);
    } else {
      animateTo(normTarget, { x: 0.88, y: 0.24 }, 440);
    }
  };

  return (
    <div className={`letter-wrap ${interactive ? "is-interactive" : ""}`}>
      <article
        ref={paperRef}
        className={`letter-paper ${fold ? "is-folded" : ""} ${dragging ? "is-dragging" : ""} ${className}`}
        style={{ ["--letter-accent" as string]: accent }}
      >
        <div
          className="letter-sheet"
          style={fold ? { clipPath: fold.unfoldedClip } : undefined}
          onClick={isFolded ? () => animateTo(normTarget, { x: 0, y: 1 }, 400) : undefined}
        >
          <div className="letter-grain" aria-hidden="true" />
          <div className="letter-fold" aria-hidden="true" />
          <span className="letter-corner letter-corner-tl" aria-hidden="true" />
          <span className="letter-corner letter-corner-br" aria-hidden="true" />

          <header className="letter-header">
            <span className="letter-kicker">A note for you</span>
            <p className="letter-salutation">Dear {letter.to || "friend"},</p>
          </header>

          <div className="letter-body">{letter.body || " "}</div>

          <footer className="letter-footer">
            {letter.date ? <p className="letter-date">{letter.date}</p> : null}
            <p className="letter-signature">{letter.from || "With love"}</p>
            <svg className="letter-flourish" viewBox="0 0 60 18" aria-hidden="true">
              <path
                d="M2 12 C14 12 16 3 26 3 C32 3 34 10 30 13 C27 15 23 12 25 9 M34 9 C38 3 44 3 48 9 C50 12 55 12 58 10"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
            </svg>
          </footer>

          {fold ? (
            <div
              className="letter-crease-shadow"
              aria-hidden="true"
              style={{
                left: `${fold.midPctX}%`,
                top: `${fold.midPctY}%`,
                opacity: Math.min(0.95, 0.25 + fold.progress * 0.7),
                transform: `translate(-50%, 0) rotate(${fold.creaseAngleDeg}deg)`,
              }}
            />
          ) : null}
        </div>

        {fold ? (
          <div
            className="letter-flap"
            role="button"
            tabIndex={0}
            style={{ clipPath: fold.flapClip }}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                animateTo(normTarget, { x: 0, y: 1 }, 400);
              }
            }}
            title="Click to open or drag back to unfold"
            aria-label="Folded letter flap — click or drag back to open"
          >
            <div className="letter-grain" aria-hidden="true" />
            <div
              className="letter-flap-shade"
              style={{
                left: `${fold.midPctX}%`,
                top: `${fold.midPctY}%`,
                transform: `translate(-50%, 0) rotate(${fold.creaseAngleDeg}deg)`,
              }}
            />
          </div>
        ) : null}

        {interactive ? (
          <div
            className={`letter-fold-grip ${fold ? "is-hidden" : ""}`}
            onPointerDown={startDrag}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            role="presentation"
            title="Hold and drag toward the right to fold"
          >
            <span className="letter-corner-curl" aria-hidden="true" />
          </div>
        ) : null}
      </article>

      {interactive ? (
        <div className="letter-fold-bar">
          <span className="letter-fold-hint">
            {isFolded ? "Click letter or drag back to open" : "Hold bottom & drag right to fold"}
          </span>
          <button
            type="button"
            className="letter-fold-btn"
            onClick={toggleFold}
            aria-pressed={isFolded}
          >
            {isFolded ? "Unfold letter" : "Fold letter"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
