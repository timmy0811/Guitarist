import type { OrderMode } from '@/model/types';
import { mulberry32 } from './rng';

interface Entry {
  index: number;
  round: number;
}

/**
 * Pure order state (FR-PR-04). Plain data so it can live inside the session reducer.
 * The RNG state is part of it, so peekNext() is always exactly what next() returns.
 */
export interface SeqState {
  length: number;
  mode: OrderMode;
  history: Entry[];
  pos: number;
  /** Remaining indices of the current shuffle round. */
  queue: number[];
  rng: number;
}

function rand(s: SeqState): [number, SeqState] {
  const [v, rng] = mulberry32(s.rng);
  return [v, { ...s, rng }];
}

function shuffled(n: number, s: SeqState, avoidFirst: number | null): [number[], SeqState] {
  const arr = Array.from({ length: n }, (_, i) => i);
  let st = s;
  for (let i = n - 1; i > 0; i--) {
    let r: number;
    [r, st] = rand(st);
    const j = Math.floor(r * (i + 1));
    [arr[i], arr[j]] = [arr[j]!, arr[i]!];
  }
  if (avoidFirst !== null && n > 1 && arr[0] === avoidFirst) {
    let r: number;
    [r, st] = rand(st);
    const j = 1 + Math.floor(r * (n - 1));
    [arr[0], arr[j]] = [arr[j]!, arr[0]!];
  }
  return [arr, st];
}

/** Computes the next entry after the last history entry (pure). */
function generate(s: SeqState): [Entry, SeqState] {
  const n = s.length;
  const last = s.history[s.history.length - 1];
  if (s.mode === 'inOrder') {
    const index = last ? (last.index + 1) % n : 0;
    return [{ index, round: last ? last.round + (index === 0 ? 1 : 0) : 1 }, s];
  }
  if (s.mode === 'random') {
    let r: number;
    let st: SeqState;
    [r, st] = rand(s);
    let index: number;
    if (!last || n === 1) index = Math.floor(r * n);
    else {
      index = Math.floor(r * (n - 1));
      if (index >= last.index) index += 1;
    }
    const count = s.history.length;
    return [{ index, round: Math.floor(count / n) + 1 }, st];
  }
  // shuffle
  let st = s;
  let round = last ? last.round : 0;
  let queue = st.queue;
  if (queue.length === 0) {
    [queue, st] = shuffled(n, st, last ? last.index : null);
    round += 1;
  }
  return [
    { index: queue[0]!, round },
    { ...st, queue: queue.slice(1) },
  ];
}

export function seqInit(length: number, mode: OrderMode, seed: number): SeqState {
  const s: SeqState = { length, mode, history: [], pos: -1, queue: [], rng: seed };
  return length > 0 ? seqNext(s) : s;
}

export function seqNext(s: SeqState): SeqState {
  if (s.length === 0) return s;
  if (s.pos < s.history.length - 1) return { ...s, pos: s.pos + 1 };
  const [entry, st] = generate(s);
  return { ...st, history: [...st.history, entry], pos: st.history.length };
}

export function seqPrev(s: SeqState): SeqState {
  return s.pos > 0 ? { ...s, pos: s.pos - 1 } : s;
}

export function seqCurrent(s: SeqState): number | undefined {
  return s.history[s.pos]?.index;
}

export function seqPeekNext(s: SeqState): number | undefined {
  if (s.length === 0) return undefined;
  if (s.pos < s.history.length - 1) return s.history[s.pos + 1]!.index;
  return generate(s)[0].index;
}

export function seqRound(s: SeqState): number {
  return s.history[s.pos]?.round ?? 0;
}

export interface Sequence<T> {
  current(): T | undefined;
  peekNext(): T | undefined;
  next(): T | undefined;
  prev(): T | undefined;
  round(): number;
}

/** Iterator wrapper over the pure state. `rng` seeds the internal generator. */
export function createSequence<T>(
  items: T[],
  mode: OrderMode,
  rng: () => number = Math.random,
): Sequence<T> {
  let s = seqInit(items.length, mode, (rng() * 2 ** 32) | 0);
  const at = (i: number | undefined) => (i === undefined ? undefined : items[i]);
  return {
    current: () => at(seqCurrent(s)),
    peekNext: () => at(seqPeekNext(s)),
    next: () => {
      s = seqNext(s);
      return at(seqCurrent(s));
    },
    prev: () => {
      s = seqPrev(s);
      return at(seqCurrent(s));
    },
    round: () => seqRound(s),
  };
}
