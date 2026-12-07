import { describe, expect, it } from 'vitest';
import { midiToFrequency, renderPluck } from './guitarSynth';
import { detectPitch, nearestString, PitchSmoother, readNote, tunerTarget } from './pitch';
import { STANDARD_TUNING } from '@/theory/tuning';

const SR = 48000;
const SIZE = 4096;

function sine(freq: number, amp = 0.5, size = SIZE) {
  return Float32Array.from(
    { length: size },
    (_, i) => amp * Math.sin((2 * Math.PI * freq * i) / SR),
  );
}

const cents = (a: number, b: number) => 1200 * Math.log2(a / b);

describe('detectPitch', () => {
  it('finds sine frequencies within 2 cents', () => {
    for (const f of [82.41, 110, 196, 329.63, 440, 880]) {
      const est = detectPitch(sine(f), { sampleRate: SR });
      expect(est).not.toBeNull();
      expect(Math.abs(cents(est!.frequency, f))).toBeLessThan(2);
      expect(est!.clarity).toBeGreaterThan(0.9);
    }
  });

  it('finds the fundamental of plucked strings (no octave errors)', () => {
    for (const midi of [...STANDARD_TUNING, 48, 57, 69]) {
      const data = renderPluck(midi, SR);
      const frame = data.slice(Math.round(0.15 * SR), Math.round(0.15 * SR) + SIZE);
      const est = detectPitch(frame, { sampleRate: SR });
      expect(est, `midi ${midi}`).not.toBeNull();
      expect(Math.abs(cents(est!.frequency, midiToFrequency(midi))), `midi ${midi}`).toBeLessThan(
        10,
      );
    }
  });

  it('ignores silence and noise', () => {
    expect(detectPitch(new Float32Array(SIZE), { sampleRate: SR })).toBeNull();
    expect(detectPitch(sine(440, 0.001), { sampleRate: SR })).toBeNull();
    let seed = 1;
    const noise = Float32Array.from({ length: SIZE }, () => {
      seed = (seed * 16807) % 2147483647;
      return (seed / 2147483647) * 2 - 1;
    });
    expect(detectPitch(noise, { sampleRate: SR })).toBeNull();
  });
});

describe('note helpers', () => {
  it('reads note and cents', () => {
    expect(readNote(440)).toEqual({ frequency: 440, midi: 69, cents: 0 });
    expect(readNote(midiToFrequency(40.2)).cents).toBe(20);
    expect(readNote(midiToFrequency(44.7))).toMatchObject({ midi: 45, cents: -30 });
  });

  it('compares with the closest open string', () => {
    expect(tunerTarget(midiToFrequency(45.03), STANDARD_TUNING)).toEqual({
      stringIndex: 1,
      targetMidi: 45,
      cents: 3,
      inTune: true,
    });
    expect(tunerTarget(midiToFrequency(39.2), STANDARD_TUNING)).toMatchObject({
      stringIndex: 0,
      cents: -80,
      inTune: false,
    });
  });

  it('picks the nearest open string', () => {
    expect(nearestString(41, STANDARD_TUNING)).toBe(0);
    expect(nearestString(44, STANDARD_TUNING)).toBe(1);
    expect(nearestString(63, STANDARD_TUNING)).toBe(5);
  });
});

describe('PitchSmoother', () => {
  it('needs two frames, uses the median and resets on a new note or silence', () => {
    const s = new PitchSmoother(5, 2);
    expect(s.push({ frequency: 110, clarity: 1 })).toBeNull();
    expect(s.push({ frequency: 111, clarity: 1 })?.midi).toBe(45);
    s.push({ frequency: 300, clarity: 1 }); // outlier → new note, needs confirming
    expect(s.current()).toBeNull();
    s.push({ frequency: 301, clarity: 1 });
    expect(s.current()?.midi).toBe(62);
    s.push(null);
    expect(s.current()?.midi).toBe(62);
    s.push(null);
    expect(s.current()).toBeNull();
  });
});
