import type { StringIndex } from '@/model/types';
import { shortcutToAction, type EditorAction } from './editorReducer';

/** Keyboard cursor on the editor diagram. `fret` 0 is the o/x row above the nut. */
export interface DiagramCursor {
  string: StringIndex;
  fret: number;
}

export interface CursorFrame {
  orientation: 'vertical' | 'horizontal';
  mirror: boolean;
  baseFret: number;
  frets: number;
}

/** Frets reachable with the cursor: 0 (o/x row) and the visible window. */
function clampFret(fret: number, frame: CursorFrame): number {
  if (fret <= 0) return 0;
  const base = Math.max(1, frame.baseFret);
  if (fret < base) return 0;
  return Math.min(base + frame.frets - 1, fret);
}

/** Steps the fret: from the o/x row down into the window and back. */
function stepFret(fret: number, dir: 1 | -1, frame: CursorFrame): number {
  const base = Math.max(1, frame.baseFret);
  if (dir === 1) return clampFret(fret === 0 ? base : fret + 1, frame);
  return fret <= base ? 0 : fret - 1;
}

const clampString = (s: number) => Math.min(5, Math.max(0, s)) as StringIndex;

/** Keeps the cursor inside the window, e.g. after the base fret changed. */
export function clampCursor(c: DiagramCursor, frame: CursorFrame): DiagramCursor {
  return { string: c.string, fret: clampFret(c.fret, frame) };
}

/**
 * FR-ED-16: arrow keys move the cursor the way it looks on screen.
 * Vertical: ←/→ change the string (low E on the left, mirrored for left-handed), ↑/↓ the fret.
 * Horizontal: ↑/↓ change the string (high E on top), ←/→ the fret (mirrored for left-handed).
 */
export function moveCursor(
  c: DiagramCursor,
  key: string,
  frame: CursorFrame,
): DiagramCursor | null {
  const vertical = frame.orientation === 'vertical';
  const flip = frame.mirror ? -1 : 1;
  let ds = 0;
  let df: 0 | 1 | -1 = 0;
  if (vertical) {
    if (key === 'ArrowLeft') ds = -flip;
    else if (key === 'ArrowRight') ds = flip;
    else if (key === 'ArrowUp') df = -1;
    else if (key === 'ArrowDown') df = 1;
  } else {
    if (key === 'ArrowUp') ds = 1;
    else if (key === 'ArrowDown') ds = -1;
    else if (key === 'ArrowLeft') df = flip === 1 ? -1 : 1;
    else if (key === 'ArrowRight') df = flip === 1 ? 1 : -1;
  }
  if (key === 'Home') return { ...c, fret: 0 };
  if (!ds && !df) return null;
  return {
    string: clampString(c.string + ds),
    fret: df ? stepFret(c.fret, df, frame) : clampFret(c.fret, frame),
  };
}

/** Enter/Space place or remove a dot (or toggle o/x on the top row); 1–4, T, 0, X, O as on string rows. */
export function cursorAction(c: DiagramCursor, key: string): EditorAction | null {
  if (key === 'Enter' || key === ' ') {
    return c.fret === 0
      ? { type: 'toggleStringHeader', string: c.string }
      : { type: 'clickFret', string: c.string, fret: c.fret };
  }
  if (key === 'Delete' || key === 'Backspace')
    return { type: 'setStringState', string: c.string, kind: 'open' };
  return shortcutToAction(key, c.string);
}
