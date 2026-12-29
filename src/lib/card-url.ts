import LZString from "lz-string";
import {
  DEFAULT_CARD,
  FLOWER_IDS,
  MUSIC_PRESET_IDS,
  STAMP_IDS,
  THEME_IDS,
  forShareCard,
  sanitizeCard,
  type CardConfig,
} from "./card";

const PREFIX = "#c=";
const SHORT_PREFIX = "#s=";
const PACK_VERSION = 1;

function packCard(card: CardConfig): unknown {
  const flowerIdx = Math.max(0, FLOWER_IDS.indexOf(card.flower));
  const stampIdx = Math.max(0, STAMP_IDS.indexOf(card.stamp));

  let musicPacked: unknown = 0;
  if (card.music.kind === "preset") {
    const idx = MUSIC_PRESET_IDS.indexOf(card.music.value as (typeof MUSIC_PRESET_IDS)[number]);
    musicPacked = idx >= 0 ? [1, idx] : 0;
  } else if (card.music.kind === "url" || card.music.kind === "upload") {
    const kindCode = card.music.kind === "url" ? 2 : 3;
    musicPacked = card.music.label
      ? [kindCode, card.music.value, card.music.label]
      : [kindCode, card.music.value];
  }

  const imagesPacked = (card.images ?? []).map((img) =>
    img.caption ? [img.url, img.caption] : [img.url]
  );

  const themeIdx = Math.max(0, THEME_IDS.indexOf(card.theme ?? "classic"));

  const tuple: unknown[] = [
    PACK_VERSION,
    flowerIdx,
    stampIdx,
    [card.letter.to, card.letter.body, card.letter.from, card.letter.date],
    musicPacked,
    imagesPacked,
  ];
  if (themeIdx > 0) {
    tuple.push(themeIdx);
  } else if (imagesPacked.length === 0) {
    tuple.pop();
  }
  return tuple;
}

function unpackCard(raw: unknown): unknown {
  if (!Array.isArray(raw) || raw[0] !== PACK_VERSION) return raw;
  const flower = FLOWER_IDS[Number(raw[1])] ?? DEFAULT_CARD.flower;
  const stamp = STAMP_IDS[Number(raw[2])] ?? DEFAULT_CARD.stamp;
  const letterArr = Array.isArray(raw[3]) ? raw[3] : [];

  let music: unknown = { kind: "none", value: "" };
  const m = raw[4];
  if (Array.isArray(m)) {
    if (m[0] === 1) {
      const preset = MUSIC_PRESET_IDS[Number(m[1])];
      if (preset) music = { kind: "preset", value: preset };
    } else if (m[0] === 2 || m[0] === 3) {
      music = {
        kind: m[0] === 2 ? "url" : "upload",
        value: typeof m[1] === "string" ? m[1] : "",
        label: typeof m[2] === "string" ? m[2] : undefined,
      };
    }
  }

  const images = Array.isArray(raw[5])
    ? raw[5].map((entry) =>
        Array.isArray(entry)
          ? { url: entry[0], ...(entry[1] ? { caption: entry[1] } : {}) }
          : entry
      )
    : [];

  const theme = THEME_IDS[Number(raw[6])] ?? "classic";

  return {
    theme,
    flower,
    stamp,
    letter: {
      to: letterArr[0] ?? "",
      body: letterArr[1] ?? "",
      from: letterArr[2] ?? "",
      date: letterArr[3] ?? "",
    },
    music,
    images,
  };
}

/** Compressed, URL-safe hash payload (no server storage required). */
export function encodeCard(card: CardConfig): string {
  const clean = sanitizeCard(forShareCard(card));
  return PREFIX + LZString.compressToEncodedURIComponent(JSON.stringify(packCard(clean)));
}

export function decodeCard(payload: string): CardConfig | null {
  try {
    const raw = LZString.decompressFromEncodedURIComponent(payload.replace(/^#?c=/, ""));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return sanitizeCard(unpackCard(parsed));
  } catch {
    return null;
  }
}

export function getShortIdFromLocation(): string | null {
  if (typeof window === "undefined") return null;
  const hash = window.location.hash;
  if (!hash.startsWith(SHORT_PREFIX)) return null;
  const id = hash.slice(SHORT_PREFIX.length).trim();
  return /^[a-z0-9_-]{4,24}$/i.test(id) ? id : null;
}

export function isShareLocation(): boolean {
  if (typeof window === "undefined") return false;
  const hash = window.location.hash;
  return hash.startsWith(PREFIX) || hash.startsWith(SHORT_PREFIX);
}

export function readCardFromLocation(): CardConfig {
  if (typeof window === "undefined") return DEFAULT_CARD;
  const hash = window.location.hash;
  if (!hash.startsWith(PREFIX)) return DEFAULT_CARD;
  return decodeCard(hash) ?? DEFAULT_CARD;
}

export function buildShareUrl(card: CardConfig, origin?: string): string {
  const base = origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/${encodeCard(card)}`;
}

export function buildShortShareUrl(id: string, origin?: string): string {
  const base = origin ?? (typeof window !== "undefined" ? window.location.origin : "");
  return `${base}/${SHORT_PREFIX}${id}`;
}
