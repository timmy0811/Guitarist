export const TAP_RESET_MS = 2000;

/**
 * Tap tempo: BPM = 60 / average of the last 4 intervals. A pause of more than 2 s starts over.
 * Pure: pass timestamps in ms.
 */
export class TapTempo {
  private taps: number[] = [];

  tap(nowMs: number): number | null {
    const last = this.taps[this.taps.length - 1];
    if (last !== undefined && nowMs - last > TAP_RESET_MS) this.taps = [];
    this.taps.push(nowMs);
    if (this.taps.length > 5) this.taps.shift();
    if (this.taps.length < 2) return null;
    const intervals = this.taps.slice(1).map((t, i) => t - this.taps[i]!);
    const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    return Math.round(60000 / avg);
  }

  reset() {
    this.taps = [];
  }
}
