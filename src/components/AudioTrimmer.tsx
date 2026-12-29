"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const MIN_CROP_SEC = 30;
const MAX_CROP_SEC = 60;
const WAVEFORM_BARS = 88;

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, "0")}`;
}

function computePeaks(buffer: AudioBuffer, bars = WAVEFORM_BARS): number[] {
  const channels = buffer.numberOfChannels;
  const len = buffer.length;
  const step = Math.max(1, Math.floor(len / bars));
  const peaks: number[] = [];
  let maxPeak = 0.001;

  for (let b = 0; b < bars; b++) {
    const start = b * step;
    const end = Math.min(len, start + step);
    let peak = 0;
    const stride = Math.max(1, Math.floor((end - start) / 48));
    for (let c = 0; c < channels; c++) {
      const data = buffer.getChannelData(c);
      for (let i = start; i < end; i += stride) {
        const v = Math.abs(data[i]);
        if (v > peak) peak = v;
      }
    }
    if (peak > maxPeak) maxPeak = peak;
    peaks.push(peak);
  }

  return peaks.map((p) => Math.max(0.1, p / maxPeak));
}

function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  const channels = Array.from({ length: numChannels }, (_, c) => buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

async function renderCroppedAudioFile(
  buffer: AudioBuffer,
  originalName: string,
  startSec: number,
  endSec: number
): Promise<File> {
  const duration = Math.max(0.5, endSec - startSec);
  const channels = Math.min(2, Math.max(1, buffer.numberOfChannels));
  const targetRate = Math.min(buffer.sampleRate, 24000);
  const frameCount = Math.max(1, Math.round(duration * targetRate));
  const offline = new OfflineAudioContext(channels, frameCount, targetRate);

  const source = offline.createBufferSource();
  source.buffer = buffer;

  const gain = offline.createGain();
  const fadeIn = Math.min(0.18, duration * 0.1);
  const fadeOut = Math.min(0.3, duration * 0.15);
  gain.gain.setValueAtTime(0, 0);
  gain.gain.linearRampToValueAtTime(1, fadeIn);
  gain.gain.setValueAtTime(1, Math.max(fadeIn, duration - fadeOut));
  gain.gain.linearRampToValueAtTime(0, duration);

  source.connect(gain);
  gain.connect(offline.destination);
  source.start(0, startSec, duration);

  const rendered = await offline.startRendering();
  const wavBlob = audioBufferToWavBlob(rendered);
  const baseName = originalName.replace(/\.[^.]+$/, "").slice(0, 48) || "track";
  return new File([wavBlob], `${baseName}-${Math.round(duration)}s.wav`, {
    type: "audio/wav",
  });
}

type DragMode = "start" | "end" | "window";

export function AudioTrimmer({
  file,
  uploading,
  onConfirm,
  onUseOriginal,
  onCancel,
}: {
  file: File;
  uploading: boolean;
  onConfirm: (croppedFile: File) => Promise<void>;
  onUseOriginal: (originalFile: File) => Promise<void>;
  onCancel: () => void;
}) {
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const [cropping, setCropping] = useState(false);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(45);
  const [playing, setPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState<number | null>(null);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const dragRef = useRef<{
    mode: DragMode;
    pointerId: number;
    originX: number;
    originStart: number;
    originEnd: number;
  } | null>(null);

  const objectUrl = useMemo(() => URL.createObjectURL(file), [file]);

  useEffect(() => {
    return () => URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);

  useEffect(() => {
    let active = true;
    const decode = async () => {
      setDecodeError(null);
      setBuffer(null);
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const bytes = await file.arrayBuffer();
        const decoded = await ctx.decodeAudioData(bytes);
        void ctx.close();
        if (!active) return;
        setBuffer(decoded);
        const dur = decoded.duration;
        setStartSec(0);
        setEndSec(dur <= MIN_CROP_SEC ? dur : Math.min(45, dur, MAX_CROP_SEC));
      } catch {
        if (!active) return;
        setDecodeError("Could not decode this audio file for cropping.");
      }
    };
    void decode();
    return () => {
      active = false;
    };
  }, [file]);

  useEffect(() => {
    const audio = new Audio(objectUrl);
    audio.preload = "auto";
    audioRef.current = audio;
    return () => {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
    };
  }, [objectUrl]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !playing) return;
    let raf = 0;
    const tick = () => {
      if (audio.currentTime >= endSec || audio.ended) {
        audio.currentTime = startSec;
      }
      setPlayheadSec(audio.currentTime);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [endSec, playing, startSec]);

  const duration = buffer?.duration ?? 0;
  const minSpan = Math.min(MIN_CROP_SEC, duration);
  const maxSpan = Math.min(MAX_CROP_SEC, duration);
  const span = Math.max(0, endSec - startSec);
  const peaks = useMemo(() => (buffer ? computePeaks(buffer) : []), [buffer]);

  const togglePreview = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    audio.currentTime = startSec;
    setPlayheadSec(startSec);
    audio
      .play()
      .then(() => setPlaying(true))
      .catch(() => setPlaying(false));
  }, [playing, startSec]);

  const setSpanLength = (len: number) => {
    if (!duration) return;
    const targetSpan = Math.min(maxSpan, Math.max(minSpan, len));
    let nextStart = startSec;
    let nextEnd = nextStart + targetSpan;
    if (nextEnd > duration) {
      nextEnd = duration;
      nextStart = Math.max(0, duration - targetSpan);
    }
    setStartSec(nextStart);
    setEndSec(nextEnd);
  };

  const beginDrag = (mode: DragMode, e: React.PointerEvent<HTMLElement>) => {
    if (!duration || !trackRef.current) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      mode,
      pointerId: e.pointerId,
      originX: e.clientX,
      originStart: startSec,
      originEnd: endSec,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const d = dragRef.current;
    const track = trackRef.current;
    if (!d || d.pointerId !== e.pointerId || !track || !duration) return;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return;
    const deltaSec = ((e.clientX - d.originX) / rect.width) * duration;

    if (d.mode === "window") {
      const winLen = d.originEnd - d.originStart;
      const nextStart = Math.min(Math.max(0, d.originStart + deltaSec), duration - winLen);
      setStartSec(nextStart);
      setEndSec(nextStart + winLen);
      return;
    }

    if (d.mode === "start") {
      let nextStart = Math.max(0, Math.min(d.originStart + deltaSec, d.originEnd - minSpan));
      if (d.originEnd - nextStart > maxSpan) {
        nextStart = d.originEnd - maxSpan;
      }
      setStartSec(nextStart);
      return;
    }

    if (d.mode === "end") {
      let nextEnd = Math.min(duration, Math.max(d.originEnd + deltaSec, d.originStart + minSpan));
      if (nextEnd - d.originStart > maxSpan) {
        nextEnd = d.originStart + maxSpan;
      }
      setEndSec(nextEnd);
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const onTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!duration || !trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const clickSec = ((e.clientX - rect.left) / rect.width) * duration;
    const winLen = endSec - startSec;
    const nextStart = Math.min(Math.max(0, clickSec - winLen / 2), Math.max(0, duration - winLen));
    setStartSec(nextStart);
    setEndSec(nextStart + winLen);
  };

  const onHandleKeyDown = (mode: "start" | "end") => (e: React.KeyboardEvent<HTMLSpanElement>) => {
    if (!duration) return;
    const step = e.shiftKey ? 5 : 1;
    let delta = 0;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") delta = -step;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") delta = step;
    if (!delta) return;
    e.preventDefault();
    if (mode === "start") {
      let nextStart = Math.max(0, Math.min(startSec + delta, endSec - minSpan));
      if (endSec - nextStart > maxSpan) nextStart = endSec - maxSpan;
      setStartSec(nextStart);
    } else {
      let nextEnd = Math.min(duration, Math.max(endSec + delta, startSec + minSpan));
      if (nextEnd - startSec > maxSpan) nextEnd = startSec + maxSpan;
      setEndSec(nextEnd);
    }
  };

  const handleConfirm = async () => {
    if (!buffer) return;
    if (audioRef.current && playing) {
      audioRef.current.pause();
      setPlaying(false);
    }
    setCropping(true);
    try {
      const cropped = await renderCroppedAudioFile(buffer, file.name, startSec, endSec);
      await onConfirm(cropped);
    } finally {
      setCropping(false);
    }
  };

  const busy = cropping || uploading;
  const startPct = duration > 0 ? (startSec / duration) * 100 : 0;
  const widthPct = duration > 0 ? (span / duration) * 100 : 100;
  const playheadPct =
    playheadSec !== null && duration > 0 ? Math.min(100, Math.max(0, (playheadSec / duration) * 100)) : null;

  return (
    <div className="audio-trimmer">
      <div className="trimmer-head">
        <div>
          <strong className="trimmer-filename">{file.name}</strong>
          <small className="trimmer-meta">
            {buffer
              ? duration < MIN_CROP_SEC
                ? `Clip is ${Math.round(duration)}s (shorter than 30s — will use full clip)`
                : `${formatTime(startSec)} → ${formatTime(endSec)} · ${Math.round(span)}s selected (min 30s, max 60s)`
              : decodeError
                ? decodeError
                : "Reading waveform…"}
          </small>
        </div>
        <button type="button" className="btn btn-ghost btn-small" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>

      {buffer ? (
        <>
          <div
            ref={trackRef}
            className="trimmer-wave"
            onPointerDown={onTrackPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <div className="trimmer-bars" aria-hidden="true">
              {peaks.map((pk, idx) => {
                const barPct = ((idx + 0.5) / peaks.length) * 100;
                const active = barPct >= startPct && barPct <= startPct + widthPct;
                return (
                  <span
                    key={idx}
                    className={`trimmer-bar ${active ? "is-selected" : ""}`}
                    style={{ height: `${Math.round(pk * 100)}%` }}
                  />
                );
              })}
            </div>

            <div
              className="trimmer-selection"
              style={{ left: `${startPct}%`, width: `${widthPct}%` }}
              onPointerDown={(e) => beginDrag("window", e)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              title="Drag to shift the selected window"
            >
              {duration > MIN_CROP_SEC ? (
                <>
                  <span
                    className="trimmer-handle trimmer-handle-start"
                    onPointerDown={(e) => beginDrag("start", e)}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerUp}
                    onKeyDown={onHandleKeyDown("start")}
                    role="slider"
                    aria-label="Crop start time"
                    aria-valuemin={0}
                    aria-valuemax={Math.round(Math.max(0, endSec - minSpan))}
                    aria-valuenow={Math.round(startSec)}
                    tabIndex={0}
                  />
                  <span
                    className="trimmer-handle trimmer-handle-end"
                    onPointerDown={(e) => beginDrag("end", e)}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerUp}
                    onKeyDown={onHandleKeyDown("end")}
                    role="slider"
                    aria-label="Crop end time"
                    aria-valuemin={Math.round(startSec + minSpan)}
                    aria-valuemax={Math.round(duration)}
                    aria-valuenow={Math.round(endSec)}
                    tabIndex={0}
                  />
                </>
              ) : null}
            </div>

            {playheadPct !== null ? (
              <span className="trimmer-playhead" style={{ left: `${playheadPct}%` }} aria-hidden="true" />
            ) : null}
          </div>

          <div className="trimmer-controls">
            <div className="trimmer-presets">
              <button type="button" className="btn btn-ghost btn-small" onClick={togglePreview}>
                {playing ? "❚❚ Pause clip" : "▶ Preview clip"}
              </button>
              {duration >= MIN_CROP_SEC ? (
                <>
                  {[30, 45, 60]
                    .filter((s) => s <= Math.ceil(duration))
                    .map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        className={`trimmer-pill ${Math.round(span) === sec ? "is-active" : ""}`}
                        onClick={() => setSpanLength(sec)}
                      >
                        {sec}s
                      </button>
                    ))}
                </>
              ) : null}
            </div>

            <button
              type="button"
              className="btn btn-primary btn-small"
              disabled={busy}
              onClick={() => void handleConfirm()}
            >
              {cropping
                ? "Cropping…"
                : uploading
                  ? "Uploading…"
                  : `Crop & upload (${Math.round(span)}s)`}
            </button>
          </div>
        </>
      ) : decodeError ? (
        <div className="trimmer-controls">
          <span className="trimmer-meta">You can still upload the original audio file as-is.</span>
          <button
            type="button"
            className="btn btn-primary btn-small"
            disabled={busy}
            onClick={() => void onUseOriginal(file)}
          >
            {uploading ? "Uploading…" : "Upload original"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
