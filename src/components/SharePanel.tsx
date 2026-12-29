"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { buildShareUrl, buildShortShareUrl } from "@/lib/card-url";
import { isSupabaseConfigured, saveShortCard } from "@/lib/supabase";
import type { CardConfig } from "@/lib/card";

const QR_MAX_LEN = 2900;
const AUTO_SHORTEN_LEN = 1200;

export function SharePanel({ card }: { card: CardConfig }) {
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ""
  );
  const [copied, setCopied] = useState(false);
  const [shortRecord, setShortRecord] = useState<{ key: string; id: string } | null>(null);
  const [shortening, setShortening] = useState(false);
  const [shortError, setShortError] = useState<string | null>(null);
  const [autoDisabled, setAutoDisabled] = useState(false);
  const qrRef = useRef<SVGSVGElement | null>(null);

  const inlineUrl = buildShareUrl(card, origin);
  const hasShortLink = shortRecord?.key === inlineUrl;
  const url = hasShortLink ? buildShortShareUrl(shortRecord.id, origin) : inlineUrl;
  const supabaseReady = isSupabaseConfigured();
  const qrTooLong = url.length > QR_MAX_LEN;
  const dense = !hasShortLink && url.length > AUTO_SHORTEN_LEN;

  const generateShortLink = useCallback(
    async (isAuto = false) => {
      if (!supabaseReady) return;
      setShortening(true);
      setShortError(null);
      try {
        const id = await saveShortCard(card);
        setShortRecord({ key: inlineUrl, id });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Could not shorten link.";
        setShortError(message);
        if (isAuto) setAutoDisabled(true);
      } finally {
        setShortening(false);
      }
    },
    [card, inlineUrl, supabaseReady]
  );

  // Automatically create a short Supabase link when the card gets too long for a crisp QR code.
  useEffect(() => {
    if (!origin || !supabaseReady || hasShortLink || autoDisabled) return;
    if (inlineUrl.length <= AUTO_SHORTEN_LEN) return;
    const timer = window.setTimeout(() => {
      void generateShortLink(true);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [autoDisabled, generateShortLink, hasShortLink, inlineUrl.length, origin, supabaseReady]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const input = document.createElement("input");
      input.value = url;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const downloadQr = () => {
    const svg = qrRef.current;
    if (!svg) return;
    const xml = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "keepsake-qr.svg";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };

  return (
    <div className="share-panel">
      <div className="share-qr-frame">
        {origin && !qrTooLong ? (
          <QRCodeSVG
            ref={qrRef}
            value={url}
            size={184}
            level="L"
            marginSize={2}
            bgColor="#f6ebd3"
            fgColor="#2d1a13"
          />
        ) : (
          <div className="share-qr-placeholder share-qr-unavailable">
            {shortening
              ? "Creating short QR link…"
              : qrTooLong
                ? "Link too long for QR — shorten link or use Copy link"
                : ""}
          </div>
        )}
      </div>
      <div className="share-actions">
        <div className="share-btn-row">
          <button type="button" className="btn btn-primary" onClick={copy}>
            {copied ? "Link copied ✓" : "Copy share link"}
          </button>
          {!qrTooLong ? (
            <button type="button" className="btn btn-ghost" onClick={downloadQr}>
              Download QR code
            </button>
          ) : null}
          {supabaseReady && !hasShortLink ? (
            <button
              type="button"
              className="btn btn-ghost"
              disabled={shortening}
              onClick={() => void generateShortLink(false)}
            >
              {shortening ? "Shortening…" : "Shorten link for QR"}
            </button>
          ) : null}
          <Link href={url} target="_blank" rel="noreferrer" className="btn btn-ghost">
            Open recipient view ↗
          </Link>
        </div>
        <label className="share-url-label" htmlFor="share-url">
          {hasShortLink ? "Short share link" : "Share link"}
        </label>
        <textarea
          id="share-url"
          className="share-url"
          readOnly
          value={url}
          rows={hasShortLink ? 2 : 3}
          onFocus={(e) => e.currentTarget.select()}
        />
        {shortError ? <p className="field-error">{shortError}</p> : null}
        {hasShortLink ? (
          <p className="share-note">
            Saved as a short link ({url.length} characters) so the QR code stays crisp and easy to scan.
          </p>
        ) : dense ? (
          <p className="share-note">
            This link is {url.length} characters.{" "}
            {supabaseReady
              ? "Click “Shorten link for QR” to generate a compact QR code."
              : "Configure Supabase (see README) to enable short links for long letters and photos."}
          </p>
        ) : (
          <p className="share-note">
            Your letter, flower, stamp, photos and music are stored inside this link.
          </p>
        )}
      </div>
    </div>
  );
}
