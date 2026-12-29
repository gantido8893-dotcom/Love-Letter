"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { FLOWERS, getMusicSrc, type CardConfig } from "@/lib/card";
import { readCardFromLocation } from "@/lib/card-url";
import { Envelope } from "./Envelope";
import { AsciiBouquet } from "./AsciiBouquet";
import { Letter } from "./Letter";
import { MusicToggle, useMusicPlayer } from "./MusicPlayer";

type Phase = "sealed" | "opening" | "open";

const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function RecipientScene({ initialCard }: { initialCard: CardConfig }) {
  const [card, setCard] = useState<CardConfig>(initialCard);
  const [phase, setPhase] = useState<Phase>("sealed");
  const [scrollProgress, setScrollProgress] = useState(0);
  const musicSrc = getMusicSrc(card.music);
  const { play, toggle, muted } = useMusicPlayer(musicSrc);
  const theme = FLOWERS[card.flower];
  const accent = card.flower === "lilies" ? "#d8c79a" : theme.swatch;

  useEffect(() => {
    queueMicrotask(() => setCard(readCardFromLocation()));
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setCard(readCardFromLocation());
      setPhase("sealed");
      setScrollProgress(0);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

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

  const handleOpen = useCallback(() => {
    if (phase !== "sealed") return;
    setPhase("opening");
    // Must be called synchronously in the click handler for autoplay policies.
    play();
    window.setTimeout(() => setPhase("open"), 1080);
  }, [phase, play]);

  const handleReset = useCallback(() => {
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
          <Envelope
            stamp={card.stamp}
            accent={accent}
            opening={phase === "opening"}
            onOpen={handleOpen}
          />
        </div>
      ) : (
        <>
          <section className="scene-stage" aria-label={`${theme.label} bouquet`}>
            <AsciiBouquet flower={card.flower} blooming />
            <p className="scroll-cue" aria-hidden="true">
              Scroll for the letter
              <span>↓</span>
            </p>
          </section>
          <section className="scene-letter-slot" aria-label="Letter">
            <Letter letter={card.letter} accent={accent} />
          </section>
          {musicSrc ? (
            <MusicToggle muted={muted} onToggle={toggle} accent={theme.accent} />
          ) : null}
          <button type="button" onClick={handleReset} className="scene-replay">
            ↺ Seal again
          </button>
        </>
      )}
    </main>
  );
}
