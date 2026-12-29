export const THEME_IDS = ["classic", "marvel"] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const FLOWER_IDS = ["roses", "lilacs", "lilies", "sunflowers"] as const;
export type FlowerId = (typeof FLOWER_IDS)[number];

export const STAMP_IDS = [
  "heart-wax",
  "botanical",
  "postmark",
  "ribbon",
  "minimal",
  "doom-helmet",
] as const;
export type StampId = (typeof STAMP_IDS)[number];

export const MUSIC_PRESET_IDS = [
  "moonlit-piano",
  "warm-strings",
  "music-box",
] as const;
export type MusicPresetId = (typeof MUSIC_PRESET_IDS)[number];

export type MusicConfig = {
  kind: "none" | "preset" | "url" | "upload";
  value: string;
  label?: string;
};

export type PolaroidImage = {
  url: string;
  caption?: string;
};

export const MAX_IMAGES = 4;

export type LetterConfig = {
  to: string;
  body: string;
  from: string;
  date: string;
};

export type CardConfig = {
  theme?: ThemeId;
  flower: FlowerId;
  stamp: StampId;
  letter: LetterConfig;
  music: MusicConfig;
  images?: PolaroidImage[];
};

export type SceneThemeMeta = {
  id: ThemeId;
  label: string;
  note: string;
  swatch: string;
  background: string;
  glow: string;
  accent: string;
};

export const THEMES: Record<ThemeId, SceneThemeMeta> = {
  classic: {
    id: "classic",
    label: "Classic",
    note: "Velvet parchment, wax seals & cozy keepsakes",
    swatch: "#b93550",
    background: "#230b13",
    glow: "#4d1629",
    accent: "#e79aa8",
  },
  marvel: {
    id: "marvel",
    label: "Marvel",
    note: "Loki & Dr. Doom chibis, Mjolnir, Cap's shield & Arc core",
    swatch: "#2c8c5a",
    background: "#0b0f18",
    glow: "#173c2e",
    accent: "#6ee7b7",
  },
};

export type FlowerTheme = {
  id: FlowerId;
  label: string;
  note: string;
  /** Darker tone of the flower's shade, used as the scene background. */
  background: string;
  /** Soft radial glow behind the ASCII bouquet. */
  glow: string;
  accent: string;
  ink: string;
  swatch: string;
};

export const FLOWERS: Record<FlowerId, FlowerTheme> = {
  roses: {
    id: "roses",
    label: "Roses",
    note: "Deep crimson & velvet burgundy",
    background: "#230b13",
    glow: "#4d1629",
    accent: "#e79aa8",
    ink: "#f8e3e7",
    swatch: "#b42548",
  },
  lilacs: {
    id: "lilacs",
    label: "Lilacs",
    note: "Soft violet & dusk plum",
    background: "#1a112c",
    glow: "#3a265e",
    accent: "#c8b4f2",
    ink: "#ece6fb",
    swatch: "#8a68cc",
  },
  lilies: {
    id: "lilies",
    label: "Lilies",
    note: "Ivory cream & shadowed moss",
    background: "#151f19",
    glow: "#2e4134",
    accent: "#e7dfc3",
    ink: "#f5f1e4",
    swatch: "#e7deb9",
  },
  sunflowers: {
    id: "sunflowers",
    label: "Sunflowers",
    note: "Golden amber & warm umber",
    background: "#241707",
    glow: "#4c3210",
    accent: "#f3c762",
    ink: "#fbf0d5",
    swatch: "#e5a91d",
  },
};

export const STAMPS: { id: StampId; label: string; note: string }[] = [
  { id: "heart-wax", label: "Heart Wax Seal", note: "Classic pressed wax" },
  { id: "botanical", label: "Botanical Crest", note: "Laurel & heart" },
  { id: "postmark", label: "Vintage Postmark", note: "Ink cancellation rings" },
  { id: "ribbon", label: "Ribbon Heart", note: "Tied with a bow" },
  { id: "minimal", label: "Minimal Line", note: "Fine single stroke" },
  { id: "doom-helmet", label: "Dr. Doom Seal", note: "Latverian steel mask" },
];

export const MUSIC_PRESETS: {
  id: MusicPresetId;
  label: string;
  src: string;
  note: string;
}[] = [
  {
    id: "moonlit-piano",
    label: "Moonlit Piano",
    src: "/audio/moonlit-piano.wav",
    note: "Soft arpeggio",
  },
  {
    id: "warm-strings",
    label: "Warm Strings",
    src: "/audio/warm-strings.wav",
    note: "Slow ambient pad",
  },
  {
    id: "music-box",
    label: "Music Box",
    src: "/audio/music-box.wav",
    note: "Delicate chimes",
  },
];

export const DEFAULT_CARD: CardConfig = {
  theme: "classic",
  flower: "roses",
  stamp: "heart-wax",
  letter: {
    to: "My dearest",
    body: "If this little envelope found its way to you, know that someone thought of you today — with all the warmth a handful of flowers can hold.\n\nI hope your days are soft, your heart is light, and that you always keep a little room for beauty.",
    from: "Always, with love",
    date: "",
  },
  music: {
    kind: "preset",
    value: "moonlit-piano",
  },
  images: [],
};

export function getMusicSrc(music: MusicConfig): string | null {
  if (music.kind === "none") return null;
  if (music.kind === "preset") {
    return MUSIC_PRESETS.find((p) => p.id === music.value)?.src ?? null;
  }
  if (music.kind === "url" || music.kind === "upload") {
    return isSafeAudioUrl(music.value) ? music.value : null;
  }
  return null;
}

/** Allow relative audio paths, http(s) URLs, and same-session blob previews. */
export function isSafeAudioUrl(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.startsWith("/audio/") && !trimmed.includes("..")) return true;
  if (trimmed.startsWith("blob:")) return true;
  try {
    const u = new URL(trimmed);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** Allow http(s) URLs, same-session blob previews, and raster image data URLs. */
export function isSafeImageUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("blob:")) return true;
  if (/^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed.length <= 65000;
  }
  try {
    const u = new URL(trimmed);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

/** Blob URLs exist only in one browser tab, so strip them from shared links. */
export function forShareCard(card: CardConfig): CardConfig {
  const nextMusic = card.music.value.startsWith("blob:")
    ? { kind: "none" as const, value: "" }
    : card.music;
  const nextImages = (card.images ?? []).filter((img) => !img.url.startsWith("blob:"));
  return { ...card, music: nextMusic, images: nextImages };
}

const clampText = (v: unknown, max: number) =>
  typeof v === "string" ? v.slice(0, max) : "";

/** Validate untrusted JSON coming from the share URL. */
export function sanitizeCard(raw: unknown): CardConfig {
  if (!raw || typeof raw !== "object") return DEFAULT_CARD;
  const obj = raw as Record<string, unknown>;
  const letter = (obj.letter && typeof obj.letter === "object"
    ? obj.letter
    : {}) as Record<string, unknown>;

  const theme = THEME_IDS.includes(obj.theme as ThemeId)
    ? (obj.theme as ThemeId)
    : "classic";
  const flower = FLOWER_IDS.includes(obj.flower as FlowerId)
    ? (obj.flower as FlowerId)
    : DEFAULT_CARD.flower;
  const stamp = STAMP_IDS.includes(obj.stamp as StampId)
    ? (obj.stamp as StampId)
    : DEFAULT_CARD.stamp;

  const musicRaw = (obj.music && typeof obj.music === "object"
    ? obj.music
    : {}) as Record<string, unknown>;
  const kind = musicRaw.kind;
  let music: MusicConfig = { kind: "none", value: "" };
  if (kind === "preset" && MUSIC_PRESET_IDS.includes(musicRaw.value as MusicPresetId)) {
    music = { kind: "preset", value: musicRaw.value as string };
  } else if ((kind === "url" || kind === "upload") && typeof musicRaw.value === "string") {
    const value = musicRaw.value.slice(0, 1200);
    if (isSafeAudioUrl(value)) {
      music = {
        kind,
        value,
        label: clampText(musicRaw.label, 80) || undefined,
      };
    }
  }

  const imagesRaw = Array.isArray(obj.images) ? obj.images : [];
  const images: PolaroidImage[] = [];
  for (const item of imagesRaw) {
    if (images.length >= MAX_IMAGES) break;
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.url !== "string" || !isSafeImageUrl(rec.url)) continue;
    const caption = clampText(rec.caption, 40).trim();
    images.push({
      url: rec.url.trim(),
      ...(caption ? { caption } : {}),
    });
  }

  return {
    theme,
    flower,
    stamp,
    letter: {
      to: clampText(letter.to, 100),
      body: clampText(letter.body, 2500),
      from: clampText(letter.from, 100),
      date: clampText(letter.date, 60),
    },
    music,
    images,
  };
}
