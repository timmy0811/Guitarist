import type { OrderMode, PracticeSettings, SessionLength, TimeSignature } from '@/model/types';

export const MIN_SESSION_BPM = 30;
export const MAX_SESSION_BPM = 240;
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
  /** FR-PS-13: raise BPM by `step` every `every` bars/rounds until `target`. */
  tempoTrainer: { step: number; every: number; unit: 'bars' | 'rounds'; target: number } | null;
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
  /** Bars started while running (tempo trainer). */
  barsStarted: number;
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
    tempoTrainer:
      settings.tempoTrainer.enabled && settings.tempoTrainer.targetBpm > settings.bpm
        ? {
            step: settings.tempoTrainer.step,
            every: settings.tempoTrainer.every,
            unit: settings.tempoTrainer.unit,
            target: settings.tempoTrainer.targetBpm,
          }
        : null,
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
    barsStarted: 0,
  };
}

export const currentIndex = (s: SessionState) => seqCurrent(s.seq);
export const nextIndex = (s: SessionState) => seqPeekNext(s.seq);
export const roundNumber = (s: SessionState) => seqRound(s.seq);

/**
 * FR-PS-14: true if the *coming* beat is the last one of the current item in auto mode, i.e. the
 * chord changes on the beat after it. Asked by the metronome when it schedules a beat.
 */
export function upcomingBeatIsLast(s: SessionState): boolean {
  if (s.status !== 'running' || s.config.advance !== 'auto') return false;
  return s.beatsOnItem + 1 === requiredBeats(s);
}

/** FR-PS-14: the beat that just sounded is the last one before the change. */
export function onLastBeat(s: SessionState): boolean {
  return (
    s.status === 'running' && s.config.advance === 'auto' && s.beatsOnItem === requiredBeats(s)
  );
}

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

/** Tempo trainer step: +step BPM, never above the target. */
function speedUp(s: SessionState): SessionState {
  const t = s.config.tempoTrainer;
  if (!t || s.bpm >= t.target) return s;
  return { ...s, bpm: Math.min(t.target, s.bpm + t.step) };
}

/** A downbeat while running: counts the bar and speeds up every `every` bars. */
function onDownbeat(s: SessionState): SessionState {
  const next = { ...s, barsStarted: s.barsStarted + 1 };
  const t = s.config.tempoTrainer;
  if (t?.unit === 'bars' && next.barsStarted > 1 && (next.barsStarted - 1) % t.every === 0)
    return speedUp(next);
  return next;
}

/** Moves to the next item, or finishes when the item limit is reached. */
function advance(s: SessionState): SessionState {
  const len = s.config.sessionLength;
  if (len.kind === 'items' && s.itemsShown >= len.value) return finish(s);
  const moved: SessionState = {
    ...s,
    seq: seqNext(s.seq),
    itemsShown: s.itemsShown + 1,
    changes: s.changes + 1,
    beatsOnItem: 0,
    revealed: false,
  };
  const t = s.config.tempoTrainer;
  const round = seqRound(moved.seq);
  if (t?.unit === 'rounds' && round > seqRound(s.seq) && (round - 1) % t.every === 0)
    return speedUp(moved);
  return moved;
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
        const started = {
          ...s,
          status: 'running' as const,
          beatInBar: e.beatInBar,
          beatsOnItem: 1,
        };
        return e.beatInBar === 0 ? onDownbeat(started) : started;
      }
      if (s.status !== 'running') return s;
      const beat = { ...s, beatInBar: e.beatInBar };
      const withBeat = e.beatInBar === 0 ? onDownbeat(beat) : beat;
      if (s.config.advance === 'manual') return withBeat;
      if (withBeat.beatsOnItem >= requiredBeats(withBeat)) {
        const next = advance(withBeat);
        return next.status === 'finished' ? next : { ...next, beatsOnItem: 1 };
      }
      return { ...withBeat, beatsOnItem: withBeat.beatsOnItem + 1 };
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
      return {
        ...s,
        bpm: Math.min(MAX_SESSION_BPM, Math.max(MIN_SESSION_BPM, Math.round(e.bpm))),
      };
    case 'TICK_TIME':
      return checkTimeLimit(addTime(s, e.now));
    case 'REVEAL':
      return { ...s, revealed: true };
  }
}
