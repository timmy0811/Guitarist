import type { OrderMode, PracticeSettings, SessionLength, TimeSignature } from '@/model/types';
import {
  seqCurrent,
  seqInit,
  seqNext,
  seqPeekNext,
  seqPrev,
  seqRound,
  type SeqState,
} from './sequence';

export type SessionStatus = 'idle' | 'countIn' | 'running' | 'paused' | 'finished';

export function beatsPerBar(ts: TimeSignature): number {
  return { '2/4': 2, '3/4': 3, '4/4': 4, '6/8': 6 }[ts];
}

export interface SessionConfig {
  advance: 'auto' | 'manual';
  beatsPerBar: number;
  /** Beats per item when the item has no own duration. */
  beatsPerChange: number;
  /** Optional per-item duration in bars (FR-PR-06), by item index. */
  durationBars: Array<number | undefined>;
  sessionLength: SessionLength;
  /** Beats of count-in before the first item (0 = start immediately). */
  countInBeats: number;
}

export interface SessionState {
  status: SessionStatus;
  config: SessionConfig;
  seq: SeqState;
  bpm: number;
  /** Beats spent on the current item (auto mode). */
  beatsOnItem: number;
  countInLeft: number;
  beatInBar: number;
  itemsShown: number;
  changes: number;
  elapsedMs: number;
  lastTickAt: number | null;
  /** Answer/diagram revealed for the current item ("reveal on tap"). */
  revealed: boolean;
}

export type SessionEvent =
  | { type: 'START'; now: number }
  | { type: 'BEAT'; beatInBar: number }
  | { type: 'NEXT' }
  | { type: 'PREV' }
  | { type: 'PAUSE'; now: number }
  | { type: 'RESUME'; now: number }
  | { type: 'STOP'; now: number }
  | { type: 'SET_BPM'; bpm: number }
  | { type: 'TICK_TIME'; now: number }
  | { type: 'REVEAL' };

export function configFromSettings(
  settings: PracticeSettings,
  durationBars: Array<number | undefined> = [],
  countIn = false,
): SessionConfig {
  const bpb = beatsPerBar(settings.timeSignature);
  const { amount, unit } = settings.changeEvery;
  return {
    advance: settings.advance,
    beatsPerBar: bpb,
    beatsPerChange: Math.max(1, unit === 'bars' ? amount * bpb : amount),
    durationBars,
    sessionLength: settings.sessionLength,
    countInBeats: countIn ? bpb : 0,
  };
}

export function createSession(
  itemCount: number,
  mode: OrderMode,
  config: SessionConfig,
  bpm: number,
  seed: number,
): SessionState {
  return {
    status: 'idle',
    config,
    seq: seqInit(itemCount, mode, seed),
    bpm,
    beatsOnItem: 0,
    countInLeft: 0,
    beatInBar: -1,
    itemsShown: itemCount > 0 ? 1 : 0,
    changes: 0,
    elapsedMs: 0,
    lastTickAt: null,
    revealed: false,
  };
}

export const currentIndex = (s: SessionState) => seqCurrent(s.seq);
export const nextIndex = (s: SessionState) => seqPeekNext(s.seq);
export const roundNumber = (s: SessionState) => seqRound(s.seq);

/** Beats the current item lasts in auto mode. */
export function requiredBeats(s: SessionState): number {
  const i = currentIndex(s);
  const bars = i === undefined ? undefined : s.config.durationBars[i];
  return bars ? bars * s.config.beatsPerBar : s.config.beatsPerChange;
}

function addTime(s: SessionState, now: number): SessionState {
  if (s.lastTickAt === null || (s.status !== 'running' && s.status !== 'countIn')) return s;
  return { ...s, elapsedMs: s.elapsedMs + Math.max(0, now - s.lastTickAt), lastTickAt: now };
}

function checkTimeLimit(s: SessionState): SessionState {
  const len = s.config.sessionLength;
  if (len.kind === 'minutes' && s.elapsedMs >= len.value * 60_000) return finish(s);
  return s;
}

function finish(s: SessionState): SessionState {
  return { ...s, status: 'finished', lastTickAt: null, beatInBar: -1 };
}

/** Moves to the next item, or finishes when the item limit is reached. */
function advance(s: SessionState): SessionState {
  const len = s.config.sessionLength;
  if (len.kind === 'items' && s.itemsShown >= len.value) return finish(s);
  return {
    ...s,
    seq: seqNext(s.seq),
    itemsShown: s.itemsShown + 1,
    changes: s.changes + 1,
    beatsOnItem: 0,
    revealed: false,
  };
}

export function sessionReducer(s: SessionState, e: SessionEvent): SessionState {
  if (s.status === 'finished') return s;
  switch (e.type) {
    case 'START': {
      if (s.status !== 'idle' || s.seq.length === 0) return s;
      const counting = s.config.countInBeats > 0;
      return {
        ...s,
        status: counting ? 'countIn' : 'running',
        countInLeft: s.config.countInBeats,
        lastTickAt: e.now,
      };
    }
    case 'BEAT': {
      if (s.status === 'countIn') {
        // Every count-in beat is shown ("1 2 3 4"); the beat after the last one – the downbeat of
        // the next bar – is beat 1 of the first item.
        if (s.countInLeft > 0) {
          return { ...s, countInLeft: s.countInLeft - 1, beatInBar: e.beatInBar, beatsOnItem: 0 };
        }
        return { ...s, status: 'running', beatInBar: e.beatInBar, beatsOnItem: 1 };
      }
      if (s.status !== 'running') return s;
      const withBeat = { ...s, beatInBar: e.beatInBar };
      if (s.config.advance === 'manual') return withBeat;
      if (s.beatsOnItem >= requiredBeats(s)) {
        const next = advance(withBeat);
        return next.status === 'finished' ? next : { ...next, beatsOnItem: 1 };
      }
      return { ...withBeat, beatsOnItem: s.beatsOnItem + 1 };
    }
    case 'NEXT':
      if (s.status === 'idle' || s.status === 'countIn') return s;
      return advance(s);
    case 'PREV':
      if (s.status === 'idle' || s.status === 'countIn') return s;
      return { ...s, seq: seqPrev(s.seq), beatsOnItem: 0, revealed: false };
    case 'PAUSE':
      if (s.status !== 'running' && s.status !== 'countIn') return s;
      return { ...addTime(s, e.now), status: 'paused', lastTickAt: null, beatInBar: -1 };
    case 'RESUME':
      if (s.status !== 'paused') return s;
      return { ...s, status: 'running', lastTickAt: e.now, beatsOnItem: 0 };
    case 'STOP':
      return finish(addTime(s, e.now));
    case 'SET_BPM':
      return { ...s, bpm: Math.min(240, Math.max(30, Math.round(e.bpm))) };
    case 'TICK_TIME':
      return checkTimeLimit(addTime(s, e.now));
    case 'REVEAL':
      return { ...s, revealed: true };
  }
}
