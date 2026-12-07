/**
 * FR-STR-01: strumming patterns in eighth notes ("1 & 2 & 3 & 4 &"). Written with D (down),
 * U (up) and - (no strum), e.g. "D-DU-UDU". A pattern covers one or more bars and repeats.
 */
export type Stroke = 'D' | 'U' | null;

export const STRUM_PRESETS: Array<{ label: string; pattern: string }> = [
  { label: 'Down on each beat', pattern: 'D-D-D-D-' },
  { label: 'Down and up (eighths)', pattern: 'DUDUDUDU' },
  { label: 'D – D U – U D U', pattern: 'D-DU-UDU' },
  { label: 'D – D U D – D U', pattern: 'D-DUD-DU' },
  { label: 'D – D – D U D U', pattern: 'D-D-DUDU' },
];

/** Removes spaces and normalises case; keeps only D, U and -. */
export function normalizePattern(text: string): string {
  return text
    .toUpperCase()
    .replace(/[\s–—]/g, '')
    .replace(/X/g, '-');
}

/** Slots per bar: two eighths per beat. */
export const slotsPerBar = (beatsPerBar: number) => beatsPerBar * 2;

/** Valid if it only has D/U/- and fills whole bars (1–4 bars). */
export function patternError(text: string, beatsPerBar: number): string | null {
  const p = normalizePattern(text);
  if (!p) return null;
  if (!/^[DU-]+$/.test(p)) return 'Use D, U and - only.';
  const perBar = slotsPerBar(beatsPerBar);
  if (p.length % perBar !== 0 || p.length > perBar * 4)
    return `Use ${perBar} strokes per bar (1–4 bars).`;
  return null;
}

export function parsePattern(text: string): Stroke[] {
  return [...normalizePattern(text)].map((c) => (c === 'D' ? 'D' : c === 'U' ? 'U' : null));
}

/** "1 & 2 & 3 & 4 &" for one bar. */
export function slotCounts(beatsPerBar: number): string[] {
  return Array.from({ length: slotsPerBar(beatsPerBar) }, (_, i) =>
    i % 2 === 0 ? String(i / 2 + 1) : '&',
  );
}

/**
 * The slot being played: bar (counted from 0 since the first chord), beat in bar, and whether the
 * "&" half of the beat has started.
 */
export function currentSlot(
  patternLength: number,
  beatsPerBar: number,
  bar: number,
  beatInBar: number,
  half: boolean,
): number {
  if (patternLength === 0 || beatInBar < 0) return -1;
  const slot = Math.max(0, bar) * slotsPerBar(beatsPerBar) + beatInBar * 2 + (half ? 1 : 0);
  return slot % patternLength;
}
