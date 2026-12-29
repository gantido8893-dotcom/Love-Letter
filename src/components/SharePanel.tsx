"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { buildShareUrl } from "@/lib/card-url";
import type { CardConfig } from "@/lib/card";

export function SharePanel({ card }: { card: CardConfig }) {
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => ""
  );
  const [copied, setCopied] = useState(false);
  const qrRef = useRef<SVGSVGElement | null>(null);

  const url = buildShareUrl(card, origin);
  const dense = url.length > 1400;
  const qrTooLong = url.length > 2900;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback for insecure contexts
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
    link.download = "heart-envelope-qr.svg";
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
            {qrTooLong ? "Link too long for QR — use Copy link" : ""}
          </div>
        )}
      </div>
      <div className="share-actions">
        <button type="button" className="btn btn-primary" onClick={copy}>
          {copied ? "Link copied ✓" : "Copy share link"}
        </button>
        {!qrTooLong ? (
          <button type="button" className="btn btn-ghost" onClick={downloadQr}>
            Download QR code
          </button>
        ) : null}
        <Link href={url} target="_blank" rel="noreferrer" className="btn btn-ghost">
          Open recipient view ↗
        </Link>
        <label className="share-url-label" htmlFor="share-url">
          Share link
        </label>
        <textarea
          id="share-url"
          className="share-url"
          readOnly
          value={url}
          rows={3}
          onFocus={(e) => e.currentTarget.select()}
        />
        {dense ? (
          <p className="share-note">
            This link is long ({url.length} characters). Shorter messages make
            QR codes easier to scan on older phones.
          </p>
        ) : (
          <p className="share-note">
            Your letter, flower, stamp and music are stored inside this link — no
            account or database needed.
          </p>
        )}
      </div>
    </div>
  );
}
