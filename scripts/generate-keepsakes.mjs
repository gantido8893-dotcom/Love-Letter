/**
 * Generates shaded ASCII-digit keepsake clusters (gift boxes in varied sizes,
 * plush toys, and chocolates) matching the bouquet's ASCII digit art style.
 * Run: node scripts/generate-keepsakes.mjs
 */
import fs from "node:fs";
import path from "node:path";

const CELL_W = 0.6;
const RAMP = " .123456789";
const SHADE_STEPS = [0.14, 0.25, 0.36, 0.47, 0.58, 0.69, 0.8, 0.9, 1.0];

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

function createCanvas(w, h) {
  const size = w * h;
  return {
    w,
    h,
    lum: new Float32Array(size),
    layer: new Int16Array(size).fill(-1),
    color: new Array(size).fill(""),
  };
}

function paint(buf, px, py, lum, color, layer) {
  const col = Math.floor(px / CELL_W);
  const row = Math.floor(py);
  if (col < 0 || col >= buf.w || row < 0 || row >= buf.h) return;
  if (lum <= 0.03) return;
  const i = row * buf.w + col;
  if (layer < buf.layer[i]) return;
  if (layer === buf.layer[i] && lum <= buf.lum[i]) return;
  buf.lum[i] = clamp(lum);
  buf.layer[i] = layer;
  buf.color[i] = color;
}

function paintEllipse(buf, cx, cy, rx, ry, angle, palette, layer, opts = {}) {
  const { intensity = 1, shadeBoost = 0, pointy = false } = opts;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rad = Math.max(rx, ry) + 2;
  const minCol = Math.max(0, Math.floor((cx - rad) / CELL_W));
  const maxCol = Math.min(buf.w - 1, Math.ceil((cx + rad) / CELL_W));
  const minRow = Math.max(0, Math.floor(cy - rad));
  const maxRow = Math.min(buf.h - 1, Math.ceil(cy + rad));

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const px = col * CELL_W + CELL_W / 2;
      const py = row + 0.5;
      const dx = px - cx;
      const dy = py - cy;
      const u = dx * cos + dy * sin;
      let v = -dx * sin + dy * cos;
      if (pointy) {
        const taper = Math.max(0.2, 1 - 0.4 * (u / rx));
        v /= taper;
      }
      const q = Math.sqrt((u / rx) ** 2 + (v / ry) ** 2);
      if (q >= 1) continue;
      const edge = smoothstep(1.0, 0.72, q);
      const nx = u / rx;
      const ny = v / ry;
      const nz = Math.sqrt(Math.max(0, 1 - q * q));
      const key = -0.5 * nx - 0.65 * ny + 0.55 * nz;
      const spec = Math.pow(Math.max(0, -0.4 * nx - 0.5 * ny + 0.76 * nz), 10) * 0.16;
      const light = clamp(0.42 + 0.38 * key + 0.14 * (1 - q) + spec + shadeBoost);
      const stop = SHADE_STEPS[Math.min(SHADE_STEPS.length - 1, Math.floor(light * SHADE_STEPS.length))];
      paint(buf, px, py, light * edge * intensity, shade(palette, stop), layer);
    }
  }
}

function paintBox(buf, cx, cy, bw, bh, angle, boxPalette, ribbonPalette, layer, opts = {}) {
  const { ribbonW = 1.6, lidOver = 0.6, lidH = 2.6, boost = 0 } = opts;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rad = Math.hypot(bw, bh) + 3;
  const minCol = Math.max(0, Math.floor((cx - rad) / CELL_W));
  const maxCol = Math.min(buf.w - 1, Math.ceil((cx + rad) / CELL_W));
  const minRow = Math.max(0, Math.floor(cy - rad));
  const maxRow = Math.min(buf.h - 1, Math.ceil(cy + rad));

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const px = col * CELL_W + CELL_W / 2;
      const py = row + 0.5;
      const dx = px - cx;
      const dy = py - cy;
      const u = dx * cos + dy * sin;
      const v = -dx * sin + dy * cos;

      const inLid = Math.abs(u) <= bw / 2 + lidOver && v >= -bh / 2 - lidH * 0.35 && v <= -bh / 2 + lidH;
      const inBody = Math.abs(u) <= bw / 2 && v >= -bh / 2 && v <= bh / 2;
      if (!inLid && !inBody) continue;

      const isVRibbon = Math.abs(u) <= ribbonW / 2;
      const isHRibbon = inBody && Math.abs(v - 0.5) <= ribbonW * 0.45;
      const pal = isVRibbon || isHRibbon ? ribbonPalette : boxPalette;

      const uNorm = u / (bw / 2 + (inLid ? lidOver : 0));
      const vNorm = v / (bh / 2);
      const bevel = inLid ? 0.14 : v < -bh / 2 + lidH + 0.9 ? -0.14 : 0;
      const light = clamp(0.52 - 0.18 * uNorm - 0.14 * vNorm + bevel + boost);
      const stop = SHADE_STEPS[Math.min(SHADE_STEPS.length - 1, Math.floor(light * SHADE_STEPS.length))];
      paint(buf, px, py, light, shade(pal, stop), isVRibbon || isHRibbon ? layer + 1 : layer);
    }
  }

  // Bow loops on top center of the lid
  const topX = cx + sin * (bh / 2 + lidH * 0.4);
  const topY = cy - cos * (bh / 2 + lidH * 0.4);
  paintEllipse(buf, topX - Math.cos(angle) * 2.2, topY - Math.sin(angle) * 2.2, 2.2, 1.35, angle - 0.45, ribbonPalette, layer + 2, {
    shadeBoost: 0.1,
  });
  paintEllipse(buf, topX + Math.cos(angle) * 2.2, topY + Math.sin(angle) * 2.2, 2.2, 1.35, angle + 0.45, ribbonPalette, layer + 2, {
    shadeBoost: 0.1,
  });
  paintEllipse(buf, topX, topY, 1.1, 1.0, angle, ribbonPalette, layer + 3, { shadeBoost: 0.2 });
}

function paintHeart(buf, cx, cy, size, angle, palette, layer, opts = {}) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rad = size * 1.4 + 2;
  const minCol = Math.max(0, Math.floor((cx - rad) / CELL_W));
  const maxCol = Math.min(buf.w - 1, Math.ceil((cx + rad) / CELL_W));
  const minRow = Math.max(0, Math.floor(cy - rad));
  const maxRow = Math.min(buf.h - 1, Math.ceil(cy + rad));

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const px = col * CELL_W + CELL_W / 2;
      const py = row + 0.5;
      const dx = px - cx;
      const dy = py - cy;
      const u = (dx * cos + dy * sin) / size;
      const v = -(-dx * sin + dy * cos) / size;
      const eq = (u * u + v * v - 1) ** 3 - u * u * v * v * v;
      if (eq > 0) continue;
      const light = clamp(0.55 - 0.2 * u + 0.18 * v + (opts.shadeBoost ?? 0));
      const stop = SHADE_STEPS[Math.min(SHADE_STEPS.length - 1, Math.floor(light * SHADE_STEPS.length))];
      paint(buf, px, py, light, shade(palette, stop), layer);
    }
  }
}

function encodeCanvas(buf) {
  const activeRows = [];
  for (let y = 0; y < buf.h; y++) {
    let hasInk = false;
    for (let x = 0; x < buf.w; x++) {
      const i = y * buf.w + x;
      if (buf.layer[i] >= 0 && buf.lum[i] >= 0.03) {
        hasInk = true;
        break;
      }
    }
    if (hasInk) activeRows.push(y);
  }
  const minY = activeRows.length ? activeRows[0] : 0;
  const maxY = activeRows.length ? activeRows[activeRows.length - 1] : buf.h - 1;

  const rows = [];
  const plain = [];
  for (let y = minY; y <= maxY; y++) {
    let segments = "";
    let lastColor = null;
    let text = "";
    let plainRow = "";
    for (let x = 0; x < buf.w; x++) {
      const i = y * buf.w + x;
      const l = buf.lum[i];
      const active = buf.layer[i] >= 0 && l >= 0.03;
      const color = active ? buf.color[i] : "";
      const glyph = active ? RAMP[Math.min(RAMP.length - 1, Math.round(l * (RAMP.length - 1)))] : " ";
      plainRow += glyph;
      if (color !== lastColor) {
        if (text) segments += `${lastColor}:${text};`;
        lastColor = color;
        text = glyph;
      } else {
        text += glyph;
      }
    }
    if (text) segments += `${lastColor}:${text};`;
    rows.push(segments);
    plain.push(plainRow);
  }
  return { width: buf.w, height: rows.length, rows, plain };
}

const BERRY = { shadow: [76, 16, 36], mid: [168, 46, 80], highlight: [242, 152, 174] };
const CREAM = { shadow: [134, 108, 76], mid: [224, 198, 158], highlight: [255, 246, 224] };
const GOLD = { shadow: [122, 82, 24], mid: [218, 168, 74], highlight: [255, 232, 146] };
const PLUM = { shadow: [54, 28, 78], mid: [134, 86, 176], highlight: [218, 188, 246] };
const TEDDY = { shadow: [78, 42, 20], mid: [168, 112, 68], highlight: [232, 184, 134] };
const MUZZLE = { shadow: [148, 114, 80], mid: [228, 194, 154], highlight: [255, 238, 208] };
const BUNNY = { shadow: [146, 132, 116], mid: [232, 220, 202], highlight: [255, 250, 240] };
const PINK = { shadow: [140, 56, 78], mid: [226, 128, 148], highlight: [255, 204, 214] };
const CHOCO_DARK = { shadow: [34, 14, 8], mid: [88, 44, 24], highlight: [164, 104, 66] };
const CHOCO_MILK = { shadow: [66, 32, 16], mid: [144, 84, 46], highlight: [220, 162, 110] };
const DARK_EYE = { shadow: [18, 10, 8], mid: [36, 22, 18], highlight: [90, 72, 64] };

// Marvel palettes
const LOKI_GREEN = { shadow: [14, 48, 28], mid: [34, 122, 68], highlight: [108, 208, 138] };
const DOOM_GREEN = { shadow: [12, 42, 26], mid: [28, 104, 62], highlight: [94, 184, 128] };
const STEEL = { shadow: [62, 72, 84], mid: [144, 158, 174], highlight: [236, 244, 252] };
const CAP_RED = { shadow: [92, 14, 22], mid: [194, 34, 48], highlight: [248, 128, 136] };
const CAP_BLUE = { shadow: [16, 38, 86], mid: [38, 86, 178], highlight: [124, 174, 244] };
const ARC_CYAN = { shadow: [28, 114, 158], mid: [96, 214, 252], highlight: [228, 252, 255] };
const PEACH = { shadow: [152, 106, 78], mid: [232, 182, 148], highlight: [255, 228, 204] };
const LEATHER = { shadow: [48, 24, 12], mid: [118, 66, 34], highlight: [184, 124, 78] };
const BLACK_HAIR = { shadow: [14, 16, 20], mid: [34, 38, 48], highlight: [86, 94, 112] };
const DOOM_EYE = { shadow: [80, 190, 140], mid: [170, 255, 212], highlight: [242, 255, 248] };

function paintRect(buf, cx, cy, rw, rh, angle, palette, layer, opts = {}) {
  const { boost = 0, bevel = true } = opts;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rad = Math.hypot(rw, rh) + 2;
  const minCol = Math.max(0, Math.floor((cx - rad) / CELL_W));
  const maxCol = Math.min(buf.w - 1, Math.ceil((cx + rad) / CELL_W));
  const minRow = Math.max(0, Math.floor(cy - rad));
  const maxRow = Math.min(buf.h - 1, Math.ceil(cy + rad));

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const px = col * CELL_W + CELL_W / 2;
      const py = row + 0.5;
      const dx = px - cx;
      const dy = py - cy;
      const u = dx * cos + dy * sin;
      const v = -dx * sin + dy * cos;
      if (Math.abs(u) > rw / 2 || Math.abs(v) > rh / 2) continue;
      const uNorm = u / (rw / 2);
      const vNorm = v / (rh / 2);
      const edgeBevel = bevel && (Math.abs(uNorm) > 0.78 || Math.abs(vNorm) > 0.75) ? -0.1 : 0;
      const light = clamp(0.54 - 0.2 * uNorm - 0.16 * vNorm + edgeBevel + boost);
      const stop = SHADE_STEPS[Math.min(SHADE_STEPS.length - 1, Math.floor(light * SHADE_STEPS.length))];
      paint(buf, px, py, light, shade(palette, stop), layer);
    }
  }
}

function paintStar(buf, cx, cy, outerR, innerR, angle, palette, layer) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = angle - Math.PI / 2 + (i * Math.PI) / 5;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  const minCol = Math.max(0, Math.floor((cx - outerR - 1) / CELL_W));
  const maxCol = Math.min(buf.w - 1, Math.ceil((cx + outerR + 1) / CELL_W));
  const minRow = Math.max(0, Math.floor(cy - outerR - 1));
  const maxRow = Math.min(buf.h - 1, Math.ceil(cy + outerR + 1));

  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      const px = col * CELL_W + CELL_W / 2;
      const py = row + 0.5;
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i];
        const [xj, yj] = pts[j];
        if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
          inside = !inside;
        }
      }
      if (!inside) continue;
      paint(buf, px, py, 0.92, shade(palette, 0.95), layer);
    }
  }
}

function paintCurve(buf, x0, y0, cx, cy, x1, y1, width, palette, layer, opts = {}) {
  const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2.2);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const mt = 1 - t;
    const px = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
    const py = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
    const w = width * (opts.taper ? 1 - 0.52 * t : 1);
    paintEllipse(buf, px, py, w, w, 0, palette, layer, {
      shadeBoost: opts.shadeBoost ?? 0.08,
    });
  }
}

function rotPoint(cx, cy, dx, dy, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [cx + dx * c - dy * s, cy + dx * s + dy * c];
}

function generateLeft() {
  // Varied gift boxes (large, medium, small) + tilted plush teddy bear
  const buf = createCanvas(66, 36);

  // Large tall gift box tilted left (-13 deg)
  paintBox(buf, 9.2, 23.2, 11.2, 15.2, -0.23, BERRY, CREAM, 1, { ribbonW: 1.9, lidH: 3.1 });
  // Medium cream gift box tilted right (+11 deg)
  paintBox(buf, 22.8, 25.0, 8.8, 10.6, 0.19, CREAM, BERRY, 2, { ribbonW: 1.5, lidH: 2.3 });
  // Small petite gold box tilted left (-17 deg) in front
  paintBox(buf, 16.4, 28.2, 6.8, 7.6, -0.3, GOLD, BERRY, 5, { ribbonW: 1.3, lidH: 2.0 });

  // Plush teddy bear leaning playfully (+14 deg)
  const bx = 32.8;
  const by = 21.8;
  const ba = 0.24;
  const bp = (dx, dy) => rotPoint(bx, by, dx, dy, ba);
  // Ears
  for (const side of [-1, 1]) {
    const [ex, ey] = bp(side * 3.6, -9.2);
    paintEllipse(buf, ex, ey, 2.1, 2.1, ba, TEDDY, 4);
    paintEllipse(buf, ex, ey, 1.1, 1.1, ba, MUZZLE, 5);
  }
  // Body, belly & tummy heart
  const [bcx, bcy] = bp(0, 4.8);
  paintEllipse(buf, bcx, bcy, 5.1, 5.8, ba, TEDDY, 4);
  paintEllipse(buf, bcx, bcy, 3.0, 3.6, ba, MUZZLE, 5);
  const [bhx, bhy] = bp(0, 4.8);
  paintHeart(buf, bhx, bhy, 1.35, ba, PINK, 6, { shadeBoost: 0.08 });
  // Arms & feet
  const [alx, aly] = bp(-4.7, 3.2);
  const [arx, ary] = bp(4.7, 3.2);
  paintEllipse(buf, alx, aly, 1.8, 2.8, ba + 0.4, TEDDY, 5);
  paintEllipse(buf, arx, ary, 1.8, 2.8, ba - 0.4, TEDDY, 5);
  const [flx, fly] = bp(-3.4, 9.2);
  const [frx, fry] = bp(3.4, 9.2);
  paintEllipse(buf, flx, fly, 2.3, 1.7, ba - 0.2, TEDDY, 6);
  paintEllipse(buf, frx, fry, 2.3, 1.7, ba + 0.2, TEDDY, 6);
  // Head & muzzle
  const [hcx, hcy] = bp(0, -5.2);
  paintEllipse(buf, hcx, hcy, 4.6, 4.5, ba, TEDDY, 6);
  const [mcx, mcy] = bp(0, -3.8);
  paintEllipse(buf, mcx, mcy, 2.3, 1.8, ba, MUZZLE, 7);
  const [elx, ely] = bp(-1.7, -5.9);
  const [erx, ery] = bp(1.7, -5.9);
  paintEllipse(buf, elx, ely, 0.55, 0.55, ba, DARK_EYE, 8, { shadeBoost: -0.25 });
  paintEllipse(buf, erx, ery, 0.55, 0.55, ba, DARK_EYE, 8, { shadeBoost: -0.25 });
  const [nx, ny] = bp(0, -4.3);
  paintEllipse(buf, nx, ny, 0.8, 0.55, ba, DARK_EYE, 8, { shadeBoost: -0.2 });

  return encodeCanvas(buf);
}

function generateRight() {
  // Tilted plush bunny + angled heart chocolate box + bonbons + varied angled gift boxes
  const buf = createCanvas(66, 36);

  // Plush bunny leaning inward (-13 deg)
  const ux = 8.8;
  const uy = 22.0;
  const ua = -0.22;
  const up = (dx, dy) => rotPoint(ux, uy, dx, dy, ua);
  // Long ears
  const [leX, leY] = up(-2.0, -11.2);
  const [reX, reY] = up(2.0, -11.2);
  paintEllipse(buf, leX, leY, 1.4, 4.4, ua - 0.18, BUNNY, 3);
  paintEllipse(buf, leX, leY, 0.7, 3.0, ua - 0.18, PINK, 4);
  paintEllipse(buf, reX, reY, 1.4, 4.4, ua + 0.18, BUNNY, 3);
  paintEllipse(buf, reX, reY, 0.7, 3.0, ua + 0.18, PINK, 4);
  // Body & paws
  const [ubx, uby] = up(0, 4.5);
  paintEllipse(buf, ubx, uby, 4.2, 5.2, ua, BUNNY, 4);
  const [plx, ply] = up(-3.6, 3.6);
  const [prx, pry] = up(3.6, 3.6);
  paintEllipse(buf, plx, ply, 1.4, 2.2, ua + 0.35, BUNNY, 5);
  paintEllipse(buf, prx, pry, 1.4, 2.2, ua - 0.35, BUNNY, 5);
  const [ufx, ufy] = up(-2.5, 8.9);
  const [ufx2, ufy2] = up(2.5, 8.9);
  paintEllipse(buf, ufx, ufy, 2.0, 1.4, ua, BUNNY, 5);
  paintEllipse(buf, ufx2, ufy2, 2.0, 1.4, ua, BUNNY, 5);
  const [uhx, uhy] = up(0, 4.4);
  paintHeart(buf, uhx, uhy, 1.5, ua, PINK, 6, { shadeBoost: 0.08 });
  // Head & eyes
  const [uhcx, uhcy] = up(0, -4.4);
  paintEllipse(buf, uhcx, uhcy, 4.0, 3.8, ua, BUNNY, 6);
  const [uelx, uely] = up(-1.5, -5.0);
  const [uerx, uery] = up(1.5, -5.0);
  paintEllipse(buf, uelx, uely, 0.5, 0.5, ua, DARK_EYE, 7, { shadeBoost: -0.25 });
  paintEllipse(buf, uerx, uery, 0.5, 0.5, ua, DARK_EYE, 7, { shadeBoost: -0.25 });
  const [unx, uny] = up(0, -3.8);
  paintEllipse(buf, unx, uny, 0.65, 0.45, ua, PINK, 7);

  // Heart-shaped box of chocolates angled right (+15 deg)
  const hx = 21.6;
  const hy = 24.0;
  const ha = 0.26;
  paintHeart(buf, hx, hy, 7.2, ha, BERRY, 2, { shadeBoost: 0.06 });
  paintHeart(buf, hx, hy, 5.7, ha, DARK_EYE, 3, { shadeBoost: -0.28 });
  const truffles = [
    [-3.1, -2.0, CHOCO_DARK, CREAM],
    [0.0, -1.6, CHOCO_MILK, PINK],
    [3.1, -2.0, CHOCO_DARK, GOLD],
    [-1.8, 1.2, CHOCO_MILK, CREAM],
    [1.8, 1.2, CHOCO_DARK, PINK],
    [0.0, 3.6, CHOCO_MILK, GOLD],
  ];
  for (const [dx, dy, cPal, drizzle] of truffles) {
    const [tx, ty] = rotPoint(hx, hy, dx, dy, ha);
    paintEllipse(buf, tx, ty, 1.45, 1.4, ha, cPal, 4);
    paintEllipse(buf, tx - 0.12, ty - 0.12, 0.52, 0.45, ha, drizzle, 5, { shadeBoost: 0.12 });
  }

  // Gift boxes on the outer-right at contrasting angles (+13 deg & -16 deg)
  paintBox(buf, 32.8, 24.2, 9.6, 13.0, 0.22, PLUM, GOLD, 1, { ribbonW: 1.7, lidH: 2.7 });
  paintBox(buf, 28.4, 28.4, 6.2, 6.8, -0.28, GOLD, BERRY, 5, { ribbonW: 1.2, lidH: 1.8 });
  // Two chocolate truffles sitting near the front
  paintEllipse(buf, 14.8, 31.2, 1.45, 1.35, -0.2, CHOCO_DARK, 7);
  paintEllipse(buf, 14.7, 30.9, 0.48, 0.4, -0.2, GOLD, 8, { shadeBoost: 0.15 });
  paintEllipse(buf, 34.8, 31.4, 1.45, 1.35, 0.2, CHOCO_MILK, 7);
  paintEllipse(buf, 34.7, 31.1, 0.48, 0.4, 0.2, PINK, 8, { shadeBoost: 0.15 });

  return encodeCanvas(buf);
}

function generateMarvelLeft() {
  // Captain America's shield + Thor's hammer (Mjolnir) + Loki chibi
  const buf = createCanvas(66, 42);

  // Captain America's shield (bottom-left, tilted -12 deg)
  const sx = 8.4;
  const sy = 29.2;
  const sa = -0.21;
  paintEllipse(buf, sx, sy, 7.6, 7.4, sa, CAP_RED, 1, { shadeBoost: 0.06 });
  paintEllipse(buf, sx, sy, 5.8, 5.6, sa, STEEL, 2, { shadeBoost: 0.14 });
  paintEllipse(buf, sx, sy, 4.1, 3.9, sa, CAP_RED, 3, { shadeBoost: 0.06 });
  paintEllipse(buf, sx, sy, 2.5, 2.4, sa, CAP_BLUE, 4, { shadeBoost: 0.08 });
  paintStar(buf, sx, sy, 2.25, 0.9, sa, STEEL, 5);

  // Thor's Hammer — Mjolnir (center-left, tilted +20 deg)
  const hx = 21.6;
  const hy = 25.8;
  const ha = 0.35;
  // Leather-wrapped handle & pommel
  const [hTopX, hTopY] = rotPoint(hx, hy, 0, -2.5, ha);
  const [hBotX, hBotY] = rotPoint(hx, hy, 0, 10.2, ha);
  paintCurve(buf, hTopX, hTopY, (hTopX + hBotX) / 2, (hTopY + hBotY) / 2, hBotX, hBotY, 1.05, LEATHER, 2);
  paintEllipse(buf, hBotX, hBotY, 1.45, 1.05, ha, STEEL, 3, { shadeBoost: 0.08 });
  // Uru metallic hammerhead
  const [headX, headY] = rotPoint(hx, hy, 0, -4.4, ha);
  paintRect(buf, headX, headY, 9.6, 5.8, ha, STEEL, 4, { boost: 0.08 });
  // Center bevel band on Mjolnir
  paintRect(buf, headX, headY, 2.4, 5.8, ha, STEEL, 5, { boost: 0.16, bevel: false });

  // Loki Chibi (right side of left cluster, leaning +10 deg)
  const lx = 33.2;
  const ly = 26.8;
  const la = 0.17;
  const lp = (dx, dy) => rotPoint(lx, ly, dx, dy, la);

  // Green Asgardian cape behind body
  const [capeX, capeY] = lp(0, 6.2);
  paintEllipse(buf, capeX, capeY, 5.8, 6.4, la, LOKI_GREEN, 2, { shadeBoost: -0.14 });
  // Tunic body & gold chest armor
  const [bodyX, bodyY] = lp(0, 5.4);
  paintEllipse(buf, bodyX, bodyY, 4.1, 5.2, la, LOKI_GREEN, 3);
  const [chestX, chestY] = lp(0, 4.2);
  paintRect(buf, chestX, chestY, 2.2, 4.8, la, GOLD, 4, { boost: 0.08, bevel: false });
  // Arms & boots
  const [laX, laY] = lp(-4.2, 4.0);
  const [raX, raY] = lp(4.2, 4.0);
  paintEllipse(buf, laX, laY, 1.4, 2.4, la + 0.35, LOKI_GREEN, 4);
  paintEllipse(buf, raX, raY, 1.4, 2.4, la - 0.35, LOKI_GREEN, 4);
  const [lbX, lbY] = lp(-2.0, 10.6);
  const [rbX, rbY] = lp(2.0, 10.6);
  paintEllipse(buf, lbX, lbY, 1.5, 1.2, la, DARK_EYE, 5, { shadeBoost: -0.1 });
  paintEllipse(buf, rbX, rbY, 1.5, 1.2, la, DARK_EYE, 5, { shadeBoost: -0.1 });

  // Chibi face & dark hair
  const [hairX, hairY] = lp(0, -4.6);
  paintEllipse(buf, hairX, hairY, 4.7, 4.6, la, BLACK_HAIR, 4);
  const [faceX, faceY] = lp(0, -3.5);
  paintEllipse(buf, faceX, faceY, 3.8, 3.7, la, PEACH, 5, { shadeBoost: 0.06 });
  // Mischievous eyes
  const [leX, leY] = lp(-1.5, -3.8);
  const [reX, reY] = lp(1.5, -3.8);
  paintEllipse(buf, leX, leY, 0.55, 0.55, la, DARK_EYE, 6, { shadeBoost: -0.2 });
  paintEllipse(buf, reX, reY, 0.55, 0.55, la, DARK_EYE, 6, { shadeBoost: -0.2 });
  // Gold helmet brow + tall sweeping curved Loki horns!
  const [browX, browY] = lp(0, -6.5);
  paintRect(buf, browX, browY, 7.2, 2.0, la, GOLD, 6, { boost: 0.14 });
  const [lh0X, lh0Y] = lp(-2.4, -7.2);
  const [lhMX, lhMY] = lp(-5.6, -12.8);
  const [lh1X, lh1Y] = lp(-2.8, -17.4);
  paintCurve(buf, lh0X, lh0Y, lhMX, lhMY, lh1X, lh1Y, 1.15, GOLD, 7, { taper: true, shadeBoost: 0.16 });
  const [rh0X, rh0Y] = lp(2.4, -7.2);
  const [rhMX, rhMY] = lp(5.6, -12.8);
  const [rh1X, rh1Y] = lp(2.8, -17.4);
  paintCurve(buf, rh0X, rh0Y, rhMX, rhMY, rh1X, rh1Y, 1.15, GOLD, 7, { taper: true, shadeBoost: 0.16 });

  return encodeCanvas(buf);
}

function generateMarvelRight() {
  // Dr. Doom chibi + Iron Man's Arc Reactor core + hero tech gift crates
  const buf = createCanvas(66, 42);

  // Dr. Doom Chibi (left side of right cluster, leaning -10 deg)
  const dx = 8.4;
  const dy = 27.2;
  const da = -0.17;
  const dp = (ox, oy) => rotPoint(dx, dy, ox, oy, da);

  // Green cloak & tunic
  const [dCapeX, dCapeY] = dp(0, 5.2);
  paintEllipse(buf, dCapeX, dCapeY, 5.4, 6.2, da, DOOM_GREEN, 2, { shadeBoost: -0.06 });
  const [dBeltX, dBeltY] = dp(0, 6.2);
  paintRect(buf, dBeltX, dBeltY, 6.6, 1.3, da, LEATHER, 3);
  paintEllipse(buf, dBeltX, dBeltY, 1.1, 0.9, da, GOLD, 4, { shadeBoost: 0.14 });
  // Steel gauntlets & boots
  const [dArmLX, dArmLY] = dp(-4.1, 4.4);
  const [dArmRX, dArmRY] = dp(4.1, 4.4);
  paintEllipse(buf, dArmLX, dArmLY, 1.45, 2.3, da + 0.35, STEEL, 4);
  paintEllipse(buf, dArmRX, dArmRY, 1.45, 2.3, da - 0.35, STEEL, 4);
  const [dBootLX, dBootLY] = dp(-2.0, 10.6);
  const [dBootRX, dBootRY] = dp(2.0, 10.6);
  paintEllipse(buf, dBootLX, dBootLY, 1.5, 1.2, da, STEEL, 4);
  paintEllipse(buf, dBootRX, dBootRY, 1.5, 1.2, da, STEEL, 4);
  // Gold cloak clasps
  const [cLX, cLY] = dp(-2.6, 1.2);
  const [cRX, cRY] = dp(2.6, 1.2);
  paintEllipse(buf, cLX, cLY, 0.95, 0.95, da, GOLD, 5, { shadeBoost: 0.16 });
  paintEllipse(buf, cRX, cRY, 0.95, 0.95, da, GOLD, 5, { shadeBoost: 0.16 });
  // Iconic Dr. Doom green hood + steel mask + glowing mint eyes
  const [hoodX, hoodY] = dp(0, -4.8);
  paintEllipse(buf, hoodX, hoodY, 5.2, 5.5, da, DOOM_GREEN, 5, { shadeBoost: 0.04 });
  const [maskX, maskY] = dp(0, -4.2);
  paintEllipse(buf, maskX, maskY, 3.6, 3.9, da, STEEL, 6, { shadeBoost: 0.06 });
  const [dEyeLX, dEyeLY] = dp(-1.4, -4.8);
  const [dEyeRX, dEyeRY] = dp(1.4, -4.8);
  paintEllipse(buf, dEyeLX, dEyeLY, 0.72, 0.45, da + 0.15, DOOM_EYE, 7, { shadeBoost: 0.25 });
  paintEllipse(buf, dEyeRX, dEyeRY, 0.72, 0.45, da - 0.15, DOOM_EYE, 7, { shadeBoost: 0.25 });
  const [grilleX, grilleY] = dp(0, -2.2);
  paintRect(buf, grilleX, grilleY, 2.8, 1.4, da, DARK_EYE, 7, { boost: -0.18, bevel: false });

  // Iron Man's Arc Reactor Core (center, tilted +12 deg)
  const ax = 20.6;
  const ay = 28.6;
  const aa = 0.2;
  paintEllipse(buf, ax, ay, 7.0, 6.8, aa, CAP_RED, 2, { shadeBoost: 0.06 });
  paintEllipse(buf, ax, ay, 5.8, 5.6, aa, STEEL, 3, { shadeBoost: 0.1 });
  paintEllipse(buf, ax, ay, 4.7, 4.5, aa, DARK_EYE, 4, { shadeBoost: -0.25 });
  paintEllipse(buf, ax, ay, 4.0, 3.85, aa, ARC_CYAN, 5, { shadeBoost: 0.22 });
  // Radial metallic ribs on the Arc Reactor ring
  for (let k = 0; k < 6; k++) {
    const ra = aa + (k * Math.PI) / 3;
    const [rx, ry] = rotPoint(ax, ay, Math.cos(ra) * 3.1, Math.sin(ra) * 3.0, 0);
    paintEllipse(buf, rx, ry, 0.75, 0.7, ra, STEEL, 6, { shadeBoost: 0.05 });
  }
  paintEllipse(buf, ax, ay, 2.1, 2.0, aa, ARC_CYAN, 7, { shadeBoost: 0.35 });

  // Hero gift boxes / Stark & Latveria crates on outer-right (varied sizes & angles)
  paintBox(buf, 33.4, 29.6, 9.4, 12.2, 0.22, CAP_RED, GOLD, 1, { ribbonW: 1.7, lidH: 2.6 });
  paintBox(buf, 29.0, 33.6, 6.2, 6.8, -0.26, DOOM_GREEN, GOLD, 5, { ribbonW: 1.2, lidH: 1.8 });

  return encodeCanvas(buf);
}

const classicLeft = generateLeft();
const classicRight = generateRight();
const marvelLeft = generateMarvelLeft();
const marvelRight = generateMarvelRight();

const ts = `// Generated by scripts/generate-keepsakes.mjs — do not edit by hand.
export type AsciiKeepsake = {
  width: number;
  height: number;
  rows: string[];
};

export const BOUQUET_KEEPSAKES: Record<"classic" | "marvel", Record<"left" | "right", AsciiKeepsake>> = {
  classic: {
    left: {
      width: ${classicLeft.width},
      height: ${classicLeft.height},
      rows: [
${classicLeft.rows.map((r) => `        ${JSON.stringify(r)},`).join("\n")}
      ],
    },
    right: {
      width: ${classicRight.width},
      height: ${classicRight.height},
      rows: [
${classicRight.rows.map((r) => `        ${JSON.stringify(r)},`).join("\n")}
      ],
    },
  },
  marvel: {
    left: {
      width: ${marvelLeft.width},
      height: ${marvelLeft.height},
      rows: [
${marvelLeft.rows.map((r) => `        ${JSON.stringify(r)},`).join("\n")}
      ],
    },
    right: {
      width: ${marvelRight.width},
      height: ${marvelRight.height},
      rows: [
${marvelRight.rows.map((r) => `        ${JSON.stringify(r)},`).join("\n")}
      ],
    },
  },
};
`;

const target = path.resolve("src/data/keepsakes.ts");
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, ts, "utf8");
console.log(`Wrote ${target} (${(ts.length / 1024).toFixed(1)} KB)`);

const maxRows = Math.max(marvelLeft.plain.length, marvelRight.plain.length);
for (let y = 0; y < maxRows; y++) {
  console.log((marvelLeft.plain[y] ?? "").padEnd(marvelLeft.width) + " | " + (marvelRight.plain[y] ?? "").padEnd(marvelRight.width));
}
