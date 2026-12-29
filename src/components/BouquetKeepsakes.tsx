"use client";

import { useMemo } from "react";
import { BOUQUET_KEEPSAKES, type AsciiKeepsake } from "@/data/keepsakes";

type Segment = { text: string; color: string };

function parseRows(data: AsciiKeepsake): Segment[][] {
  return data.rows.map((row) => {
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
      if (text) segments.push({ color, text });
    }
    return segments;
  });
}

function KeepsakeArt({ side }: { side: "left" | "right" }) {
  const rows = useMemo(() => parseRows(BOUQUET_KEEPSAKES[side]), [side]);
  return (
    <pre className="ascii-art keepsake-ascii">
      {rows.map((segments, y) => (
        <span key={y} className="keepsake-row">
          {segments.map((seg, i) => (
            <span key={i} style={{ color: seg.color || "transparent" }}>
              {seg.text}
            </span>
          ))}
        </span>
      ))}
    </pre>
  );
}

/**
 * Shaded ASCII-digit keepsake clusters (varied gift boxes, plush toys, and
 * chocolates) placed in the bottom-left and bottom-right corners of the scene.
 */
export function BouquetKeepsakes() {
  return (
    <div className="scene-keepsakes" aria-hidden="true">
      <div className="keepsake-cluster keepsake-cluster-left">
        <KeepsakeArt side="left" />
      </div>
      <div className="keepsake-cluster keepsake-cluster-right">
        <KeepsakeArt side="right" />
      </div>
    </div>
  );
}
