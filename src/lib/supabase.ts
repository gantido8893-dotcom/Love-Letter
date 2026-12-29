import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const BUCKET = "card-music";
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/ogg",
  "audio/mp4",
  "audio/aac",
  "audio/webm",
];
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

let client: SupabaseClient | null = null;
function getClient(): SupabaseClient {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error("Supabase is not configured.");
  }
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return client;
}

export type UploadResult = { url: string; label: string };

/**
 * Uploads an audio file to the public Supabase Storage bucket and returns
 * its permanent public URL, which can then be embedded in a share link.
 */
export async function uploadMusicFile(file: File): Promise<UploadResult> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const typeOk = ALLOWED_TYPES.includes(file.type) || ["mp3", "wav", "ogg", "m4a", "aac"].includes(ext);
  if (!typeOk) {
    throw new Error("Please choose an MP3, WAV, OGG, or M4A audio file.");
  }
  if (file.size > MAX_AUDIO_BYTES) {
    throw new Error("Audio must be 10 MB or smaller.");
  }
  if (!isSupabaseConfigured()) {
    throw new Error(
      "Uploads need Supabase configured (see README). You can still use a preset or paste an audio URL."
    );
  }

  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const path = `uploads/${id}.${ext || "mp3"}`;
  const supabase = getClient();
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type || "audio/mpeg",
    upsert: false,
  });
  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  if (!data?.publicUrl) {
    throw new Error("Could not get the public audio URL.");
  }
  return {
    url: data.publicUrl,
    label: file.name.replace(/\.[^.]+$/, "").slice(0, 60),
  };
}

/**
 * Uploads a Polaroid image to the public Supabase Storage bucket and returns
 * its permanent public URL.
 */
export async function uploadImageFile(file: File): Promise<UploadResult> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const typeOk =
    ALLOWED_IMAGE_TYPES.includes(file.type) || ["jpg", "jpeg", "png", "webp", "gif"].includes(ext);
  if (!typeOk) {
    throw new Error("Please choose a JPG, PNG, WebP, or GIF image.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error("Image must be 8 MB or smaller.");
  }
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase is not configured.");
  }

  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const path = `uploads/images/${id}.${ext || "jpg"}`;
  const supabase = getClient();
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type || "image/jpeg",
    upsert: false,
  });
  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  if (!data?.publicUrl) {
    throw new Error("Could not get the public image URL.");
  }
  return {
    url: data.publicUrl,
    label: file.name.replace(/\.[^.]+$/, "").slice(0, 40),
  };
}
