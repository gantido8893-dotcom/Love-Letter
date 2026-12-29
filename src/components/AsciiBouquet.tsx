"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BOUQUET_ASCII } from "@/data/bouquets";
import { FLOWERS, MAX_IMAGES, type FlowerId, type PolaroidImage, type ThemeId } from "@/lib/card";

type Segment = { text: string; color: string };
type FlyingHeart = {
  id: number;
  x: number;
  y: number;
  dx: number;
  rise: number;
  size: number;
  delay: number;
  duration: number;
  spin: number;
  color: string;
};

const cache = new Map<FlowerId, Segment[][][]>();

function parseRow(row: string): Segment[] {
  const segments: Segment[] = [];
  for (const chunk of row.split(";")) {
    if (!chunk) continue;
    const sep = chunk.indexOf(":");
    if (sep < 0) {
      segments.push({ color: "", text: chunk });
      continue;
    }
    const rawColor = chunk.slice(0, sep);
    const text = chunk.slice(sep + 1);
    const color = rawColor.trimStart();
    if (color.length < rawColor.length) {
      segments.push({
        color: "",
        text: rawColor.slice(0, rawColor.length - color.length),
      });
    }
    if (text) {
      segments.push({ color, text });
    }
  }
  return segments;
}

function parseBouquet(flower: FlowerId): Segment[][][] {
  const cached = cache.get(flower);
  if (cached) return cached;

  const data = BOUQUET_ASCII[flower];
  const layers = data.layers.map((layer) => layer.map(parseRow));
  cache.set(flower, layers);
  return layers;
}

export const AsciiBouquet = memo(function AsciiBouquet({
  flower,
  theme: sceneTheme = "classic",
  images = [],
  blooming = true,
  className = "",
}: {
  flower: FlowerId;
  theme?: ThemeId;
  images?: PolaroidImage[];
  blooming?: boolean;
  className?: string;
}) {
  const layers = useMemo(() => parseBouquet(flower), [flower]);
  const polaroids = images.slice(0, MAX_IMAGES);
  const centerRow = Math.round(layers[1].length * 0.38);
  const theme = FLOWERS[flower];
  const [hearts, setHearts] = useState<FlyingHeart[]>([]);
  const nextId = useRef(0);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
  }, []);

  const releaseHearts = useCallback(() => {
    if (!blooming) return;
    const count = 16;
    const batch: FlyingHeart[] = Array.from({ length: count }, () => ({
      id: ++nextId.current,
      x: 22 + Math.random() * 56,
      y: 18 + Math.random() * 38,
      dx: (Math.random() - 0.5) * 100,
      rise: 190 + Math.random() * 170,
      size: 10 + Math.random() * 13,
      delay: Math.random() * 0.4,
      duration: 1.9 + Math.random() * 1.1,
      spin: (Math.random() - 0.5) * 50,
      color:
        Math.random() < 0.28
          ? "#fff2e2"
          : Math.random() < 0.5
            ? theme.accent
            : theme.swatch,
    }));

    setHearts((prev) => [...prev, ...batch]);
    const maxMs = Math.max(...batch.map((h) => (h.delay + h.duration) * 1000)) + 120;
    const timer = window.setTimeout(() => {
      const ids = new Set(batch.map((h) => h.id));
      setHearts((prev) => prev.filter((h) => !ids.has(h.id)));
      timers.current = timers.current.filter((t) => t !== timer);
    }, maxMs);
    timers.current.push(timer);
  }, [blooming, theme.accent, theme.swatch]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      releaseHearts();
    }
  };

  return (
    <div
      className={`ascii-bouquet ${blooming ? "is-blooming" : ""} ${className}`}
      data-theme={sceneTheme}
      role={blooming ? "button" : undefined}
      tabIndex={blooming ? 0 : undefined}
      aria-label={
        blooming
          ? `Bouquet of ${theme.label.toLowerCase()} — tap to release hearts`
          : undefined
      }
      title={blooming ? "Tap the flowers for hearts" : undefined}
      onClick={blooming ? releaseHearts : undefined}
      onKeyDown={blooming ? onKeyDown : undefined}
    >
      <span className="sr-only">
        An illustrated bouquet of {theme.label.toLowerCase()} rendered in shaded
        ASCII digits
      </span>
      <span className="bouquet-shadow" aria-hidden="true" />
      <span className="bouquet-stage">
        {polaroids.length > 0 ? (
          <span className="polaroid-backdrop" aria-hidden="true">
            {polaroids.map((img, i) => (
              <span
                key={`${i}-${img.url.slice(0, 32)}`}
                className={`polaroid-card polaroid-slot-${i}`}
                style={{ animationDelay: `${0.08 + i * 0.07}s` }}
              >
                <span className="polaroid-photo">
                  {/* eslint-disable-next-line @next/next/no-img-element -- supports user-uploaded data URLs and arbitrary links */}
                  <img
                    src={img.url}
                    alt=""
                    loading="lazy"
                    draggable={false}
                    onDragStart={(e) => e.preventDefault()}
                    onContextMenu={(e) => e.preventDefault()}
                  />
                </span>
                {img.caption ? <span className="polaroid-caption">{img.caption}</span> : null}
              </span>
            ))}
          </span>
        ) : null}
        <span className="bouquet-depth" aria-hidden="true">
          {layers.map((layer, p) => (
            <span key={p} className={`ascii-plane ascii-plane-${p}`}>
              <pre className="ascii-art">
                {layer.map((segments, y) => (
                  <span
                    key={y}
                    className="ascii-row"
                    style={{
                      animationDelay: `${Math.abs(y - centerRow) * 7}ms`,
                    }}
                  >
                    {segments.map((seg, i) => (
                      <span key={i} style={{ color: seg.color || "transparent" }}>
                        {seg.text}
                      </span>
                    ))}
                  </span>
                ))}
              </pre>
            </span>
          ))}
        </span>
      </span>
      <span className="hearts-layer" aria-hidden="true">
        {hearts.map((h) => (
          <span
            key={h.id}
            className="flying-heart"
            style={{
              left: `${h.x}%`,
              top: `${h.y}%`,
              width: h.size,
              height: h.size,
              color: h.color,
              animationDelay: `${h.delay}s`,
              animationDuration: `${h.duration}s`,
              ["--dx" as string]: `${h.dx}px`,
              ["--rise" as string]: `${h.rise}px`,
              ["--spin" as string]: `${h.spin}deg`,
            }}
          >
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 21.35 10.55 20.03C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z" />
            </svg>
          </span>
        ))}
      </span>
    </div>
  );
});
