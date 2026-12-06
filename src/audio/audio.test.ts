import { describe, expect, it } from 'vitest';
import { BeatScheduler } from './beatScheduler';
import { renderClick } from './clickSound';
import { TapTempo } from './tapTempo';

/** Runs the scheduler like the 25 ms ticker would, on a fake clock. */
function simulate(s: BeatScheduler, from: number, to: number, step = 0.025, lookahead = 0.1) {
  const beats = [];
  for (let now = from; now <= to; now += step) beats.push(...s.due(now, lookahead));
  return beats;
}

describe('BeatScheduler', () => {
  it('schedules beats exactly 60/bpm apart', () => {
    const s = new BeatScheduler(1, 120, 4);
    const beats = simulate(s, 1, 11);
    expect(beats.length).toBeGreaterThanOrEqual(20);
    beats.forEach((b, i) => {
      expect(b.time).toBeCloseTo(1 + i * 0.5, 9);
      expect(b.beatIndex).toBe(i);
    });
  });

  it('never schedules a beat twice and never early', () => {
    const s = new BeatScheduler(0, 200, 4);
    const beats = simulate(s, 0, 30, 0.013);
    const idx = beats.map((b) => b.beatIndex);
    expect(new Set(idx).size).toBe(idx.length);
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
  });

  it('only scheduled beats within the lookahead', () => {
    const s = new BeatScheduler(0, 60, 4);
    expect(s.due(0, 0.1).map((b) => b.time)).toEqual([0]);
    expect(s.due(0.5, 0.1)).toEqual([]);
    expect(s.due(0.95, 0.1).map((b) => b.time)).toEqual([1]);
  });

  it('applies tempo changes only to future beats', () => {
    const s = new BeatScheduler(0, 60, 4);
    const before = simulate(s, 0, 2.05);
    expect(before.map((b) => b.time)).toEqual([0, 1, 2]);
    s.setBpm(120);
    const after = simulate(s, 2.1, 4);
    expect(after[0]!.time).toBeCloseTo(3, 9); // already-planned next beat keeps old spacing
    expect(after[1]!.time - after[0]!.time).toBeCloseTo(0.5, 9);
  });

  it('marks bars and accents', () => {
    const s = new BeatScheduler(0, 60, 3);
    const beats = simulate(s, 0, 6);
    expect(beats.slice(0, 7).map((b) => [b.barIndex, b.beatInBar, b.accent])).toEqual([
      [0, 0, true],
      [0, 1, false],
      [0, 2, false],
      [1, 0, true],
      [1, 1, false],
      [1, 2, false],
      [2, 0, true],
    ]);
    const noAccent = new BeatScheduler(0, 60, 4, false);
    expect(noAccent.due(0, 0.1)[0]!.accent).toBe(false);
    noAccent.setBeatsPerBar(2, true);
    expect(simulate(noAccent, 0.5, 2.5).map((b) => b.beatInBar)).toEqual([1, 0]);
  });

  it('skips ahead after a long stall instead of scheduling in the past', () => {
    const s = new BeatScheduler(0, 60, 4);
    s.due(0, 0.1);
    const late = s.due(10, 0.1);
    expect(late.every((b) => b.time >= 10 - 0.25)).toBe(true);
    expect(s.nextBeatTime).toBeGreaterThan(10);
    expect(s.secondsPerBeat).toBe(1);
  });
});

describe('renderClick', () => {
  it.each(['click', 'wood', 'beep'] as const)(
    '%s is short, bounded and louder when accented',
    (sound) => {
      const normal = renderClick(sound, false, 48000);
      const accent = renderClick(sound, true, 48000);
      expect(normal.length).toBeGreaterThan(1000);
      expect(normal.length).toBeLessThan(48000 * 0.05);
      const peak = (a: Float32Array) => Math.max(...Array.from(a, Math.abs));
      expect(peak(accent)).toBeLessThanOrEqual(1.5);
      expect(peak(accent)).toBeGreaterThan(peak(normal));
    },
  );
});

describe('TapTempo', () => {
  it('averages the last 4 intervals', () => {
    const t = new TapTempo();
    expect(t.tap(0)).toBeNull();
    expect(t.tap(500)).toBe(120);
    t.tap(1000);
    t.tap(1500);
    t.tap(2000);
    expect(t.tap(2600)).toBe(Math.round(60000 / ((500 + 500 + 500 + 600) / 4)));
  });

  it('resets after a 2 s pause', () => {
    const t = new TapTempo();
    t.tap(0);
    t.tap(1000);
    expect(t.tap(3500)).toBeNull();
    expect(t.tap(4250)).toBe(80);
    t.reset();
    expect(t.tap(5000)).toBeNull();
  });
});
