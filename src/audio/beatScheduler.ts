export interface BeatEvent {
  /** Running beat number since start (0-based). */
  beatIndex: number;
  barIndex: number;
  /** 0-based position in the bar. */
  beatInBar: number;
  /** AudioContext time at which the beat sounds. */
  time: number;
  accent: boolean;
}

/**
 * Pure lookahead scheduler ("two clocks" pattern). Call `due(now, lookahead)` regularly;
 * it returns every beat with time < now + lookahead that hasn't been returned yet.
 * Tempo changes apply from the next beat not yet scheduled.
 */
export class BeatScheduler {
  private nextTime: number;
  private nextIndex = 0;
  private bpm: number;

  constructor(
    startTime: number,
    bpm: number,
    private beatsPerBar: number,
    private accentFirst = true,
  ) {
    this.nextTime = startTime;
    this.bpm = bpm;
  }

  setBpm(bpm: number) {
    this.bpm = bpm;
  }

  setBeatsPerBar(n: number, accentFirst = this.accentFirst) {
    this.beatsPerBar = n;
    this.accentFirst = accentFirst;
  }

  get secondsPerBeat() {
    return 60 / this.bpm;
  }

  /** Time of the next beat that hasn't been scheduled yet. */
  get nextBeatTime() {
    return this.nextTime;
  }

  due(now: number, lookahead: number): BeatEvent[] {
    const out: BeatEvent[] = [];
    // Never schedule in the past: if we fell far behind (tab suspended), skip ahead.
    if (this.nextTime < now - 0.25) {
      const missed = Math.ceil((now - this.nextTime) / this.secondsPerBeat);
      this.nextTime += missed * this.secondsPerBeat;
      this.nextIndex += missed;
    }
    while (this.nextTime < now + lookahead) {
      const beatInBar = this.nextIndex % this.beatsPerBar;
      out.push({
        beatIndex: this.nextIndex,
        barIndex: Math.floor(this.nextIndex / this.beatsPerBar),
        beatInBar,
        time: this.nextTime,
        accent: this.accentFirst && beatInBar === 0,
      });
      this.nextIndex += 1;
      this.nextTime += this.secondsPerBeat;
    }
    return out;
  }
}
