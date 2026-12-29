/**
 * Generates three short, gentle, royalty-free ambient WAV loops.
 * Run: node scripts/generate-audio.mjs
 */
import fs from "node:fs";
import path from "node:path";

const RATE = 22050;
const DURATION = 12; // seconds

function wav(samples) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write("WAVE", 8);
  buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(RATE, 24);
  buf.writeUInt32LE(RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    buf.writeInt16LE(Math.round(s * 32767), 44 + i * 2);
  }
  return buf;
}

const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);
const clamp = (v) => Math.max(-1, Math.min(1, v));

function addPluck(out, start, freq, amp, decay, harmonics) {
  const startIdx = Math.floor(start * RATE);
  const len = Math.floor(decay * RATE);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx >= out.length) break;
    const t = i / RATE;
    const env = (1 - Math.exp(-t * 90)) * Math.exp(-t * (4.6 / decay));
    let v = 0;
    for (const [mult, weight] of harmonics) {
      v += Math.sin(2 * Math.PI * freq * mult * t) * weight;
    }
    out[idx] += v * amp * env;
  }
}

function addPad(out, start, freq, amp, length, detune = 0.002) {
  const startIdx = Math.floor(start * RATE);
  const len = Math.floor(length * RATE);
  for (let i = 0; i < len; i++) {
    const idx = startIdx + i;
    if (idx >= out.length) break;
    const t = i / RATE;
    const attack = Math.min(1, t / 0.9);
    const release = Math.min(1, (length - t) / 1.1);
    const env = Math.sin((Math.PI / 2) * attack) * Math.sin((Math.PI / 2) * release);
    const vib = 1 + 0.0015 * Math.sin(2 * Math.PI * 4.2 * t);
    const v =
      Math.sin(2 * Math.PI * freq * vib * t) * 0.6 +
      Math.sin(2 * Math.PI * freq * (1 + detune) * t) * 0.25 +
      Math.sin(2 * Math.PI * freq * 2 * t) * 0.12;
    out[idx] += v * amp * env;
  }
}

function finish(out) {
  // Soft echo for space, plus fade in/out at loop boundaries.
  const delayed = new Float32Array(out.length);
  const delay = Math.floor(0.32 * RATE);
  for (let i = delay; i < out.length; i++) {
    delayed[i] = out[i - delay] * 0.22 + out[i];
  }
  const fade = Math.floor(0.35 * RATE);
  for (let i = 0; i < out.length; i++) {
    const f = Math.min(1, i / fade, (out.length - 1 - i) / fade);
    delayed[i] = clamp(delayed[i] * Math.sin((Math.PI / 2) * f) * 0.8);
  }
  return delayed;
}

const chords = [
  [48, 55, 60, 64, 67], // Cmaj7
  [45, 52, 57, 60, 64], // Am7
  [41, 48, 53, 57, 60], // Fmaj7
  [43, 50, 55, 59, 62], // G
];

function moonlitPiano() {
  const out = new Float32Array(RATE * DURATION);
  for (let bar = 0; bar < 4; bar++) {
    const base = bar * 3;
    const chord = chords[bar];
    addPluck(out, base, hz(chord[0]), 0.16, 2.8, [[1, 0.7], [2, 0.2], [3, 0.08]]);
    const arp = [chord[2], chord[3], chord[4], chord[3], chord[2], chord[4]];
    arp.forEach((note, i) => {
      addPluck(out, base + i * 0.48 + 0.12, hz(note + 12), 0.11, 1.5, [
        [1, 0.78],
        [2, 0.16],
        [3, 0.05],
      ]);
    });
  }
  return finish(out);
}

function warmStrings() {
  const out = new Float32Array(RATE * DURATION);
  for (let bar = 0; bar < 4; bar++) {
    const chord = chords[bar];
    for (const note of [chord[0], chord[2], chord[3], chord[4]]) {
      addPad(out, bar * 3, hz(note), 0.075, 3.2, 0.0018 + note * 0.00002);
    }
  }
  return finish(out);
}

function musicBox() {
  const out = new Float32Array(RATE * DURATION);
  const melody = [
    [0.0, 76], [0.5, 79], [1.0, 84], [1.75, 81], [2.25, 79],
    [3.0, 72], [3.5, 76], [4.0, 81], [4.75, 79], [5.25, 76],
    [6.0, 77], [6.5, 81], [7.0, 84], [7.75, 83], [8.25, 79],
    [9.0, 74], [9.5, 79], [10.0, 83], [10.75, 79], [11.25, 76],
  ];
  for (const [t, note] of melody) {
    addPluck(out, t, hz(note), 0.13, 1.7, [
      [1, 0.65],
      [2, 0.22],
      [4, 0.1],
      [6, 0.04],
    ]);
  }
  for (let bar = 0; bar < 4; bar++) {
    addPluck(out, bar * 3, hz(chords[bar][0] + 12), 0.07, 2.6, [[1, 0.8], [2, 0.15]]);
  }
  return finish(out);
}

const targetDir = path.resolve("public/audio");
fs.mkdirSync(targetDir, { recursive: true });
for (const [name, fn] of [
  ["moonlit-piano", moonlitPiano],
  ["warm-strings", warmStrings],
  ["music-box", musicBox],
]) {
  const file = path.join(targetDir, `${name}.wav`);
  fs.writeFileSync(file, wav(fn()));
  console.log(`Wrote ${file} (${(fs.statSync(file).size / 1024).toFixed(0)} KB)`);
}
