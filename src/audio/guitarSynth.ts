import type { Voicing } from '@/model/types';
import { soundingMidiNotes } from '@/theory/voicing';
import { resumeAudio } from './audioContext';

export const PLUCK_SECONDS = 1.6;
const STRUM_GAP = 0.025;

export function midiToFrequency(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

/**
 * Karplus-Strong plucked string as raw samples: a noise burst in a delay line whose length is one
 * period, fed back through a two-point average (low-pass) so high partials die first.
 * Deterministic noise, so renders are identical (and testable).
 */
export function renderPluck(
  midi: number,
  sampleRate: number,
  seconds = PLUCK_SECONDS,
): Float32Array {
  const n = Math.round(seconds * sampleRate);
  const out = new Float32Array(n);
  const period = sampleRate / midiToFrequency(midi);
  const len = Math.max(2, Math.floor(period));
  const frac = period - len; // fractional delay via a one-pole allpass keeps the pitch in tune
  const allpass = (1 - frac) / (1 + frac);
  const line = new Float32Array(len);
  let seed = 0x1234 + midi * 7919;
  for (let i = 0; i < len; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    line[i] = (seed / 0x7fffffff) * 2 - 1;
  }
  // Soften the attack a little (pick position) by smoothing the initial noise once.
  for (let i = 1; i < len; i++) line[i] = 0.5 * (line[i]! + line[i - 1]!);
  // Lower strings ring longer; keep decay in a natural range.
  const decay = midi < 52 ? 0.998 : midi < 64 ? 0.996 : 0.994;
  let idx = 0;
  let prevIn = 0;
  let prevOut = 0;
  for (let i = 0; i < n; i++) {
    const cur = line[idx]!;
    const next = line[(idx + 1) % len]!;
    const lowpassed = decay * 0.5 * (cur + next);
    const ap = allpass * lowpassed + prevIn - allpass * prevOut;
    prevIn = lowpassed;
    prevOut = ap;
    line[idx] = ap;
    out[i] = cur;
    idx = (idx + 1) % len;
  }
  // Short fade-out to avoid a click at the end.
  const fade = Math.min(n, Math.round(0.05 * sampleRate));
  for (let i = 0; i < fade; i++) out[n - 1 - i]! *= i / fade;
  return out;
}

/** Start offsets (s) for a low → high strum over the sounding strings. */
export function strumOffsets(count: number, gap = STRUM_GAP): number[] {
  return Array.from({ length: count }, (_, i) => i * gap);
}

const cache = new Map<string, AudioBuffer>();

function bufferFor(ctx: AudioContext, midi: number): AudioBuffer {
  const key = `${ctx.sampleRate}:${midi}`;
  let buf = cache.get(key);
  if (!buf) {
    const data = renderPluck(midi, ctx.sampleRate);
    buf = ctx.createBuffer(1, data.length, ctx.sampleRate);
    buf.copyToChannel(data as Float32Array<ArrayBuffer>, 0);
    cache.set(key, buf);
  }
  return buf;
}

function play(ctx: AudioContext, midi: number, when: number, gain: number) {
  const src = ctx.createBufferSource();
  src.buffer = bufferFor(ctx, midi);
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g).connect(ctx.destination);
  src.start(when);
}

/** Strums a voicing low → high (FR-DIA-08, FR-ED-11). Muted strings are skipped. */
export async function playChord(voicing: Voicing, tuning: readonly number[], capo = 0) {
  const ctx = await resumeAudio();
  const notes = soundingMidiNotes(voicing, tuning, capo);
  const offsets = strumOffsets(notes.length);
  const t0 = ctx.currentTime + 0.02;
  const gain = 0.5 / Math.max(1, Math.sqrt(notes.length));
  notes.forEach((midi, i) => play(ctx, midi, t0 + offsets[i]!, gain));
}

/** Plays one note, e.g. a reference tone for tuning (FR-TUN-02). */
export async function playNote(midi: number) {
  const ctx = await resumeAudio();
  play(ctx, midi, ctx.currentTime + 0.02, 0.6);
}
