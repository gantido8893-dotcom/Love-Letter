"use client";

import { useMemo } from "react";
import { BOUQUET_ASCII } from "@/data/bouquets";
import { FLOWERS, type FlowerId } from "@/lib/card";

type Segment = { text: string; color: string };

const cache = new Map<FlowerId, Segment[][]>();

function parseBouquet(flower: FlowerId): Segment[][] {
  const cached = cache.get(flower);
  if (cached) return cached;

  const data = BOUQUET_ASCII[flower];
  const rows: Segment[][] = data.rows.map((row) =>
    row
      .split(";")
      .filter(Boolean)
      .map((chunk) => {
        const sep = chunk.indexOf(":");
        return {
          color: chunk.slice(0, sep),
          text: chunk.slice(sep + 1),
        };
      })
  );
  cache.set(flower, rows);
  return rows;
}

export function AsciiBouquet({
  flower,
  blooming = true,
  className = "",
}: {
  flower: FlowerId;
  blooming?: boolean;
  className?: string;
}) {
  const rows = useMemo(() => parseBouquet(flower), [flower]);
  const centerRow = Math.round(rows.length * 0.38);
  const theme = FLOWERS[flower];

  return (
    <div className={`ascii-bouquet ${blooming ? "is-blooming" : ""} ${className}`}>
      <span className="sr-only">
        An illustrated bouquet of {theme.label.toLowerCase()} rendered in shaded
        ASCII digits
      </span>
      <pre className="ascii-art" aria-hidden="true">
        {rows.map((segments, y) => (
          <span
            key={y}
            className="ascii-row"
            style={{
              animationDelay: `${Math.abs(y - centerRow) * 14}ms`,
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
    </div>
  );
}
