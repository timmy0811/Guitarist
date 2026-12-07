import { describe, expect, it } from 'vitest';
import { defaultPracticeSettings } from '@/model/defaults';
import type { PracticeSettings } from '@/model/types';
import {
  beatsPerBar,
  configFromSettings,
  createSession,
  currentIndex,
  nextIndex,
  onLastBeat,
  requiredBeats,
  roundNumber,
  sessionReducer,
  type SessionEvent,
  type SessionState,
  upcomingBeatIsLast,
} from './session';

const settings = (p: Partial<PracticeSettings> = {}) => ({ ...defaultPracticeSettings(), ...p });
const run = (s: SessionState, ...events: SessionEvent[]) => events.reduce(sessionReducer, s);
const beats = (n: number, bpb = 4, offset = 0): SessionEvent[] =>
  Array.from({ length: n }, (_, i) => ({ type: 'BEAT', beatInBar: (i + offset) % bpb }));

function start(
  p: Partial<PracticeSettings> = {},
  items = 3,
  durations: Array<number | undefined> = [],
) {
  const s = createSession(items, 'inOrder', configFromSettings(settings(p), durations), 60, 1);
  return run(s, { type: 'START', now: 0 });
}

describe('session', () => {
  it('maps time signatures', () => {
    expect(['2/4', '3/4', '4/4', '6/8'].map((t) => beatsPerBar(t as '4/4'))).toEqual([2, 3, 4, 6]);
  });

  it('auto-advances every bar (4 beats at 4/4, change every 1 bar)', () => {
    let s = start();
    expect(s.status).toBe('running');
    expect(currentIndex(s)).toBe(0);
    s = run(s, ...beats(4));
    expect(currentIndex(s)).toBe(0);
    s = run(s, ...beats(1, 4, 4)); // downbeat of bar 2
    expect(currentIndex(s)).toBe(1);
    expect(s.beatsOnItem).toBe(1);
    s = run(s, ...beats(8, 4, 1));
    expect(currentIndex(s)).toBe(0); // looped: 0,1,2,0
    expect(s.changes).toBe(3);
    expect(roundNumber(s)).toBe(2);
  });

  it('supports change every N beats', () => {
    let s = start({ changeEvery: { amount: 2, unit: 'beats' } });
    expect(requiredBeats(s)).toBe(2);
    s = run(s, ...beats(3));
    expect(currentIndex(s)).toBe(1);
  });

  it('uses per-item durations in bars', () => {
    let s = start({}, 2, [2, undefined]);
    expect(requiredBeats(s)).toBe(8);
    s = run(s, ...beats(8));
    expect(currentIndex(s)).toBe(0);
    s = run(s, ...beats(1));
    expect(currentIndex(s)).toBe(1);
    expect(requiredBeats(s)).toBe(4);
  });

  it('manual mode ignores beats for advancing', () => {
    let s = start({ advance: 'manual' });
    s = run(s, ...beats(20));
    expect(currentIndex(s)).toBe(0);
    expect(s.beatInBar).toBe(3);
    s = run(s, { type: 'NEXT' });
    expect(currentIndex(s)).toBe(1);
    s = run(s, { type: 'PREV' });
    expect(currentIndex(s)).toBe(0);
    expect(s.changes).toBe(1);
    expect(nextIndex(s)).toBe(1);
  });

  it('keeps position over pause/resume and ignores beats while paused', () => {
    let s = run(start(), ...beats(5), { type: 'PAUSE', now: 5000 });
    expect(s.status).toBe('paused');
    expect(s.elapsedMs).toBe(5000);
    s = run(s, ...beats(10));
    expect(currentIndex(s)).toBe(1);
    s = run(
      s,
      { type: 'TICK_TIME', now: 9000 },
      { type: 'RESUME', now: 10_000 },
      { type: 'TICK_TIME', now: 11_000 },
    );
    expect(s.status).toBe('running');
    expect(s.elapsedMs).toBe(6000);
    expect(currentIndex(s)).toBe(1);
    expect(run(s, { type: 'RESUME', now: 1 })).toBe(s);
  });

  it('finishes after N items', () => {
    let s = start({ sessionLength: { kind: 'items', value: 2 } });
    s = run(s, ...beats(8));
    expect(s.status).toBe('running');
    s = run(s, ...beats(1));
    expect(s.status).toBe('finished');
    expect(s.itemsShown).toBe(2);
    expect(run(s, { type: 'NEXT' })).toBe(s);
  });

  it('finishes after N minutes', () => {
    let s = start({ sessionLength: { kind: 'minutes', value: 1 } });
    s = run(s, { type: 'TICK_TIME', now: 59_000 });
    expect(s.status).toBe('running');
    s = run(s, { type: 'TICK_TIME', now: 60_000 });
    expect(s.status).toBe('finished');
  });

  it('counts changes and stops', () => {
    const s = run(
      start({ advance: 'manual' }),
      { type: 'NEXT' },
      { type: 'NEXT' },
      { type: 'STOP', now: 3000 },
    );
    expect(s.changes).toBe(2);
    expect(s.status).toBe('finished');
    expect(s.elapsedMs).toBe(3000);
  });

  it('handles count-in', () => {
    const cfg = configFromSettings(settings(), [], true);
    let s = run(createSession(2, 'inOrder', cfg, 60, 1), { type: 'START', now: 0 });
    expect(s.status).toBe('countIn');
    s = run(s, ...beats(3), { type: 'NEXT' });
    expect(s.status).toBe('countIn');
    expect(currentIndex(s)).toBe(0);
    // The 4th count-in beat still belongs to the count-in.
    s = run(s, ...beats(1, 4, 3));
    expect(s.status).toBe('countIn');
    expect(s.countInLeft).toBe(0);
    // Downbeat of the next bar = beat 1 of the first chord.
    s = run(s, ...beats(1));
    expect(s.status).toBe('running');
    expect(s.beatsOnItem).toBe(1);
    s = run(s, ...beats(3, 4, 1));
    expect(currentIndex(s)).toBe(0);
    s = run(s, ...beats(1));
    expect(currentIndex(s)).toBe(1);
  });

  it('clamps BPM, reveals and resets reveal on change', () => {
    let s = run(start(), { type: 'SET_BPM', bpm: 999 });
    expect(s.bpm).toBe(240);
    s = run(s, { type: 'REVEAL' });
    expect(s.revealed).toBe(true);
    s = run(s, { type: 'NEXT' });
    expect(s.revealed).toBe(false);
  });

  it('does not start without items and ignores events before start', () => {
    const empty = createSession(0, 'random', configFromSettings(settings()), 60, 1);
    expect(run(empty, { type: 'START', now: 0 }).status).toBe('idle');
    const idle = createSession(2, 'inOrder', configFromSettings(settings()), 60, 1);
    expect(
      run(idle, { type: 'NEXT' }, { type: 'PREV' }, ...beats(3), { type: 'PAUSE', now: 1 }),
    ).toEqual(idle);
    expect(run(start(), { type: 'START', now: 5 }).lastTickAt).toBe(0);
  });

  it('tempo trainer: +5 BPM every 2 bars up to the target', () => {
    const tempoTrainer = { enabled: true, step: 5, every: 2, unit: 'bars' as const, targetBpm: 72 };
    let s = start({ tempoTrainer, bpm: 60 });
    expect(s.config.tempoTrainer).not.toBeNull();
    s = run(s, ...beats(8)); // bars 1 and 2
    expect(s.bpm).toBe(60);
    s = run(s, ...beats(1)); // downbeat of bar 3
    expect(s.bpm).toBe(65);
    s = run(s, ...beats(8, 4, 1)); // into bar 5
    expect(s.bpm).toBe(70);
    s = run(s, ...beats(8, 4, 1));
    expect(s.bpm).toBe(72); // capped at the target
  });

  it('tempo trainer: per round', () => {
    const tempoTrainer = {
      enabled: true,
      step: 4,
      every: 1,
      unit: 'rounds' as const,
      targetBpm: 90,
    };
    let s = start({ tempoTrainer, bpm: 60, advance: 'manual' }, 2);
    s = run(s, { type: 'NEXT' });
    expect(s.bpm).toBe(60);
    s = run(s, { type: 'NEXT' }); // round 2 starts
    expect(roundNumber(s)).toBe(2);
    expect(s.bpm).toBe(64);
  });

  it('tempo trainer is off when the target is not above the start tempo', () => {
    const tempoTrainer = { enabled: true, step: 4, every: 1, unit: 'bars' as const, targetBpm: 50 };
    expect(start({ tempoTrainer, bpm: 60 }).config.tempoTrainer).toBeNull();
  });

  it('knows the last beat before a change (change warning)', () => {
    let s = start();
    s = run(s, ...beats(2));
    expect(upcomingBeatIsLast(s)).toBe(false);
    s = run(s, ...beats(1, 4, 2));
    expect(upcomingBeatIsLast(s)).toBe(true);
    expect(onLastBeat(s)).toBe(false);
    s = run(s, ...beats(1, 4, 3));
    expect(onLastBeat(s)).toBe(true);
    s = run(s, ...beats(1));
    expect(currentIndex(s)).toBe(1);
    expect(onLastBeat(s)).toBe(false);
    expect(upcomingBeatIsLast(start({ advance: 'manual' }))).toBe(false);
  });
});
