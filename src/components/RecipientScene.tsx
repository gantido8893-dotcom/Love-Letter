"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FLOWERS, THEMES, getMusicSrc, type CardConfig } from "@/lib/card";
import {
  getShortIdFromLocation,
  isShareLocation,
  readCardFromLocation,
} from "@/lib/card-url";
import { loadShortCard } from "@/lib/supabase";
import { Envelope } from "./Envelope";
import { AsciiBouquet } from "./AsciiBouquet";
import { BouquetKeepsakes } from "./BouquetKeepsakes";
import { HeartSwarm, SWARM_LIFETIME_MS } from "./HeartSwarm";
import { LetterScroller } from "./LetterScroller";
import { MusicToggle, useMusicPlayer } from "./MusicPlayer";

type Phase = "sealed" | "opening" | "open";

const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function RecipientScene({ initialCard }: { initialCard: CardConfig }) {
  const [card, setCard] = useState<CardConfig>(initialCard);
  // Default to true during SSR/initial render so "Create your own" never flashes on shared links.
  const [isRecipientLink, setIsRecipientLink] = useState(true);
  const [loadingShort, setLoadingShort] = useState(false);
  const [phase, setPhase] = useState<Phase>("sealed");
  const [swarmTrigger, setSwarmTrigger] = useState(0);
  const sceneRef = useRef<HTMLElement | null>(null);
  const openTimer = useRef<number | undefined>(undefined);
  const swarmTimer = useRef<number | undefined>(undefined);
  const musicSrc = getMusicSrc(card.music);
  const { play, toggle, muted } = useMusicPlayer(musicSrc);
  const sceneThemeId = card.theme ?? "classic";
  const sceneTheme = THEMES[sceneThemeId];
  const flowerTheme = FLOWERS[card.flower];
  const isMarvel = sceneThemeId === "marvel";
  const accent = isMarvel
    ? sceneTheme.accent
    : card.flower === "lilies"
      ? "#d8c79a"
      : flowerTheme.swatch;
  const heartPalette = isMarvel
    ? ["#e13548", "#3ecf8e", "#60d5ff", "#e8c067", "#eef5f9"]
    : [accent, flowerTheme.accent, "#fff2e2", "#f6a6b8", "#d95b78"];

  useEffect(() => {
    let active = true;
    const syncFromHash = async () => {
      const shared = isShareLocation();
      setIsRecipientLink(shared);
      const shortId = getShortIdFromLocation();
      if (shortId) {
        setLoadingShort(true);
        const loaded = await loadShortCard(shortId);
        if (!active) return;
        setCard(loaded ?? initialCard);
        setLoadingShort(false);
        return;
      }
      setLoadingShort(false);
      setCard(readCardFromLocation());
    };
    void syncFromHash();

    const onHashChange = () => {
      setPhase("sealed");
      sceneRef.current?.style.setProperty("--p", "0");
      setSwarmTrigger(0);
      window.scrollTo({ top: 0 });
      void syncFromHash();
    };
    window.addEventListener("hashchange", onHashChange);
    return () => {
      active = false;
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [initialCard]);

  useEffect(() => {
    const el = sceneRef.current;
    if (phase !== "open" || !el) return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const range = Math.max(1, window.innerHeight * 0.72);
        el.style.setProperty("--p", clamp(window.scrollY / range).toFixed(4));
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [phase]);

  useEffect(() => {
    return () => {
      window.clearTimeout(openTimer.current);
      window.clearTimeout(swarmTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!isRecipientLink) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (
        e.key === "F12" ||
        (mod && (key === "c" || key === "x" || key === "s" || key === "p" || key === "u")) ||
        (mod && e.shiftKey && (key === "i" || key === "j" || key === "c"))
      ) {
        e.preventDefault();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isRecipientLink]);

  const handleOpen = useCallback(() => {
    if (phase !== "sealed") return;
    setPhase("opening");
    setSwarmTrigger((n) => n + 1);
    // Must be called synchronously in the click handler for autoplay policies.
    play();
    window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(() => setPhase("open"), 920);
    window.clearTimeout(swarmTimer.current);
    swarmTimer.current = window.setTimeout(() => setSwarmTrigger(0), SWARM_LIFETIME_MS);
  }, [phase, play]);

  const handleReset = useCallback(() => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(swarmTimer.current);
    setSwarmTrigger(0);
    setPhase("sealed");
    sceneRef.current?.style.setProperty("--p", "0");
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  return (
    <main
      ref={sceneRef}
      className="recipient-scene"
      data-theme={sceneThemeId}
      data-protected={isRecipientLink ? "true" : undefined}
      onContextMenu={isRecipientLink ? (e) => e.preventDefault() : undefined}
      onCopy={isRecipientLink ? (e) => e.preventDefault() : undefined}
      onCut={isRecipientLink ? (e) => e.preventDefault() : undefined}
      onDragStart={isRecipientLink ? (e) => e.preventDefault() : undefined}
      style={{
        ["--bg" as string]: isMarvel ? sceneTheme.background : flowerTheme.background,
        ["--glow" as string]: isMarvel ? sceneTheme.glow : flowerTheme.glow,
        ["--accent" as string]: isMarvel ? sceneTheme.accent : flowerTheme.accent,
        ["--ink" as string]: flowerTheme.ink,
        ["--p" as string]: 0,
      }}
    >
      <div className="scene-vignette" aria-hidden="true" />
      <div className="scene-grain" aria-hidden="true" />
      {isMarvel ? <div className="scene-marvel-grid" aria-hidden="true" /> : null}

      {!isRecipientLink ? (
        <div className="scene-topbar">
          <Link href="/admin" className="scene-topbar-link">
            Create your own
          </Link>
        </div>
      ) : null}

      {phase !== "open" ? (
        <div className="envelope-stage">
          {loadingShort ? (
            <p className="envelope-loading">Opening your keepsake…</p>
          ) : (
            <Envelope
              theme={sceneThemeId}
              stamp={card.stamp}
              accent={accent}
              heartColors={heartPalette}
              opening={phase === "opening"}
              onOpen={handleOpen}
            />
          )}
        </div>
      ) : (
        <>
          <section className="scene-stage" aria-label={`${flowerTheme.label} bouquet`}>
            <AsciiBouquet
              flower={card.flower}
              theme={sceneThemeId}
              images={card.images}
              blooming
            />
            <p className="scroll-cue" aria-hidden="true">
              Scroll for the letter
              <span>↓</span>
            </p>
          </section>
          <LetterScroller letter={card.letter} accent={accent} />
          <BouquetKeepsakes theme={sceneThemeId} />
          {musicSrc ? (
            <MusicToggle muted={muted} onToggle={toggle} accent={isMarvel ? sceneTheme.accent : flowerTheme.accent} />
          ) : null}
          <button type="button" onClick={handleReset} className="scene-replay">
            ↺ Seal again
          </button>
        </>
      )}

      <HeartSwarm triggerId={swarmTrigger} colors={heartPalette} />
    </main>
  );
}
