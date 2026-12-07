import { describe, expect, it } from 'vitest';
import { midiToFrequency, renderPluck, strumOffsets } from './guitarSynth';

/** Estimates the fundamental by autocorrelation over a window. */
function estimatePitch(data: Float32Array, sampleRate: number, from: number, to: number): number {
  const start = Math.round(0.1 * sampleRate);
  const size = 4096;
  let best = 0;
  let bestLag = 0;
  for (let lag = Math.floor(sampleRate / to); lag <= Math.ceil(sampleRate / from); lag++) {
    let sum = 0;
    for (let i = 0; i < size; i++) sum += data[start + i]! * data[start + i + lag]!;
    if (sum > best) {
      best = sum;
      bestLag = lag;
    }
  }
  return sampleRate / bestLag;
}

describe('guitarSynth', () => {
  it('converts MIDI to frequency', () => {
    expect(midiToFrequency(69)).toBeCloseTo(440);
    expect(midiToFrequency(40)).toBeCloseTo(82.41, 1);
  });

  it('renders a decaying string at the right pitch', () => {
    const sr = 44100;
    for (const midi of [40, 55, 64]) {
      const data = renderPluck(midi, sr);
      expect(data.length).toBe(Math.round(1.6 * sr));
      const f = midiToFrequency(midi);
      const est = estimatePitch(data, sr, f * 0.8, f * 1.25);
      // Within ~15 cents.
      expect(Math.abs(1200 * Math.log2(est / f))).toBeLessThan(15);
      const rms = (a: number, b: number) =>
        Math.sqrt(data.slice(a, b).reduce((s, x) => s + x * x, 0) / (b - a));
      expect(rms(0, sr / 10)).toBeGreaterThan(rms(sr, sr + sr / 10) * 2);
      expect(data.every((x) => Number.isFinite(x) && Math.abs(x) <= 1)).toBe(true);
    }
  });

  it('is deterministic', () => {
    expect(renderPluck(50, 8000, 0.2)).toEqual(renderPluck(50, 8000, 0.2));
  });

  it('strums 30 ms apart', () => {
    expect(strumOffsets(3)).toEqual([0, 0.03, 0.06]);
  });

  it('has a soft attack: starts at silence and rises over the first milliseconds', () => {
    const sr = 44100;
    const data = renderPluck(52, sr);
    expect(data[0]).toBe(0);
    const peakIn = (a: number, b: number) =>
      data.slice(a, b).reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    const ms = sr / 1000;
    expect(peakIn(0, 2 * ms)).toBeLessThan(peakIn(15 * ms, 40 * ms));
  });
});
