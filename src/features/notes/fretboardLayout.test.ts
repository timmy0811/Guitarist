import { describe, expect, it } from 'vitest';
import { formatPitchClass } from '@/theory/notes';
import { pitchClassAt } from '@/theory/fretboard';
import { fretboardGeometry, quickSelectPositions } from './fretboardLayout';

describe('fretboardGeometry', () => {
  it('has 6 strings, a nut, inlays and all positions', () => {
    const g = fretboardGeometry({ maxFret: 15 });
    expect(g.strings).toHaveLength(6);
    expect(g.frets.filter((f) => f.nut)).toHaveLength(1);
    expect(g.frets).toHaveLength(16);
    expect(g.inlays).toHaveLength(7); // 3 5 7 9 15 + double at 12
    expect(g.positions).toHaveLength(6 * 16);
  });

  it('horizontal: high E on top, frets increase to the right; mirror flips', () => {
    const g = fretboardGeometry();
    expect(g.point({ string: 5, fret: 1 })[1]).toBeLessThan(g.point({ string: 0, fret: 1 })[1]);
    expect(g.point({ string: 0, fret: 5 })[0]).toBeGreaterThan(g.point({ string: 0, fret: 1 })[0]);
    expect(g.point({ string: 0, fret: 0 })[0]).toBeLessThan(g.point({ string: 0, fret: 1 })[0]);
    const m = fretboardGeometry({ mirror: true });
    expect(m.point({ string: 0, fret: 5 })[0]).toBeLessThan(m.point({ string: 0, fret: 1 })[0]);
  });

  it('vertical: low E left, frets go down; mirror flips strings', () => {
    const g = fretboardGeometry({ orientation: 'vertical' });
    expect(g.height).toBeGreaterThan(g.width);
    expect(g.point({ string: 0, fret: 1 })[0]).toBeLessThan(g.point({ string: 5, fret: 1 })[0]);
    expect(g.point({ string: 0, fret: 5 })[1]).toBeGreaterThan(g.point({ string: 0, fret: 1 })[1]);
    const m = fretboardGeometry({ orientation: 'vertical', mirror: true });
    expect(m.point({ string: 0, fret: 1 })[0]).toBeGreaterThan(m.point({ string: 5, fret: 1 })[0]);
    expect(m.fretLabels.length).toBeGreaterThan(0);
  });

  it('supports a window without the open strings', () => {
    const g = fretboardGeometry({ minFret: 5, maxFret: 9 });
    expect(g.frets.some((f) => f.nut)).toBe(false);
    expect(g.positions).toHaveLength(30);
    expect(g.inlays).toHaveLength(3);
  });
});

describe('quickSelectPositions', () => {
  it('selects natural notes on string 6, frets 0–12', () => {
    const ps = quickSelectPositions({ strings: [0], fromFret: 0, toFret: 12, naturalOnly: true });
    expect(ps.map((p) => formatPitchClass(pitchClassAt(p.string, p.fret))).join(' ')).toBe(
      'E F G A B C D E',
    );
    expect(ps.map((p) => p.fret)).toEqual([0, 1, 3, 5, 7, 8, 10, 12]);
  });

  it('selects all notes in a range on several strings, reversed bounds', () => {
    expect(
      quickSelectPositions({ strings: [0, 1], fromFret: 3, toFret: 0, naturalOnly: false }),
    ).toHaveLength(8);
  });
});
