import { describe, expect, it } from 'vitest';
import { cursorAction, moveCursor, type CursorFrame, type DiagramCursor } from './diagramKeys';

const frame: CursorFrame = { orientation: 'vertical', mirror: false, baseFret: 1, frets: 5 };

describe('moveCursor', () => {
  it('moves across strings and frets in a vertical diagram', () => {
    let c: DiagramCursor = { string: 0, fret: 0 };
    c = moveCursor(c, 'ArrowRight', frame)!;
    expect(c).toEqual({ string: 1, fret: 0 });
    c = moveCursor(c, 'ArrowDown', frame)!;
    expect(c).toEqual({ string: 1, fret: 1 });
    for (let i = 0; i < 10; i++) c = moveCursor(c, 'ArrowDown', frame)!;
    expect(c.fret).toBe(5);
    c = moveCursor(c, 'Home', frame)!;
    expect(c.fret).toBe(0);
    expect(moveCursor({ string: 0, fret: 0 }, 'ArrowLeft', frame)).toEqual({ string: 0, fret: 0 });
    expect(moveCursor(c, 'a', frame)).toBeNull();
  });

  it('jumps from the o/x row to the base fret and back', () => {
    const f = { ...frame, baseFret: 5 };
    expect(moveCursor({ string: 2, fret: 0 }, 'ArrowDown', f)).toEqual({ string: 2, fret: 5 });
    expect(moveCursor({ string: 2, fret: 5 }, 'ArrowUp', f)).toEqual({ string: 2, fret: 0 });
  });

  it('follows mirror and horizontal layouts', () => {
    const left = { ...frame, mirror: true };
    expect(moveCursor({ string: 2, fret: 1 }, 'ArrowRight', left)?.string).toBe(1);
    const h = { ...frame, orientation: 'horizontal' as const };
    expect(moveCursor({ string: 2, fret: 1 }, 'ArrowUp', h)?.string).toBe(3);
    expect(moveCursor({ string: 2, fret: 1 }, 'ArrowRight', h)?.fret).toBe(2);
    expect(moveCursor({ string: 2, fret: 2 }, 'ArrowRight', { ...h, mirror: true })?.fret).toBe(1);
  });
});

describe('cursorAction', () => {
  it('maps keys to editor actions', () => {
    expect(cursorAction({ string: 1, fret: 3 }, 'Enter')).toEqual({
      type: 'clickFret',
      string: 1,
      fret: 3,
    });
    expect(cursorAction({ string: 1, fret: 0 }, ' ')).toEqual({
      type: 'toggleStringHeader',
      string: 1,
    });
    expect(cursorAction({ string: 4, fret: 2 }, '2')).toEqual({
      type: 'setFinger',
      string: 4,
      finger: 2,
    });
    expect(cursorAction({ string: 0, fret: 2 }, 'x')).toMatchObject({ kind: 'muted' });
    expect(cursorAction({ string: 0, fret: 2 }, 'q')).toBeNull();
  });
});
