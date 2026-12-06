/** MIDI note numbers of the open strings, low E → high E. */
export const STANDARD_TUNING: readonly number[] = [40, 45, 50, 55, 59, 64];

/** Display numbers: StringIndex 0 (low E) is string 6. */
export function stringNumber(stringIndex: number): number {
  return 6 - stringIndex;
}

export function stringIndexFromNumber(n: number): number {
  return 6 - n;
}
