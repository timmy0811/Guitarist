/**
 * Pitch detection for the tuner (FR-TUN-01) and note recognition (FR-NT-11). Pure functions on
 * sample buffers, so they are unit-tested with synthetic signals.
 */

export interface PitchOptions {
  sampleRate: number;
  minFrequency?: number;
  maxFrequency?: number;
  /** YIN threshold: lower = stricter. */
  threshold?: number;
  /** RMS below this counts as silence. */
  minRms?: number;
}

export interface PitchEstimate {
  frequency: number;
  /** 0..1, how periodic the signal is (1 - YIN dip). */
  clarity: number;
}

/**
 * YIN (de Cheveigné & Kawahara 2002): cumulative mean normalised difference, first dip under the
 * threshold, parabolic interpolation. Robust against the strong overtones of a guitar string,
 * which make plain autocorrelation jump an octave.
 */
export function detectPitch(buf: Float32Array, opts: PitchOptions): PitchEstimate | null {
  const { sampleRate, minFrequency = 60, maxFrequency = 1200, threshold = 0.15 } = opts;
  const minRms = opts.minRms ?? 0.01;
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i]! * buf[i]!;
  if (Math.sqrt(sum / buf.length) < minRms) return null;

  const minLag = Math.max(2, Math.floor(sampleRate / maxFrequency));
  const maxLag = Math.min(Math.floor(buf.length / 2), Math.ceil(sampleRate / minFrequency));
  if (maxLag <= minLag + 2) return null;
  const window = buf.length - maxLag;

  const d = new Float32Array(maxLag + 1);
  for (let tau = 1; tau <= maxLag; tau++) {
    let acc = 0;
    for (let i = 0; i < window; i++) {
      const diff = buf[i]! - buf[i + tau]!;
      acc += diff * diff;
    }
    d[tau] = acc;
  }
  // Cumulative mean normalised difference.
  const cmnd = new Float32Array(maxLag + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxLag; tau++) {
    running += d[tau]!;
    cmnd[tau] = running === 0 ? 1 : (d[tau]! * tau) / running;
  }

  let tau = -1;
  for (let t = minLag; t < maxLag; t++) {
    if (cmnd[t]! < threshold) {
      while (t + 1 < maxLag && cmnd[t + 1]! < cmnd[t]!) t++;
      tau = t;
      break;
    }
  }
  if (tau === -1) return null;

  // Parabolic interpolation around the dip for sub-sample precision.
  const a = cmnd[tau - 1]!;
  const b = cmnd[tau]!;
  const c = cmnd[tau + 1] ?? b;
  const denom = a - 2 * b + c;
  const shift = denom === 0 ? 0 : (0.5 * (a - c)) / denom;
  const period = tau + Math.max(-1, Math.min(1, shift));
  return { frequency: sampleRate / period, clarity: Math.max(0, Math.min(1, 1 - b)) };
}

export interface NoteReading {
  frequency: number;
  /** Nearest MIDI note. */
  midi: number;
  /** -50..+50, positive = sharp. */
  cents: number;
}

export function frequencyToMidi(frequency: number): number {
  return 69 + 12 * Math.log2(frequency / 440);
}

export function readNote(frequency: number): NoteReading {
  const exact = frequencyToMidi(frequency);
  const midi = Math.round(exact);
  return { frequency, midi, cents: Math.round((exact - midi) * 100) };
}

/** The open string (MIDI) closest to a note, for "tune string 5". */
export function nearestString(midiExact: number, tuning: readonly number[]): number {
  let best = 0;
  tuning.forEach((m, i) => {
    if (Math.abs(m - midiExact) < Math.abs(tuning[best]! - midiExact)) best = i;
  });
  return best;
}

/**
 * Smooths readings for display: median of the last few frequencies, reset when the note changes
 * or after silence. Keeps the needle from jumping on single bad frames.
 */
export class PitchSmoother {
  private recent: number[] = [];
  private silentFrames = 0;

  constructor(
    private readonly size = 5,
    private readonly silenceReset = 6,
  ) {}

  push(estimate: PitchEstimate | null): NoteReading | null {
    if (!estimate) {
      this.silentFrames += 1;
      if (this.silentFrames >= this.silenceReset) this.recent = [];
      return this.current();
    }
    this.silentFrames = 0;
    const last = this.recent[this.recent.length - 1];
    // A different note (more than ~a semitone away): start over.
    if (
      last !== undefined &&
      Math.abs(frequencyToMidi(estimate.frequency) - frequencyToMidi(last)) > 0.8
    )
      this.recent = [];
    this.recent.push(estimate.frequency);
    if (this.recent.length > this.size) this.recent.shift();
    return this.current();
  }

  /** The median reading once at least two agreeing frames were seen. */
  current(): NoteReading | null {
    if (this.recent.length < 2) return null;
    const sorted = [...this.recent].sort((a, b) => a - b);
    return readNote(sorted[Math.floor(sorted.length / 2)]!);
  }

  /** Frames the current note has been held (for "heard it" detection). */
  get stableFrames(): number {
    return this.recent.length;
  }
}

export interface TunerTarget {
  /** String index (0 = low E) of the closest open string. */
  stringIndex: number;
  targetMidi: number;
  /** Deviation from that string in cents (can exceed ±50 when far out of tune). */
  cents: number;
  inTune: boolean;
}

/** Cents within which a string counts as in tune. */
export const IN_TUNE_CENTS = 5;

/** Guitar tuner view: compare the heard note with the closest open string. */
export function tunerTarget(frequency: number, tuning: readonly number[]): TunerTarget {
  const exact = frequencyToMidi(frequency);
  const stringIndex = nearestString(exact, tuning);
  const targetMidi = tuning[stringIndex]!;
  const cents = Math.round((exact - targetMidi) * 100);
  return { stringIndex, targetMidi, cents, inTune: Math.abs(cents) <= IN_TUNE_CENTS };
}
