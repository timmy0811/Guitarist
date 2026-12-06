import type { NotePosition, StringIndex } from '@/model/types';
import { isNatural } from '@/theory/notes';
import { pitchClassAt } from '@/theory/fretboard';

export const INLAY_FRETS = [3, 5, 7, 9, 12, 15];

export interface FretboardOptions {
  minFret?: number;
  maxFret?: number;
  mirror?: boolean;
  orientation?: 'horizontal' | 'vertical';
}

export interface FretboardGeometry {
  width: number;
  height: number;
  /** Center of a position (fret 0 = open string, drawn left of/above the nut). */
  point: (p: NotePosition) => [number, number];
  strings: Array<{ string: StringIndex; x1: number; y1: number; x2: number; y2: number }>;
  frets: Array<{ fret: number; nut: boolean; x1: number; y1: number; x2: number; y2: number }>;
  inlays: Array<{ cx: number; cy: number }>;
  fretLabels: Array<{ fret: number; x: number; y: number }>;
  positions: NotePosition[];
}

const FRET_W = 44;
const STRING_GAP = 24;
const OPEN_W = 36;
const PAD = 14;
const LABEL_H = 16;

/**
 * Pure fretboard geometry. Horizontal (default): high E on top, nut on the left, fret numbers below.
 * Mirror flips the fret direction (nut on the right). Vertical: low E on the left, nut on top;
 * mirror flips the strings.
 */
export function fretboardGeometry(opts: FretboardOptions = {}): FretboardGeometry {
  const minFret = opts.minFret ?? 0;
  const maxFret = opts.maxFret ?? 15;
  const mirror = opts.mirror ?? false;
  const vertical = opts.orientation === 'vertical';
  const fretCount = maxFret - Math.max(minFret, 1) + 1;
  const showOpen = minFret === 0;
  const along = (showOpen ? OPEN_W : 0) + fretCount * FRET_W; // length along the neck
  const across = 5 * STRING_GAP; // between outer strings
  const firstFret = Math.max(minFret, 1);

  // Canonical: a = distance along the neck from the start, s = string index (0 = low E).
  const alongPos = (fret: number) => {
    if (fret === 0) return OPEN_W / 2;
    return (showOpen ? OPEN_W : 0) + (fret - firstFret + 0.5) * FRET_W;
  };
  const wireAt = (k: number) => (showOpen ? OPEN_W : 0) + k * FRET_W; // k-th fret wire (0 = nut / window start)

  let width: number;
  let height: number;
  let map: (a: number, s: number) => [number, number];
  if (!vertical) {
    width = PAD * 2 + along;
    height = PAD * 2 + across + LABEL_H;
    map = (a, s) => [PAD + (mirror ? along - a : a), PAD + (5 - s) * STRING_GAP];
  } else {
    width = PAD * 2 + across + LABEL_H;
    height = PAD * 2 + along;
    map = (a, s) => [LABEL_H + PAD + (mirror ? 5 - s : s) * STRING_GAP, PAD + a];
  }

  const strings = ([0, 1, 2, 3, 4, 5] as StringIndex[]).map((s) => {
    const [x1, y1] = map(showOpen ? OPEN_W : 0, s);
    const [x2, y2] = map(along, s);
    return { string: s, x1, y1, x2, y2 };
  });

  const frets = Array.from({ length: fretCount + 1 }, (_, k) => {
    const [x1, y1] = map(wireAt(k), 0);
    const [x2, y2] = map(wireAt(k), 5);
    return { fret: firstFret - 1 + k, nut: k === 0 && firstFret === 1, x1, y1, x2, y2 };
  });

  const inlays: Array<{ cx: number; cy: number }> = [];
  for (const f of INLAY_FRETS) {
    if (f < firstFret || f > maxFret) continue;
    const a = alongPos(f);
    if (f === 12) {
      inlays.push(toPoint(map(a, 1.5)), toPoint(map(a, 3.5)));
    } else inlays.push(toPoint(map(a, 2.5)));
  }

  const fretLabels: Array<{ fret: number; x: number; y: number }> = [];
  for (let f = firstFret; f <= maxFret; f++) {
    if (!INLAY_FRETS.includes(f) && f !== 1) continue;
    const [x, y] = map(alongPos(f), 0);
    fretLabels.push(
      vertical
        ? { fret: f, x: mirror ? x + 5 * STRING_GAP + 12 : x - 14, y: y + 4 }
        : { fret: f, x, y: y + 18 },
    );
  }

  const positions: NotePosition[] = [];
  for (let s = 5; s >= 0; s--)
    for (let f = minFret; f <= maxFret; f++) positions.push({ string: s as StringIndex, fret: f });

  return {
    width,
    height,
    point: (p) => map(alongPos(p.fret), p.string),
    strings,
    frets,
    inlays,
    fretLabels,
    positions,
  };
}

function toPoint([cx, cy]: [number, number]) {
  return { cx, cy };
}

export interface QuickSelect {
  strings: StringIndex[];
  fromFret: number;
  toFret: number;
  naturalOnly: boolean;
}

/** "All natural notes on string 6, frets 0–12" (FR-NT-01). */
export function quickSelectPositions(q: QuickSelect): NotePosition[] {
  const lo = Math.min(q.fromFret, q.toFret);
  const hi = Math.max(q.fromFret, q.toFret);
  const out: NotePosition[] = [];
  for (const s of q.strings) {
    for (let f = lo; f <= hi; f++) {
      if (!q.naturalOnly || isNatural(pitchClassAt(s, f))) out.push({ string: s, fret: f });
    }
  }
  return out;
}
