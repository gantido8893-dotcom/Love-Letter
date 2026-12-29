"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FLOWERS, getMusicSrc, type CardConfig } from "@/lib/card";
import { getShortIdFromLocation, readCardFromLocation } from "@/lib/card-url";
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
  const [loadingShort, setLoadingShort] = useState(false);
  const [phase, setPhase] = useState<Phase>("sealed");
  const [scrollProgress, setScrollProgress] = useState(0);
  const [swarmTrigger, setSwarmTrigger] = useState(0);
  const openTimer = useRef<number | undefined>(undefined);
  const swarmTimer = useRef<number | undefined>(undefined);
  const musicSrc = getMusicSrc(card.music);
  const { play, toggle, muted } = useMusicPlayer(musicSrc);
  const theme = FLOWERS[card.flower];
  const accent = card.flower === "lilies" ? "#d8c79a" : theme.swatch;

  useEffect(() => {
    let active = true;
    const syncFromHash = async () => {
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
      setScrollProgress(0);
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
    if (phase !== "open") return;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const range = Math.max(1, window.innerHeight * 0.72);
        setScrollProgress(clamp(window.scrollY / range));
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

  const handleOpen = useCallback(() => {
    if (phase !== "sealed") return;
    setPhase("opening");
    setSwarmTrigger((n) => n + 1);
    // Must be called synchronously in the click handler for autoplay policies.
    play();
    window.clearTimeout(openTimer.current);
    openTimer.current = window.setTimeout(() => setPhase("open"), 1420);
    window.clearTimeout(swarmTimer.current);
    swarmTimer.current = window.setTimeout(() => setSwarmTrigger(0), SWARM_LIFETIME_MS);
  }, [phase, play]);

  const handleReset = useCallback(() => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(swarmTimer.current);
    setSwarmTrigger(0);
    setPhase("sealed");
    setScrollProgress(0);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  return (
    <main
      className="recipient-scene"
      style={{
        ["--bg" as string]: theme.background,
        ["--glow" as string]: theme.glow,
        ["--accent" as string]: theme.accent,
        ["--ink" as string]: theme.ink,
        ["--p" as string]: scrollProgress,
      }}
    >
      <div className="scene-vignette" aria-hidden="true" />
      <div className="scene-grain" aria-hidden="true" />

      <div className="scene-topbar">
        <Link href="/admin" className="scene-topbar-link">
          Create your own
        </Link>
      </div>

      {phase !== "open" ? (
        <div className="envelope-stage">
          {loadingShort ? (
            <p className="envelope-loading">Opening your keepsake…</p>
          ) : (
            <Envelope
              stamp={card.stamp}
              accent={accent}
              heartColors={[accent, theme.accent, "#fff2e2"]}
              opening={phase === "opening"}
              onOpen={handleOpen}
            />
          )}
        </div>
      ) : (
        <>
          <section className="scene-stage" aria-label={`${theme.label} bouquet`}>
            <AsciiBouquet flower={card.flower} images={card.images} blooming />
            <p className="scroll-cue" aria-hidden="true">
              Scroll for the letter
              <span>↓</span>
            </p>
          </section>
          <LetterScroller letter={card.letter} accent={accent} />
          <BouquetKeepsakes />
          {musicSrc ? (
            <MusicToggle muted={muted} onToggle={toggle} accent={theme.accent} />
          ) : null}
          <button type="button" onClick={handleReset} className="scene-replay">
            ↺ Seal again
          </button>
        </>
      )}

      <HeartSwarm
        triggerId={swarmTrigger}
        colors={[accent, theme.accent, "#fff2e2", "#f6a6b8", "#d95b78"]}
      />
    </main>
  );
}
