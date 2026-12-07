import type { ClickSound } from '@/model/types';
import { resumeAudio } from './audioContext';
import { BeatScheduler, type BeatEvent } from './beatScheduler';
import { clickBuffer, warningBuffer } from './clickSound';

export interface MetronomeOptions {
  bpm: number;
  beatsPerBar: number;
  accent: boolean;
  sound: ClickSound;
  volume: number;
  /** Still produce beat events, but no sound (auto-advance needs the clock). */
  silent: boolean;
}

export const TICK_MS = 25;
export const LOOKAHEAD_S = 0.1;
const START_DELAY_S = 0.08;

type Listener = (beat: BeatEvent) => void;

interface Ticker {
  start(cb: () => void): void;
  stop(): void;
}

function createTicker(): Ticker {
  let cb: (() => void) | null = null;
  if (typeof Worker !== 'undefined') {
    try {
      const worker = new Worker(new URL('./schedulerWorker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = () => cb?.();
      return {
        start: (f) => {
          cb = f;
          worker.postMessage({ type: 'start', interval: TICK_MS });
        },
        stop: () => {
          cb = null;
          worker.postMessage({ type: 'stop' });
        },
      };
    } catch {
      // fall through to setInterval
    }
  }
  let id: ReturnType<typeof setInterval> | null = null;
  return {
    start: (f) => {
      id = setInterval(f, TICK_MS);
    },
    stop: () => {
      if (id) clearInterval(id);
      id = null;
    },
  };
}

/**
 * Sample-accurate metronome: a Worker tick schedules clicks slightly ahead on the audio clock;
 * a requestAnimationFrame loop dispatches beat events when their time is reached, so visuals and
 * chord changes line up with what you hear.
 */
export class Metronome implements MetronomeLike {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private scheduler: BeatScheduler | null = null;
  private ticker: Ticker | null = null;
  private queue: BeatEvent[] = [];
  private sources: AudioBufferSourceNode[] = [];
  private listeners = new Set<Listener>();
  private raf = 0;
  private opts: MetronomeOptions | null = null;
  private warnHook: (() => boolean) | null = null;
  running = false;

  async start(opts: MetronomeOptions): Promise<void> {
    this.stop();
    this.opts = { ...opts };
    const ctx = await resumeAudio();
    this.ctx = ctx;
    this.gain = ctx.createGain();
    this.gain.gain.value = opts.volume;
    this.gain.connect(ctx.destination);
    this.scheduler = new BeatScheduler(
      ctx.currentTime + START_DELAY_S,
      opts.bpm,
      opts.beatsPerBar,
      opts.accent,
    );
    this.running = true;
    this.ticker ??= createTicker();
    this.ticker.start(() => this.tick());
    this.tick();
    const loop = () => {
      this.dispatch();
      if (this.running) this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    this.ticker?.stop();
    cancelAnimationFrame(this.raf);
    for (const s of this.sources) {
      try {
        s.stop();
      } catch {
        // already stopped
      }
    }
    this.sources = [];
    this.queue = [];
    this.gain?.disconnect();
    this.gain = null;
    this.scheduler = null;
  }

  setBpm(bpm: number) {
    if (this.opts) this.opts.bpm = bpm;
    this.scheduler?.setBpm(bpm);
  }

  setVolume(volume: number) {
    if (this.opts) this.opts.volume = volume;
    if (this.gain && this.ctx) this.gain.gain.setValueAtTime(volume, this.ctx.currentTime);
  }

  setSilent(silent: boolean) {
    if (this.opts) this.opts.silent = silent;
  }

  setSound(sound: ClickSound) {
    if (this.opts) this.opts.sound = sound;
  }

  /**
   * FR-PS-14: asked when a beat is scheduled (shortly before it sounds); true plays the warning
   * sound instead of the click.
   */
  setWarnHook(hook: (() => boolean) | null) {
    this.warnHook = hook;
  }

  /** Called from the rAF dispatcher for every beat as it sounds. Returns an unsubscribe function. */
  onBeat(cb: Listener): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  getQueue(): readonly BeatEvent[] {
    return this.queue;
  }

  private tick() {
    const ctx = this.ctx;
    const sched = this.scheduler;
    const opts = this.opts;
    if (!ctx || !sched || !opts || !this.gain) return;
    for (const beat of sched.due(ctx.currentTime, LOOKAHEAD_S)) {
      this.queue.push(beat);
      if (opts.silent) continue;
      const src = ctx.createBufferSource();
      src.buffer = this.warnHook?.()
        ? warningBuffer(ctx)
        : clickBuffer(ctx, opts.sound, beat.accent);
      src.connect(this.gain);
      src.start(beat.time);
      src.onended = () => {
        this.sources = this.sources.filter((s) => s !== src);
      };
      this.sources.push(src);
    }
  }

  private dispatch() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    while (this.queue.length && this.queue[0]!.time <= now) {
      const beat = this.queue.shift()!;
      this.listeners.forEach((l) => l(beat));
    }
  }
}

export interface MetronomeLike {
  running: boolean;
  start(opts: MetronomeOptions): Promise<void>;
  stop(): void;
  setBpm(bpm: number): void;
  setVolume(volume: number): void;
  setSilent(silent: boolean): void;
  setSound(sound: ClickSound): void;
  setWarnHook(hook: (() => boolean) | null): void;
  onBeat(cb: Listener): () => void;
}

/**
 * Test double for end-to-end tests: no audio; beats are emitted by calling
 * `window.__guitaristBeat()`. Enabled when `window.__GUITARIST_FAKE_METRONOME__` is set before load.
 */
export class FakeMetronome implements MetronomeLike {
  running = false;
  private listeners = new Set<Listener>();
  private index = 0;
  private beatsPerBar = 4;

  constructor() {
    (window as unknown as { __guitaristBeat: () => boolean }).__guitaristBeat = () => {
      if (!this.running) return false;
      const beatInBar = this.index % this.beatsPerBar;
      const beat: BeatEvent = {
        beatIndex: this.index,
        barIndex: Math.floor(this.index / this.beatsPerBar),
        beatInBar,
        time: this.index,
        accent: beatInBar === 0,
      };
      this.index += 1;
      this.listeners.forEach((l) => l(beat));
      return true;
    };
  }

  async start(opts: MetronomeOptions) {
    this.running = true;
    this.index = 0;
    this.beatsPerBar = opts.beatsPerBar;
  }
  stop() {
    this.running = false;
  }
  setBpm() {}
  setVolume() {}
  setSilent() {}
  setSound() {}
  setWarnHook() {}
  onBeat(cb: Listener) {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }
}

const useFake =
  typeof window !== 'undefined' &&
  (window as unknown as { __GUITARIST_FAKE_METRONOME__?: boolean }).__GUITARIST_FAKE_METRONOME__ ===
    true;

/** Shared instance for the app. */
export const metronome: MetronomeLike = useFake ? new FakeMetronome() : new Metronome();
