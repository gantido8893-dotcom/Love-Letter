/**
 * Generates shaded ASCII-digit bouquets from procedural geometry.
 * Run: node scripts/generate-ascii.mjs
 *
 * Each cell gets a luminance (mapped to the digit ramp " .123456789") and a
 * quantized palette color derived from directional lighting. Output is written
 * to src/data/bouquets.ts as compact run-length encoded rows.
 */
import fs from "node:fs";
import path from "node:path";

const W = 82;
const H = 90;
const CELL_W = 0.6; // monospace cell width in row-height units
const PHYS_W = W * CELL_W;
const RAMP = " .123456789";
const SHADE_STEPS = [0.18, 0.32, 0.46, 0.6, 0.74, 0.88, 1.0];

const PALETTES = {
  roses: {
    shadow: [56, 8, 24],
    mid: [166, 28, 61],
    highlight: [247, 156, 172],
    core: [42, 6, 18],
    petalCore: true,
  },
  lilacs: {
    shadow: [39, 22, 68],
    mid: [123, 88, 184],
    highlight: [224, 206, 250],
    core: [244, 232, 255],
  },
  lilies: {
    shadow: [92, 96, 72],
    mid: [222, 214, 186],
    highlight: [255, 252, 238],
    core: [232, 154, 72],
  },
  sunflowers: {
    shadow: [118, 64, 8],
    mid: [227, 158, 20],
    highlight: [255, 234, 118],
    core: [44, 20, 8],
  },
};

const FOLIAGE = {
  shadow: [16, 40, 25],
  mid: [42, 92, 54],
  highlight: [116, 164, 98],
};

const RIBBON = {
  shadow: [72, 26, 40],
  mid: [156, 68, 88],
  highlight: [238, 168, 178],
};

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function shade(palette, t) {
  const k = clamp(t);
  const from = k < 0.5 ? palette.shadow : palette.mid;
  const to = k < 0.5 ? palette.mid : palette.highlight;
  const f = k < 0.5 ? k * 2 : (k - 0.5) * 2;
  const rgb = [0, 1, 2].map((i) => Math.round(from[i] + (to[i] - from[i]) * f));
  return `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function createBuffer() {
  const size = W * H;
  return {
    lum: new Float32Array(size),
    layer: new Int16Array(size).fill(-1),
    color: new Array(size).fill(""),
  };
}

function paint(buf, px, py, lum, color, layer) {
  const col = Math.floor(px / CELL_W);
  const row = Math.floor(py);
  if (col < 0 || col >= W || row < 0 || row >= H) return;
  const i = row * W + col;
  if (lum <= 0.02) return;
  if (layer < buf.layer[i]) return;
  if (layer === buf.layer[i] && lum <= buf.lum[i]) return;
  buf.lum[i] = clamp(lum);
  buf.layer[i] = layer;
  buf.color[i] = color;
}

function paintEllipse(buf, cx, cy, rx, ry, angle, palette, layer, opts = {}) {
  const { pointy = false, intensity = 1, shadeBoost = 0, vein = 0 } = opts;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const radius = Math.max(rx, ry) + 2;
  const minCol = Math.max(0, Math.floor((cx - radius) / CELL_W));
  const maxCol = Math.min(W - 1, Math.ceil((cx + radius) / CELL_W));
  const minRow = Math.max(0, Math.floor(cy - radius));
  const maxRow = Math.min(H - 1, Math.ceil(cy + radius));

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const px = col * CELL_W + CELL_W / 2;
      const py = row + 0.5;
      const dx = px - cx;
      const dy = py - cy;
      let u = dx * cos + dy * sin;
      let v = -dx * sin + dy * cos;
      if (pointy) {
        // Taper the +u end into a petal/leaf tip.
        const taper = Math.max(0.18, 1 - 0.42 * (u / rx));
        v /= taper;
      }
      const q = Math.sqrt((u / rx) ** 2 + (v / ry) ** 2);
      if (q >= 1) continue;
      const edge = smoothstep(1.0, 0.68, q);
      const nx = u / rx;
      const ny = v / ry;
      const nz = Math.sqrt(Math.max(0, 1 - q * q));
      // Light comes from upper-left.
      let light =
        0.44 +
        0.36 * (-0.52 * nx - 0.68 * ny + 0.51 * nz) +
        0.18 * (1 - q) +
        shadeBoost;
      if (vein) light += vein * Math.cos(v * 1.4) * (1 - q);
      light = clamp(light);
      const stop = SHADE_STEPS[Math.min(SHADE_STEPS.length - 1, Math.floor(light * SHADE_STEPS.length))];
      paint(buf, px, py, light * edge * intensity, shade(palette, stop), layer);
    }
  }
}

function paintPetal(buf, cx, cy, len, wid, angle, palette, layer, opts = {}) {
  const ox = cx + Math.cos(angle) * len * 0.46;
  const oy = cy + Math.sin(angle) * len * 0.46;
  paintEllipse(buf, ox, oy, len * 0.56, wid, angle, palette, layer, {
    pointy: true,
    vein: 0.04,
    ...opts,
  });
}

function paintCurve(buf, x0, y0, cx, cy, x1, y1, width, palette, layer, opts = {}) {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.6);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const mt = 1 - t;
    const px = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
    const py = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
    const w = width * (opts.taper ? 1 - 0.45 * t : 1);
    paintEllipse(buf, px, py, w, w, 0, palette, layer, {
      intensity: opts.intensity ?? 0.95,
      shadeBoost: opts.shadeBoost ?? 0.05,
    });
  }
}

function drawFoliage(buf, rng, tieX, tieY, spread = 1) {
  const leaves = [
    [-1, 62, 11, 4.4, -2.65],
    [1, 62, 11, 4.4, -0.5],
    [-1, 66, 12, 4.8, -2.9],
    [1, 66, 12, 4.8, -0.25],
    [-1, 70, 10, 4.2, -3.0],
    [1, 70, 10, 4.2, -0.1],
    [-1, 57, 9, 3.6, -2.3],
    [1, 57, 9, 3.6, -0.85],
    [-1, 74, 8, 3.2, 2.6],
    [1, 74, 8, 3.2, 0.5],
  ];
  for (const [side, attachY, len, wid, angle] of leaves) {
    const startX = tieX + side * (1.2 + rng() * 1.5);
    const startY = attachY + (rng() - 0.5) * 2;
    const a = angle + (rng() - 0.5) * 0.22;
    const endX = startX + Math.cos(a) * len * spread;
    const endY = startY + Math.sin(a) * len * spread;
    paintCurve(
      buf,
      startX,
      startY,
      (startX + endX) / 2,
      (startY + endY) / 2 - 1.5,
      endX,
      endY,
      0.75,
      FOLIAGE,
      0,
      { taper: true }
    );
    paintPetal(buf, startX, startY, len * spread, wid, a, FOLIAGE, 0, {
      shadeBoost: 0.02,
    });
  }
}

function drawStems(buf, blooms, tieX, tieY) {
  for (const b of blooms) {
    const endY = tieY + 12 + (b.x % 3);
    const endX = tieX + (b.x - tieX) * 0.12;
    paintCurve(
      buf,
      b.x,
      b.y + b.r * 0.35,
      (b.x + endX) / 2 + (b.x - tieX) * 0.08,
      (b.y + tieY) / 2 + 4,
      endX,
      endY,
      0.72,
      FOLIAGE,
      1,
      { shadeBoost: 0.06 }
    );
  }
}

function drawRibbon(buf, tieX, tieY) {
  // Loops
  paintEllipse(buf, tieX - 5.2, tieY - 2.6, 5.0, 2.8, -0.42, RIBBON, 5);
  paintEllipse(buf, tieX - 5.2, tieY - 2.6, 2.7, 1.3, -0.42, FOLIAGE, 4, {
    intensity: 0.01,
  });
  paintEllipse(buf, tieX + 5.2, tieY - 2.6, 5.0, 2.8, 0.42, RIBBON, 5);
  paintEllipse(buf, tieX + 5.2, tieY - 2.6, 2.7, 1.3, 0.42, FOLIAGE, 4, {
    intensity: 0.01,
  });
  // Tails
  paintCurve(buf, tieX - 1.2, tieY + 1, tieX - 4.5, tieY + 7, tieX - 6.5, tieY + 13, 1.25, RIBBON, 5);
  paintCurve(buf, tieX + 1.2, tieY + 1, tieX + 4.0, tieY + 7, tieX + 5.8, tieY + 12, 1.25, RIBBON, 5);
  // Knot
  paintEllipse(buf, tieX, tieY, 2.2, 1.9, 0, RIBBON, 6, { shadeBoost: 0.12 });
}

function drawRose(buf, cx, cy, r, rng) {
  const p = PALETTES.roses;
  // Outer guard petals
  const outer = 7;
  for (let i = 0; i < outer; i++) {
    const a = (i / outer) * Math.PI * 2 + rng() * 0.2;
    paintPetal(buf, cx, cy, r * 1.05, r * 0.52, a, p, 2 + (i % 2), {
      shadeBoost: (rng() - 0.5) * 0.08,
    });
  }
  // Middle whorl
  const mid = 6;
  for (let i = 0; i < mid; i++) {
    const a = (i / mid) * Math.PI * 2 + 0.35 + rng() * 0.15;
    paintPetal(buf, cx, cy, r * 0.72, r * 0.38, a, p, 3, {
      shadeBoost: 0.05 + (rng() - 0.5) * 0.06,
    });
  }
  // Inner tight spiral
  const inner = 5;
  for (let i = 0; i < inner; i++) {
    const a = (i / inner) * Math.PI * 2 + 0.7;
    paintPetal(buf, cx, cy, r * 0.42, r * 0.25, a, p, 4, {
      shadeBoost: 0.08,
    });
  }
  // Shadowed heart
  const swirl = [
    [0, 0, 0.3],
    [0.22, -0.16, 0.2],
    [-0.2, 0.14, 0.18],
  ];
  for (const [dx, dy, s] of swirl) {
    paintEllipse(buf, cx + dx * r, cy + dy * r, r * s, r * s * 0.65, dx * 3, p, 4, {
      intensity: 0.55,
      shadeBoost: -0.35,
    });
  }
  paintEllipse(buf, cx, cy, r * 0.12, r * 0.1, 0, { ...p, shadow: p.core, mid: p.core, highlight: p.core }, 5);
}

function drawLilac(buf, cx, topY, height, width, rng) {
  const p = PALETTES.lilacs;
  // Conical panicle: many tiny 4-petal florets
  const rows = Math.ceil(height / 2.0);
  for (let row = 0; row < rows; row++) {
    const t = row / (rows - 1);
    const y = topY + t * height;
    const halfW = width * (0.22 + 0.78 * Math.pow(t, 0.78));
    const count = Math.max(2, Math.round(halfW * 1.35));
    for (let i = 0; i < count; i++) {
      const fx = cx + ((i + 0.5) / count - 0.5) * 2 * halfW + (rng() - 0.5) * 1.2;
      const fy = y + (rng() - 0.5) * 1.4;
      const fr = 0.85 + rng() * 0.55;
      const layer = 2 + Math.round(t * 2);
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + rng() * 0.4;
        paintPetal(buf, fx, fy, fr * 1.25, fr * 0.62, a, p, layer, {
          shadeBoost: 0.05 + (1 - t) * 0.1 + (rng() - 0.5) * 0.12,
        });
      }
      paintEllipse(buf, fx, fy, fr * 0.28, fr * 0.28, 0, p, layer + 1, {
        shadeBoost: 0.32,
      });
    }
  }
}

function drawLily(buf, cx, cy, r, rng) {
  const p = PALETTES.lilies;
  // 6 long pointed tepals, 3 outer + 3 inner offset
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2 + (i % 2 ? 0.12 : 0);
    const len = r * (i % 2 ? 1.08 : 0.96);
    paintPetal(buf, cx, cy, len, r * 0.27, a, p, 2 + (i % 2), {
      shadeBoost: (i % 2 ? 0.07 : 0) + (rng() - 0.5) * 0.04,
      vein: 0.06,
    });
  }
  // Warm throat
  paintEllipse(buf, cx, cy, r * 0.28, r * 0.24, 0, p, 4, { shadeBoost: -0.18 });
  // Stamens with orange anthers
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - 0.3;
    const sx = cx + Math.cos(a) * r * 0.55;
    const sy = cy + Math.sin(a) * r * 0.55;
    paintCurve(buf, cx, cy, (cx + sx) / 2, (cy + sy) / 2, sx, sy, 0.32, p, 5, {
      shadeBoost: 0.12,
    });
    paintEllipse(
      buf,
      sx,
      sy,
      0.85,
      0.5,
      a,
      { shadow: [140, 74, 20], mid: [224, 138, 42], highlight: [255, 202, 102] },
      6
    );
  }
}

function drawSunflower(buf, cx, cy, r, rng) {
  const p = PALETTES.sunflowers;
  const petals = 20;
  // Green sepals behind
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    paintPetal(buf, cx, cy, r * 0.85, r * 0.22, a, FOLIAGE, 2, { shadeBoost: -0.05 });
  }
  // Golden ray petals in two staggered layers
  for (let layerIdx = 0; layerIdx < 2; layerIdx++) {
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2 + layerIdx * (Math.PI / petals) + (rng() - 0.5) * 0.05;
      paintPetal(buf, cx, cy, r * (layerIdx ? 1.28 : 1.12), r * 0.16, a, p, 3 + layerIdx, {
        shadeBoost: layerIdx ? 0.08 : -0.04,
        vein: 0.05,
      });
    }
  }
  // Dark seed disk
  const diskR = r * 0.56;
  const diskPalette = {
    shadow: [30, 14, 6],
    mid: [86, 46, 16],
    highlight: [166, 104, 38],
  };
  paintEllipse(buf, cx, cy, diskR, diskR, 0, diskPalette, 5, { shadeBoost: -0.08 });
  // Phyllotaxis spiral seed dots
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let n = 0; n < 70; n++) {
    const rr = diskR * Math.sqrt(n / 70) * 0.92;
    const a = n * golden;
    const dx = cx + Math.cos(a) * rr;
    const dy = cy + Math.sin(a) * rr;
    const light = clamp(0.2 + 0.3 * (1 - rr / diskR) + (n % 3) * 0.08);
    paintEllipse(buf, dx, dy, 0.55, 0.55, 0, diskPalette, 6, {
      intensity: 0.75,
      shadeBoost: light - 0.44,
    });
  }
  paintEllipse(buf, cx, cy, diskR * 0.18, diskR * 0.18, 0, diskPalette, 7, {
    shadeBoost: -0.22,
  });
}

function generateBouquet(flower, seed) {
  const rng = mulberry32(seed);
  const buf = createBuffer();
  const tieX = PHYS_W / 2;
  const tieY = 75;
  let blooms = [];

  drawFoliage(buf, rng, tieX, tieY, flower === "lilies" ? 1.22 : 1);

  if (flower === "roses") {
    blooms = [
      { x: 25.2, y: 22, r: 8.0 },
      { x: 15.0, y: 30, r: 6.8 },
      { x: 35.4, y: 29, r: 7.0 },
      { x: 19.5, y: 41, r: 6.2 },
      { x: 31.0, y: 42, r: 6.4 },
      { x: 25.2, y: 51, r: 5.6 },
      { x: 10.0, y: 43, r: 3.0 },
      { x: 40.4, y: 42, r: 3.0 },
    ];
    drawStems(buf, blooms, tieX, tieY);
    for (const b of blooms) {
      if (b.r < 4) {
        // Bud
        paintPetal(buf, b.x, b.y, b.r * 1.5, b.r * 0.75, -1.1, PALETTES.roses, 3);
        paintPetal(buf, b.x, b.y, b.r * 1.2, b.r * 0.65, -2.0, FOLIAGE, 2);
      } else {
        drawRose(buf, b.x, b.y, b.r, rng);
      }
    }
  } else if (flower === "lilacs") {
    blooms = [
      { x: 25.2, y: 20, r: 4 },
      { x: 13.5, y: 29, r: 3 },
      { x: 37.0, y: 28, r: 3 },
      { x: 19.0, y: 43, r: 3 },
      { x: 31.5, y: 43, r: 3 },
    ];
    drawStems(buf, blooms, tieX, tieY);
    drawLilac(buf, 25.2, 7, 23, 8.5, rng);
    drawLilac(buf, 13.5, 16, 19, 7.2, rng);
    drawLilac(buf, 37.0, 15, 19, 7.2, rng);
    drawLilac(buf, 19.0, 30, 16, 6.0, rng);
    drawLilac(buf, 31.5, 29, 16, 6.0, rng);
  } else if (flower === "lilies") {
    blooms = [
      { x: 25.2, y: 25, r: 9.2 },
      { x: 13.0, y: 36, r: 8.0 },
      { x: 37.4, y: 35, r: 8.2 },
      { x: 25.2, y: 47, r: 7.6 },
    ];
    drawStems(buf, blooms, tieX, tieY);
    // Arching narrow foliage
    for (const [sx, sy, ex, ey] of [
      [22, 64, 7, 32],
      [28, 64, 44, 30],
      [24, 70, 11, 47],
      [26, 70, 40, 47],
    ]) {
      paintCurve(buf, sx, sy, (sx + ex) / 2, (sy + ey) / 2 + 2, ex, ey, 0.85, FOLIAGE, 1, {
        taper: true,
      });
    }
    for (const b of blooms) drawLily(buf, b.x, b.y, b.r, rng);
    // Buds
    paintPetal(buf, 9.5, 24, 5.5, 1.6, -1.2, PALETTES.lilies, 3, { shadeBoost: 0.05 });
    paintPetal(buf, 41.0, 22, 5.2, 1.5, -1.9, PALETTES.lilies, 3, { shadeBoost: 0.05 });
  } else if (flower === "sunflowers") {
    blooms = [
      { x: 25.2, y: 25, r: 8.6 },
      { x: 13.2, y: 38, r: 7.4 },
      { x: 37.2, y: 37, r: 7.6 },
      { x: 25.2, y: 50, r: 6.0 },
    ];
    drawStems(buf, blooms, tieX, tieY);
    for (const b of blooms) drawSunflower(buf, b.x, b.y, b.r, rng);
  }

  drawRibbon(buf, tieX, tieY);

  // Encode into compact run-length rows: "#rrggbb:digits;..."
  const rows = [];
  const plain = [];
  for (let y = 0; y < H; y++) {
    let segments = "";
    let lastColor = null;
    let text = "";
    let plainRow = "";
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const l = buf.lum[i];
      const ch = RAMP[Math.min(RAMP.length - 1, Math.round(l * (RAMP.length - 1)))];
      plainRow += ch;
      const color = l < 0.03 ? "" : buf.color[i];
      if (color !== lastColor) {
        if (text) segments += `${lastColor}:${text};`;
        lastColor = color;
        text = ch;
      } else {
        text += ch;
      }
    }
    if (text) segments += `${lastColor}:${text};`;
    rows.push(segments);
    plain.push(plainRow);
  }
  return { rows, plain };
}

const out = {};
for (const [flower, seed] of [
  ["roses", 101],
  ["lilacs", 202],
  ["lilies", 303],
  ["sunflowers", 404],
]) {
  out[flower] = generateBouquet(flower, seed);
}

const ts = `// Generated by scripts/generate-ascii.mjs — do not edit by hand.
// Each row is run-length encoded as "<hex color>:<digit chars>;...".
export type AsciiBouquet = {
  width: number;
  height: number;
  rows: string[];
};

export const BOUQUET_ASCII: Record<"roses" | "lilacs" | "lilies" | "sunflowers", AsciiBouquet> = {
${Object.entries(out)
  .map(
    ([name, data]) =>
      `  ${name}: {\n    width: ${W},\n    height: ${H},\n    rows: [\n${data.rows
        .map((r) => `      ${JSON.stringify(r)},`)
        .join("\n")}\n    ],\n  },`
  )
  .join("\n")}
};
`;

const target = path.resolve("src/data/bouquets.ts");
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, ts, "utf8");
console.log(`Wrote ${target} (${(ts.length / 1024).toFixed(1)} KB)`);

// Print a side-by-side luminance preview of roses and sunflowers for quick inspection.
const a = out.roses.plain;
const b = out.sunflowers.plain;
for (let y = 0; y < H; y += 2) {
  console.log(a[y].padEnd(W) + "  |  " + b[y]);
}
