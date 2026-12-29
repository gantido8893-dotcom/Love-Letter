import LZString from "lz-string";
import { DEFAULT_CARD, forShareCard, sanitizeCard, type CardConfig } from "./card";

const PREFIX = "#c=";

/** Compressed, URL-safe hash payload (no server storage required). */
export function encodeCard(card: CardConfig): string {
  const clean = sanitizeCard(forShareCard(card));
  return PREFIX + LZString.compressToEncodedURIComponent(JSON.stringify(clean));
}

export function decodeCard(payload: string): CardConfig | null {
  try {
    const raw = LZString.decompressFromEncodedURIComponent(payload.replace(/^#?c=/, ""));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return sanitizeCard(parsed);
  } catch {
    return null;
  }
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
