"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  DEFAULT_CARD,
  FLOWERS,
  FLOWER_IDS,
  MAX_IMAGES,
  MUSIC_PRESETS,
  STAMPS,
  THEMES,
  THEME_IDS,
  getMusicSrc,
  isSafeAudioUrl,
  isSafeImageUrl,
  sanitizeCard,
  type CardConfig,
  type FlowerId,
  type MusicPresetId,
  type PolaroidImage,
  type StampId,
  type ThemeId,
} from "@/lib/card";
import { encodeCard } from "@/lib/card-url";
import { isSupabaseConfigured, uploadImageFile, uploadMusicFile } from "@/lib/supabase";
import { AsciiBouquet } from "./AsciiBouquet";
import { AudioTrimmer } from "./AudioTrimmer";
import { Letter } from "./Letter";
import { Stamp } from "./Stamp";
import { SharePanel } from "./SharePanel";

const DRAFT_KEY = "keepsake-draft";
const LEGACY_DRAFT_KEYS = ["petal-and-seal-draft", "heart-envelope-draft"];

const SECTIONS = [
  { id: "theme", num: "01", label: "Theme" },
  { id: "flowers", num: "02", label: "Flowers" },
  { id: "stamp", num: "03", label: "Stamp" },
  { id: "letter", num: "04", label: "Letter" },
  { id: "photos", num: "05", label: "Photos" },
  { id: "music", num: "06", label: "Music" },
  { id: "share", num: "07", label: "Share" },
] as const;

const PHOTO_SLOT_LABELS = ["Top left", "Top right", "Bottom left", "Mid right"] as const;

async function compressImageToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file.");
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read that image."));
      el.src = objectUrl;
    });
    const maxDim = 480;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable.");
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", 0.72);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function AdminDashboard() {
  const [card, setCard] = useState<CardConfig>(DEFAULT_CARD);
  const [activeSection, setActiveSection] = useState<string>("theme");
  const [hydrated, setHydrated] = useState(false);
  const [urlDraft, setUrlDraft] = useState("");
  const [imageUrlDraft, setImageUrlDraft] = useState("");
  const [imageUploading, setImageUploading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [pendingAudioFile, setPendingAudioFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved =
          localStorage.getItem(DRAFT_KEY) ??
          LEGACY_DRAFT_KEYS.map((k) => localStorage.getItem(k)).find(Boolean) ??
          null;
        if (saved) setCard(sanitizeCard(JSON.parse(saved)));
      } catch {
        // Ignore malformed drafts
      }
      setHydrated(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(card));
    } catch {
      // Storage may be unavailable
    }
  }, [card, hydrated]);

  const sceneThemeId = card.theme ?? "classic";
  const sceneTheme = THEMES[sceneThemeId];
  const flowerTheme = FLOWERS[card.flower];
  const isMarvel = sceneThemeId === "marvel";
  const accent = isMarvel
    ? sceneTheme.accent
    : card.flower === "lilies"
      ? "#d8c79a"
      : flowerTheme.swatch;
  const previewUrl = `/${encodeCard(card)}`;
  const musicSrc = getMusicSrc(card.music);

  const setTheme = (theme: ThemeId) =>
    setCard((c) => {
      const nextStamp =
        theme === "marvel" && c.stamp === "heart-wax"
          ? "doom-helmet"
          : theme === "classic" && c.stamp === "doom-helmet"
            ? "heart-wax"
            : c.stamp;
      return { ...c, theme, stamp: nextStamp };
    });
  const setFlower = (flower: FlowerId) => setCard((c) => ({ ...c, flower }));
  const setStamp = (stamp: StampId) => setCard((c) => ({ ...c, stamp }));
  const setLetter = (key: keyof CardConfig["letter"], value: string) =>
    setCard((c) => ({ ...c, letter: { ...c.letter, [key]: value } }));
  const images = card.images ?? [];

  const handleImageFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setImageError(null);
    const remaining = MAX_IMAGES - images.length;
    if (remaining <= 0) {
      setImageError(`You can add up to ${MAX_IMAGES} Polaroid photos.`);
      return;
    }
    const batch = Array.from(files).slice(0, remaining);
    setImageUploading(true);
    try {
      const added: PolaroidImage[] = [];
      for (const file of batch) {
        if (isSupabaseConfigured()) {
          const uploaded = await uploadImageFile(file);
          added.push({ url: uploaded.url });
        } else {
          const dataUrl = await compressImageToDataUrl(file);
          added.push({ url: dataUrl });
        }
      }
      setCard((c) => ({
        ...c,
        images: [...(c.images ?? []), ...added].slice(0, MAX_IMAGES),
      }));
    } catch (err) {
      setImageError(err instanceof Error ? err.message : "Could not add image.");
    } finally {
      setImageUploading(false);
    }
  };

  const addImageUrl = () => {
    const trimmed = imageUrlDraft.trim();
    setImageError(null);
    if (!trimmed) return;
    if (images.length >= MAX_IMAGES) {
      setImageError(`You can add up to ${MAX_IMAGES} Polaroid photos.`);
      return;
    }
    if (!isSafeImageUrl(trimmed)) {
      setImageError("Enter a valid http(s) image URL.");
      return;
    }
    setCard((c) => ({
      ...c,
      images: [...(c.images ?? []), { url: trimmed }].slice(0, MAX_IMAGES),
    }));
    setImageUrlDraft("");
  };

  const updateImageCaption = (index: number, caption: string) =>
    setCard((c) => ({
      ...c,
      images: (c.images ?? []).map((img, i) => (i === index ? { ...img, caption } : img)),
    }));

  const moveImage = (index: number, delta: -1 | 1) =>
    setCard((c) => {
      const next = [...(c.images ?? [])];
      const target = index + delta;
      if (target < 0 || target >= next.length) return c;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...c, images: next };
    });

  const removeImage = (index: number) =>
    setCard((c) => ({
      ...c,
      images: (c.images ?? []).filter((_, i) => i !== index),
    }));

  const uploadAudioChoice = async (file: File) => {
    setUploadError(null);
    setUploadNotice(null);
    setUploading(true);
    try {
      const result = await uploadMusicFile(file);
      setCard((c) => ({
        ...c,
        music: { kind: "upload", value: result.url, label: result.label },
      }));
      setPendingAudioFile(null);
      setUploadNotice(`Uploaded "${result.label}" — shareable in your link.`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload failed.";
      if (!isSupabaseConfigured() && file.type.startsWith("audio/")) {
        const localUrl = URL.createObjectURL(file);
        setCard((c) => ({
          ...c,
          music: { kind: "url", value: localUrl, label: file.name },
        }));
        setPendingAudioFile(null);
        setUploadNotice(
          "Local preview only — this audio isn't included in shared links. Add Supabase (see README), use a direct audio URL, or pick a preset to share music."
        );
      } else {
        setUploadError(message);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setUploadNotice(null);
    setPendingAudioFile(file);
  };

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-brand">
          <span className="admin-brand-mark" aria-hidden="true">♥</span>
          <span className="admin-brand-name">Keepsake</span>
          <span className="admin-breadcrumb">/ studio</span>
        </div>
        <div className="admin-topbar-actions">
          <Link href="/" className="btn btn-ghost btn-small">
            Recipient view
          </Link>
          <a href={previewUrl} target="_blank" rel="noreferrer" className="btn btn-primary btn-small">
            Open preview ↗
          </a>
        </div>
      </header>

      <div className="admin-workspace">
        <nav className="admin-sidebar" aria-label="Composer sections">
          <p className="admin-sidebar-label">Composer</p>
          <div className="admin-sidebar-nav">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={`admin-nav-item ${activeSection === s.id ? "is-active" : ""}`}
                onClick={() => setActiveSection(s.id)}
              >
                <span className="admin-nav-num">{s.num}</span>
                <span>{s.label}</span>
              </a>
            ))}
          </div>
        </nav>

        <div className="admin-main">
          <div className="admin-intro">
            <p className="admin-eyebrow">Keepsake Studio</p>
            <h1>Send a bouquet that unfolds</h1>
            <p className="admin-subtitle">
              Pick a bloom, seal it with wax, tuck Polaroid snapshots behind the
              petals, and pair your letter with music.
            </p>
          </div>

          <div className="admin-controls">
          <section id="theme" className="admin-card">
            <div className="admin-section-head">
              <span className="step-num">01</span>
              <div>
                <h2>Theme</h2>
                <p>Changes the envelope, card design, keepsakes, and display backdrop.</p>
              </div>
            </div>
            <div className="flower-grid">
              {THEME_IDS.map((id) => {
                const t = THEMES[id];
                const active = sceneThemeId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`flower-option ${active ? "is-active" : ""}`}
                    onClick={() => setTheme(id)}
                    style={{ ["--swatch" as string]: t.swatch }}
                  >
                    <span className="flower-swatch" aria-hidden="true">
                      <span />
                    </span>
                    <span className="flower-name">{t.label}</span>
                    <span className="flower-note">{t.note}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section id="flowers" className="admin-card">
            <div className="admin-section-head">
              <span className="step-num">02</span>
              <div>
                <h2>Flowers &amp; background</h2>
                <p>The bouquet bloom stays timeless in every theme.</p>
              </div>
            </div>
            <div className="flower-grid">
              {FLOWER_IDS.map((id) => {
                const f = FLOWERS[id];
                const active = card.flower === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`flower-option ${active ? "is-active" : ""}`}
                    onClick={() => setFlower(id)}
                    style={{ ["--swatch" as string]: f.swatch, ["--dark" as string]: f.background }}
                  >
                    <span className="flower-swatch" aria-hidden="true">
                      <span />
                    </span>
                    <span className="flower-name">{f.label}</span>
                    <span className="flower-note">{f.note}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section id="stamp" className="admin-card">
            <div className="admin-section-head">
              <span className="step-num">03</span>
              <div>
                <h2>Stamp design</h2>
                <p>Wax seals and themed emblems for the envelope.</p>
              </div>
            </div>
            <div className="stamp-grid">
              {STAMPS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`stamp-option ${card.stamp === s.id ? "is-active" : ""}`}
                  onClick={() => setStamp(s.id)}
                >
                  <Stamp id={s.id} accent={accent} className="stamp-thumb" />
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </section>

          <section id="letter" className="admin-card">
            <div className="admin-section-head">
              <span className="step-num">04</span>
              <div>
                <h2>Your letter</h2>
                <p>Written by hand on aged paper.</p>
              </div>
            </div>
            <div className="form-row">
              <label className="field">
                <span>To</span>
                <input
                  type="text"
                  maxLength={100}
                  value={card.letter.to}
                  onChange={(e) => setLetter("to", e.target.value)}
                  placeholder="Recipient's name"
                />
              </label>
              <label className="field">
                <span>Date (optional)</span>
                <input
                  type="text"
                  maxLength={60}
                  value={card.letter.date}
                  onChange={(e) => setLetter("date", e.target.value)}
                  placeholder="30 December 2026"
                />
              </label>
            </div>
            <label className="field">
              <span>Message</span>
              <textarea
                rows={7}
                maxLength={2500}
                value={card.letter.body}
                onChange={(e) => setLetter("body", e.target.value)}
                placeholder="Write a personal note from the heart..."
              />
            </label>
            <label className="field">
              <span>Signature</span>
              <input
                type="text"
                maxLength={100}
                value={card.letter.from}
                onChange={(e) => setLetter("from", e.target.value)}
                placeholder="Forever yours"
              />
            </label>
          </section>

          <section id="photos" className="admin-card">
            <div className="admin-section-head">
              <span className="step-num">05</span>
              <div>
                <h2>Polaroid photos</h2>
                <p>Up to 4 Polaroid snapshots tucked behind the flowers.</p>
              </div>
            </div>

            <div className="photo-insert-row">
              <label className={`upload-drop photo-upload-drop ${images.length >= MAX_IMAGES ? "is-disabled" : ""}`}>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={imageUploading || images.length >= MAX_IMAGES}
                  onChange={(e) => {
                    void handleImageFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <span className="upload-icon">▣</span>
                <strong>
                  {imageUploading
                    ? "Adding photos…"
                    : images.length >= MAX_IMAGES
                      ? "All 4 Polaroid slots filled"
                      : "Upload Polaroid photos"}
                </strong>
                <small>JPG, PNG, WebP or GIF · {images.length}/{MAX_IMAGES} added</small>
              </label>

              <div className="photo-url-box">
                <label className="field">
                  <span>Or insert image URL</span>
                  <div className="photo-url-row">
                    <input
                      type="url"
                      value={imageUrlDraft}
                      disabled={images.length >= MAX_IMAGES}
                      onChange={(e) => setImageUrlDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addImageUrl();
                        }
                      }}
                      placeholder="Paste a direct image link (https://...)"
                    />
                    <button
                      type="button"
                      className="btn btn-ghost btn-small"
                      disabled={!imageUrlDraft.trim() || images.length >= MAX_IMAGES}
                      onClick={addImageUrl}
                    >
                      Insert
                    </button>
                  </div>
                </label>
                {!isSupabaseConfigured() ? (
                  <p className="field-hint">
                    Uploaded files are compressed right into your share link (links with photos may be too long for a QR code unless hosted via URL or Supabase).
                  </p>
                ) : null}
              </div>
            </div>

            {imageError ? <p className="field-error">{imageError}</p> : null}

            {images.length > 0 ? (
              <div className="photo-slots-grid">
                {images.map((img, idx) => (
                  <div key={`${idx}-${img.url.slice(0, 24)}`} className="photo-slot-card">
                    <div className="photo-slot-head">
                      <span className="photo-slot-badge">{PHOTO_SLOT_LABELS[idx]}</span>
                      <div className="photo-slot-actions">
                        <button
                          type="button"
                          className="photo-slot-btn"
                          onClick={() => moveImage(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move photo earlier"
                          title="Move earlier"
                        >
                          ←
                        </button>
                        <button
                          type="button"
                          className="photo-slot-btn"
                          onClick={() => moveImage(idx, 1)}
                          disabled={idx === images.length - 1}
                          aria-label="Move photo later"
                          title="Move later"
                        >
                          →
                        </button>
                        <button
                          type="button"
                          className="photo-slot-btn photo-slot-remove"
                          onClick={() => removeImage(idx)}
                          aria-label="Remove photo"
                          title="Remove photo"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                    <div className="photo-slot-polaroid">
                      <div className="photo-slot-frame">
                        {/* eslint-disable-next-line @next/next/no-img-element -- supports user-uploaded data URLs and arbitrary links */}
                        <img src={img.url} alt={`Polaroid ${idx + 1}`} />
                      </div>
                      <input
                        type="text"
                        className="photo-slot-caption"
                        maxLength={40}
                        value={img.caption ?? ""}
                        onChange={(e) => updateImageCaption(idx, e.target.value)}
                        placeholder="Optional caption…"
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </section>

          <section id="music" className="admin-card">
            <div className="admin-section-head">
              <span className="step-num">06</span>
              <div>
                <h2>Music</h2>
                <p>Starts gently when the envelope is opened.</p>
              </div>
            </div>
            <div className="music-tabs" role="tablist" aria-label="Music source">
              {(
                [
                  ["preset", "Preset"],
                  ["url", "Audio URL"],
                  ["upload", "Upload"],
                  ["none", "No music"],
                ] as const
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  role="tab"
                  aria-selected={card.music.kind === kind}
                  className={`music-tab ${card.music.kind === kind ? "is-active" : ""}`}
                  onClick={() => {
                    setPendingAudioFile(null);
                    setCard((c) => ({
                      ...c,
                      music:
                        kind === "preset"
                          ? { kind, value: c.music.kind === "preset" ? c.music.value : MUSIC_PRESETS[0].id }
                          : { kind, value: kind === "url" ? urlDraft : "" },
                    }));
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            {card.music.kind === "preset" ? (
              <div className="preset-list">
                {MUSIC_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`preset-item ${card.music.value === p.id ? "is-active" : ""}`}
                    onClick={() =>
                      setCard((c) => ({
                        ...c,
                        music: { kind: "preset", value: p.id as MusicPresetId },
                      }))
                    }
                  >
                    <span className="preset-icon">♪</span>
                    <span className="preset-text">
                      <strong>{p.label}</strong>
                      <small>{p.note}</small>
                    </span>
                    {card.music.value === p.id ? <span className="preset-check">✓</span> : null}
                  </button>
                ))}
                {musicSrc ? <audio className="preset-audio" src={musicSrc} controls preload="none" /> : null}
              </div>
            ) : null}

            {card.music.kind === "url" ? (
              <div className="music-panel">
                <label className="field">
                  <span>Direct audio URL (MP3, WAV, OGG…)</span>
                  <input
                    type="url"
                    value={urlDraft || (card.music.value.startsWith("blob:") ? "" : card.music.value)}
                    onChange={(e) => {
                      setUrlDraft(e.target.value);
                      const v = e.target.value.trim();
                      if (!v || isSafeAudioUrl(v)) {
                        setCard((c) => ({ ...c, music: { kind: "url", value: v } }));
                      }
                    }}
                    placeholder="Paste a direct MP3, WAV, or OGG link (https://...)"
                  />
                </label>
                {urlDraft && !isSafeAudioUrl(urlDraft) ? (
                  <p className="field-error">Use an http(s) link to an audio file.</p>
                ) : null}
                {musicSrc ? <audio className="preset-audio" src={musicSrc} controls preload="none" /> : null}
              </div>
            ) : null}

            {card.music.kind === "upload" ? (
              <div className="music-panel">
                {pendingAudioFile ? (
                  <AudioTrimmer
                    file={pendingAudioFile}
                    uploading={uploading}
                    onConfirm={uploadAudioChoice}
                    onUseOriginal={uploadAudioChoice}
                    onCancel={() => setPendingAudioFile(null)}
                  />
                ) : (
                  <label className="upload-drop">
                    <input
                      type="file"
                      accept="audio/*,.mp3,.wav,.ogg,.m4a"
                      disabled={uploading}
                      onChange={(e) => {
                        handleFile(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    <span className="upload-icon">♪</span>
                    <strong>{uploading ? "Uploading…" : "Choose an audio file"}</strong>
                    <small>MP3, WAV, OGG or M4A · crop 30s–60s after selecting</small>
                  </label>
                )}
                {!isSupabaseConfigured() ? (
                  <p className="field-hint">
                    Supabase isn&apos;t configured yet — uploads work as a local
                    preview only. See README to enable shareable uploads.
                  </p>
                ) : null}
                {musicSrc && !pendingAudioFile ? (
                  <audio className="preset-audio" src={musicSrc} controls preload="none" />
                ) : null}
              </div>
            ) : null}

            {uploadError ? <p className="field-error">{uploadError}</p> : null}
            {uploadNotice ? <p className="field-hint">{uploadNotice}</p> : null}
          </section>

          <section id="share" className="admin-card">
            <div className="admin-section-head">
              <span className="step-num">07</span>
              <div>
                <h2>Share</h2>
                <p>Send the link or print the QR code.</p>
              </div>
            </div>
            {card.music.value.startsWith("blob:") ? (
              <p className="field-hint">
                Note: your locally uploaded audio is only a preview and won&apos;t
                be included in the share link.
              </p>
            ) : null}
            <SharePanel card={card} />
          </section>
          </div>
        </div>

        <aside className="admin-preview-col">
          <div className="admin-preview-sticky">
            <div className="preview-heading">
              <div>
                <h2>Live preview</h2>
                <p className="preview-subtitle">
                  {sceneTheme.label} · {FLOWERS[card.flower].label} · {STAMPS.find((s) => s.id === card.stamp)?.label}
                </p>
              </div>
              <span className="preview-badge">{isMarvel ? "Marvel" : "Draft"}</span>
            </div>
            <div
              className="preview-frame"
              data-theme={sceneThemeId}
              style={{
                ["--bg" as string]: isMarvel ? sceneTheme.background : flowerTheme.background,
                ["--glow" as string]: isMarvel ? sceneTheme.glow : flowerTheme.glow,
                ["--accent" as string]: isMarvel ? sceneTheme.accent : flowerTheme.accent,
              }}
            >
              <div className="preview-bouquet">
                <AsciiBouquet
                  flower={card.flower}
                  theme={sceneThemeId}
                  images={card.images}
                  blooming={false}
                />
              </div>
              <div className="preview-letter">
                <Letter letter={card.letter} accent={accent} />
              </div>
              <div className="preview-stamp">
                <Stamp id={card.stamp} accent={accent} />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
