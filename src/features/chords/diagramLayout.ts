import type { NotePosition, StringIndex, Voicing } from '@/model/types';

export interface DiagramOptions {
  frets?: number;
  showFingers?: boolean;
  mirror?: boolean;
  orientation?: 'vertical' | 'horizontal';
  title?: string;
  /** Adds hit areas for the editor. */
  interactive?: boolean;
  highlight?: NotePosition[];
  /** Text under each string (e.g. sounding note names), low E → high E. */
  stringLabels?: Array<string | null>;
  /** Strings whose dot/marker should be drawn as root (FR-DIA-06). */
  rootStrings?: StringIndex[];
  /** Keyboard cursor in the editor (FR-ED-16); fret 0 = the o/x row. */
  cursor?: { string: StringIndex; fret: number };
}

export type Shape =
  | {
      type: 'line';
      role: 'string' | 'fret' | 'nut';
      x1: number;
      y1: number;
      x2: number;
      y2: number;
    }
  | {
      type: 'dot';
      cx: number;
      cy: number;
      r: number;
      label: string | null;
      string: StringIndex;
      fret: number;
      root: boolean;
    }
  | {
      type: 'barre';
      x: number;
      y: number;
      width: number;
      height: number;
      rx: number;
      label: string | null;
      labelX: number;
      labelY: number;
    }
  | {
      type: 'marker';
      kind: 'open' | 'muted';
      cx: number;
      cy: number;
      size: number;
      string: StringIndex;
      root: boolean;
    }
  | {
      type: 'text';
      role: 'title' | 'baseFret' | 'stringLabel';
      x: number;
      y: number;
      text: string;
      anchor: 'start' | 'middle' | 'end';
    }
  | { type: 'ring'; cx: number; cy: number; r: number }
  | { type: 'cursor'; x: number; y: number; width: number; height: number }
  | {
      type: 'hit';
      kind: 'fret';
      string: StringIndex;
      fret: number;
      x: number;
      y: number;
      width: number;
      height: number;
    }
  | {
      type: 'hit';
      kind: 'header';
      string: StringIndex;
      x: number;
      y: number;
      width: number;
      height: number;
    };

export interface DiagramLayout {
  width: number;
  height: number;
  shapes: Shape[];
}

export const GAP = 10;
/** Distance between frets; larger than the string spacing so diagrams are a bit taller than wide. */
export const FRET_GAP = 13;
const DOT_R = 3.6;
const MARKER_AREA = 10;
const LABEL_AREA = 12;
const TITLE_AREA = 12;
const STRING_LABEL_AREA = 9;
const EDGE = 5;

const STRINGS: StringIndex[] = [0, 1, 2, 3, 4, 5];

/** Frets from the base fret to the highest fretted note or barre (at least 1). */
export function fretsNeeded(voicing: Voicing): number {
  const base = Math.max(1, voicing.baseFret);
  const top = Math.max(
    base,
    ...voicing.strings.flatMap((s) => (s.kind === 'fretted' ? [s.fret] : [])),
    ...voicing.barres.map((b) => b.fret),
  );
  return top - base + 1;
}

function fingerLabel(f: unknown): string | null {
  return f === null || f === undefined ? null : String(f);
}

/**
 * Pure geometry for a chord diagram. Works in a canonical frame (string position s = 0..5,
 * fret position f = 0..frets from the top of the window) and maps it per orientation/mirror.
 * Vertical: strings left → right (low E left), nut on top. Horizontal: high E on top, nut on the left.
 * Mirror (left-handed) flips the string order (vertical) or the fret direction (horizontal).
 */
export function diagramLayout(voicing: Voicing, opts: DiagramOptions = {}): DiagramLayout {
  const frets = opts.frets ?? 5;
  const orientation = opts.orientation ?? 'vertical';
  const mirror = opts.mirror ?? false;
  const base = Math.max(1, voicing.baseFret);
  const titleH = opts.title ? TITLE_AREA : 0;
  const labelsH = opts.stringLabels ? STRING_LABEL_AREA : 0;
  const roots = new Set(opts.rootStrings ?? []);
  const vertical = orientation === 'vertical';

  // Frame offsets
  let width: number;
  let height: number;
  let originX: number;
  let originY: number;
  // The grid is centred in the frame: the margin for o/x markers and the base-fret label is
  // repeated on the opposite side, so the diagram sits in the middle of whatever box holds it.
  if (vertical) {
    originX = LABEL_AREA;
    originY = titleH + MARKER_AREA;
    width = originX + 5 * GAP + LABEL_AREA;
    height = originY + frets * FRET_GAP + Math.max(MARKER_AREA, EDGE + labelsH);
  } else {
    const side = MARKER_AREA + labelsH;
    originX = side;
    originY = titleH + LABEL_AREA;
    width = originX + frets * FRET_GAP + side;
    height = originY + 5 * GAP + LABEL_AREA;
  }

  /** Maps canonical (string s, fret position f) to SVG coordinates. */
  const pt = (s: number, f: number): [number, number] => {
    if (vertical) {
      const sx = mirror ? 5 - s : s;
      return [originX + sx * GAP, originY + f * FRET_GAP];
    }
    const fx = mirror ? frets - f : f;
    return [originX + fx * FRET_GAP, originY + (5 - s) * GAP];
  };

  const shapes: Shape[] = [];

  if (opts.title) {
    shapes.push({
      type: 'text',
      role: 'title',
      x: width / 2,
      y: titleH - 3,
      text: opts.title,
      anchor: 'middle',
    });
  }

  // Frets (cross lines) and nut
  for (let f = 0; f <= frets; f++) {
    const [x1, y1] = pt(0, f);
    const [x2, y2] = pt(5, f);
    shapes.push({ type: 'line', role: f === 0 && base === 1 ? 'nut' : 'fret', x1, y1, x2, y2 });
  }
  // Strings
  for (const s of STRINGS) {
    const [x1, y1] = pt(s, 0);
    const [x2, y2] = pt(s, frets);
    shapes.push({ type: 'line', role: 'string', x1, y1, x2, y2 });
  }

  if (base > 1) {
    const [x, y] = pt(0, 0.5);
    shapes.push(
      vertical
        ? {
            type: 'text',
            role: 'baseFret',
            x: x + (mirror ? 4 : -4),
            y: y + 2,
            text: `${base}fr`,
            anchor: mirror ? 'start' : 'end',
          }
        : {
            type: 'text',
            role: 'baseFret',
            x,
            y: originY + 5 * GAP + 9,
            text: `${base}fr`,
            anchor: 'middle',
          },
    );
  }

  const inWindow = (fret: number) => fret >= base && fret < base + frets;
  const fretCenter = (fret: number) => fret - base + 0.5;

  // Barres
  for (const b of voicing.barres) {
    if (!inWindow(b.fret)) continue;
    const lo = Math.min(b.firstString, b.lastString);
    const hi = Math.max(b.firstString, b.lastString);
    const [ax, ay] = pt(lo, fretCenter(b.fret));
    const [bx, by] = pt(hi, fretCenter(b.fret));
    const x = Math.min(ax, bx) - DOT_R;
    const y = Math.min(ay, by) - DOT_R;
    shapes.push({
      type: 'barre',
      x,
      y,
      width: Math.abs(bx - ax) + 2 * DOT_R,
      height: Math.abs(by - ay) + 2 * DOT_R,
      rx: DOT_R,
      label: opts.showFingers ? fingerLabel(b.finger) : null,
      labelX: (ax + bx) / 2,
      labelY: (ay + by) / 2,
    });
  }

  const coveredByBarre = (s: StringIndex, fret: number) =>
    voicing.barres.some(
      (b) =>
        b.fret === fret &&
        s >= Math.min(b.firstString, b.lastString) &&
        s <= Math.max(b.firstString, b.lastString),
    );

  // Dots and o/x markers
  voicing.strings.forEach((st, i) => {
    const s = i as StringIndex;
    if (st.kind === 'fretted') {
      if (!inWindow(st.fret)) return;
      const isRoot = roots.has(s);
      if (coveredByBarre(s, st.fret) && !isRoot) return;
      const [cx, cy] = pt(s, fretCenter(st.fret));
      shapes.push({
        type: 'dot',
        cx,
        cy,
        r: DOT_R,
        label: opts.showFingers && !coveredByBarre(s, st.fret) ? fingerLabel(st.finger) : null,
        string: s,
        fret: st.fret,
        root: isRoot,
      });
    } else {
      const [cx, cy] = pt(s, 0);
      const offset = MARKER_AREA / 2;
      const markerPos: [number, number] = vertical
        ? [cx, cy - offset]
        : [cx + (mirror ? offset : -offset), cy];
      shapes.push({
        type: 'marker',
        kind: st.kind,
        cx: markerPos[0],
        cy: markerPos[1],
        size: 2.6,
        string: s,
        root: roots.has(s),
      });
    }
  });

  // Highlights (rings)
  for (const h of opts.highlight ?? []) {
    if (h.fret === 0 || !inWindow(h.fret)) continue;
    const [cx, cy] = pt(h.string, fretCenter(h.fret));
    shapes.push({ type: 'ring', cx, cy, r: DOT_R + 1.6 });
  }

  // String labels (note names)
  if (opts.stringLabels) {
    opts.stringLabels.forEach((text, i) => {
      if (!text) return;
      const [x, y] = pt(i, frets);
      shapes.push(
        vertical
          ? { type: 'text', role: 'stringLabel', x, y: y + 7.5, text, anchor: 'middle' }
          : {
              type: 'text',
              role: 'stringLabel',
              x: originX - MARKER_AREA - 1,
              y: pt(i, 0)[1] + 2,
              text,
              anchor: 'end',
            },
      );
    });
  }

  // Hit areas for the editor
  if (opts.interactive) {
    for (const s of STRINGS) {
      for (let r = 0; r < frets; r++) {
        const [cx, cy] = pt(s, r + 0.5);
        shapes.push({
          type: 'hit',
          kind: 'fret',
          string: s,
          fret: base + r,
          x: cx - (vertical ? GAP : FRET_GAP) / 2,
          y: cy - (vertical ? FRET_GAP : GAP) / 2,
          width: vertical ? GAP : FRET_GAP,
          height: vertical ? FRET_GAP : GAP,
        });
      }
      const [hx, hy] = pt(s, 0);
      shapes.push(
        vertical
          ? {
              type: 'hit',
              kind: 'header',
              string: s,
              x: hx - GAP / 2,
              y: hy - MARKER_AREA,
              width: GAP,
              height: MARKER_AREA,
            }
          : {
              type: 'hit',
              kind: 'header',
              string: s,
              x: mirror ? hx : hx - MARKER_AREA,
              y: hy - GAP / 2,
              width: MARKER_AREA,
              height: GAP,
            },
      );
    }
  }

  // Keyboard cursor: the cell of a string at a fret, or the o/x area above the nut.
  if (opts.cursor) {
    const { string: cs, fret: cf } = opts.cursor;
    if (cf === 0) {
      const [hx, hy] = pt(cs, 0);
      shapes.push(
        vertical
          ? {
              type: 'cursor',
              x: hx - GAP / 2,
              y: hy - MARKER_AREA,
              width: GAP,
              height: MARKER_AREA,
            }
          : {
              type: 'cursor',
              x: mirror ? hx : hx - MARKER_AREA,
              y: hy - GAP / 2,
              width: MARKER_AREA,
              height: GAP,
            },
      );
    } else if (inWindow(cf)) {
      const [cx, cy] = pt(cs, fretCenter(cf));
      const w = vertical ? GAP : FRET_GAP;
      const h = vertical ? FRET_GAP : GAP;
      shapes.push({ type: 'cursor', x: cx - w / 2, y: cy - h / 2, width: w, height: h });
    }
  }

  return { width, height, shapes };
}
