import { describe, expect, it } from 'vitest';
import { mulberry32 } from './rng';
import {
  createSequence,
  seqCurrent,
  seqInit,
  seqNext,
  seqPeekNext,
  seqPrev,
  seqRound,
} from './sequence';

function seeded(seed: number) {
  let s = seed;
  return () => {
    const [v, n] = mulberry32(s);
    s = n;
    return v;
  };
}

const ITEMS = ['G', 'D', 'Em', 'C', 'Am'];

describe('mulberry32', () => {
  it('is deterministic and in [0, 1)', () => {
    expect(mulberry32(1)).toEqual(mulberry32(1));
    const r = seeded(7);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('inOrder', () => {
  it('loops through the items and counts rounds', () => {
    const s = createSequence(ITEMS, 'inOrder', seeded(1));
    const seen = [s.current()];
    for (let i = 0; i < 6; i++) seen.push(s.next());
    expect(seen).toEqual(['G', 'D', 'Em', 'C', 'Am', 'G', 'D']);
    expect(s.round()).toBe(2);
  });
});

describe('random', () => {
  it('never repeats consecutively over 10 000 draws and hits every item', () => {
    const s = createSequence(ITEMS, 'random', seeded(42));
    let prev = s.current();
    const counts = new Map<string, number>();
    for (let i = 0; i < 10_000; i++) {
      const cur = s.next()!;
      expect(cur).not.toBe(prev);
      counts.set(cur, (counts.get(cur) ?? 0) + 1);
      prev = cur;
    }
    expect(counts.size).toBe(5);
    for (const c of counts.values()) expect(c).toBeGreaterThan(1500);
  });

  it('repeats the only item of a one-item list', () => {
    const s = createSequence(['A'], 'random', seeded(3));
    expect([s.current(), s.next(), s.next()]).toEqual(['A', 'A', 'A']);
  });
});

describe('shuffle', () => {
  it('visits each item exactly once per round, no repeat across rounds', () => {
    const s = createSequence(ITEMS, 'shuffle', seeded(9));
    const all = [s.current()!];
    for (let i = 1; i < 5 * 200; i++) all.push(s.next()!);
    for (let r = 0; r < 200; r++) {
      expect(new Set(all.slice(r * 5, r * 5 + 5)).size).toBe(5);
    }
    for (let i = 1; i < all.length; i++) expect(all[i]).not.toBe(all[i - 1]);
    expect(s.round()).toBe(200);
  });

  it('handles two items', () => {
    const s = createSequence(['A', 'B'], 'shuffle', seeded(5));
    const all = [s.current()];
    for (let i = 0; i < 50; i++) all.push(s.next());
    for (let i = 1; i < all.length; i++) expect(all[i]).not.toBe(all[i - 1]);
  });
});

describe.each(['inOrder', 'random', 'shuffle'] as const)('%s', (mode) => {
  it('peekNext equals the following next', () => {
    const s = createSequence(ITEMS, mode, seeded(11));
    for (let i = 0; i < 500; i++) {
      const peek = s.peekNext();
      expect(s.peekNext()).toBe(peek);
      expect(s.next()).toBe(peek);
    }
  });

  it('prev goes back through history and next replays it', () => {
    const s = createSequence(ITEMS, mode, seeded(13));
    const a = s.current();
    const b = s.next();
    const c = s.next();
    expect(s.prev()).toBe(b);
    expect(s.prev()).toBe(a);
    expect(s.prev()).toBe(a); // stays at the start
    expect(s.peekNext()).toBe(b);
    expect(s.next()).toBe(b);
    expect(s.next()).toBe(c);
  });

  it('handles an empty list', () => {
    const s = createSequence([], mode, seeded(1));
    expect(s.current()).toBeUndefined();
    expect(s.next()).toBeUndefined();
    expect(s.peekNext()).toBeUndefined();
    expect(s.prev()).toBeUndefined();
    expect(s.round()).toBe(0);
  });
});

describe('pure state', () => {
  it('is deterministic for a seed', () => {
    const run = () => {
      let s = seqInit(5, 'shuffle', 99);
      const out = [seqCurrent(s)];
      for (let i = 0; i < 20; i++) {
        s = seqNext(s);
        out.push(seqCurrent(s));
      }
      return out;
    };
    expect(run()).toEqual(run());
  });

  it('exposes round and prev', () => {
    let s = seqInit(2, 'inOrder', 1);
    s = seqNext(seqNext(s));
    expect(seqRound(s)).toBe(2);
    expect(seqCurrent(seqPrev(s))).toBe(1);
    expect(seqPeekNext(seqInit(0, 'random', 1))).toBeUndefined();
  });
});
