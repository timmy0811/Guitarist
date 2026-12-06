import { describe, expect, it } from 'vitest';
import type { Voicing } from '@/model/types';
import { voicingFrom } from '@/theory/testVoicing';
import { diagramLayout, GAP, type Shape } from './diagramLayout';

const C = voicingFrom('x32010', '-32-1-');
const F: Voicing = {
  ...voicingFrom('133211', '134211'),
  barres: [{ fret: 1, finger: 1, firstString: 0, lastString: 5 }],
};
const Bm: Voicing = {
  ...voicingFrom('x24432', 'x13421', 2),
  barres: [{ fret: 2, finger: 1, firstString: 1, lastString: 5 }],
};

const of = <T extends Shape['type']>(shapes: Shape[], type: T) =>
  shapes.filter((s): s is Extract<Shape, { type: T }> => s.type === type);

describe('diagramLayout', () => {
  it('draws 6 strings, frets + nut, markers and dots for C', () => {
    const { shapes } = diagramLayout(C, { showFingers: true });
    const lines = of(shapes, 'line');
    expect(lines.filter((l) => l.role === 'string')).toHaveLength(6);
    expect(lines.filter((l) => l.role === 'nut')).toHaveLength(1);
    expect(lines.filter((l) => l.role === 'fret')).toHaveLength(5);
    const markers = of(shapes, 'marker');
    expect(markers.map((m) => m.kind)).toEqual(['muted', 'open', 'open']);
    const dots = of(shapes, 'dot');
    expect(dots.map((d) => [d.string, d.fret, d.label])).toEqual([
      [1, 3, '3'],
      [2, 2, '2'],
      [4, 1, '1'],
    ]);
  });

  it('hides finger numbers when asked', () => {
    expect(
      of(diagramLayout(C, { showFingers: false }).shapes, 'dot').every((d) => d.label === null),
    ).toBe(true);
  });

  it('shows the base fret label instead of the nut', () => {
    const { shapes } = diagramLayout(Bm);
    expect(of(shapes, 'line').some((l) => l.role === 'nut')).toBe(false);
    expect(of(shapes, 'text').find((t) => t.role === 'baseFret')?.text).toBe('2fr');
  });

  it('draws barres and skips dots under them', () => {
    const { shapes } = diagramLayout(F, { showFingers: true });
    const barres = of(shapes, 'barre');
    expect(barres).toHaveLength(1);
    expect(barres[0]!.width).toBeCloseTo(5 * GAP + 7.2);
    expect(barres[0]!.label).toBe('1');
    const dots = of(shapes, 'dot');
    expect(dots.map((d) => d.string)).toEqual([1, 2, 3]); // strings 0, 4, 5 covered at fret 1
  });

  it('mirror swaps string x-positions', () => {
    const normal = of(diagramLayout(C).shapes, 'dot');
    const mirrored = of(diagramLayout(C, { mirror: true }).shapes, 'dot');
    const xNormal = (s: number) => normal.find((d) => d.string === s)!.cx;
    const xMirror = (s: number) => mirrored.find((d) => d.string === s)!.cx;
    expect(xNormal(1)).toBeLessThan(xNormal(4));
    expect(xMirror(1)).toBeGreaterThan(xMirror(4));
    expect(normal.map((d) => d.cy)).toEqual(mirrored.map((d) => d.cy));
  });

  it('horizontal swaps axes (frets along x, high E on top)', () => {
    const h = diagramLayout(C, { orientation: 'horizontal' });
    const dots = of(h.shapes, 'dot');
    const d = (s: number) => dots.find((x) => x.string === s)!;
    expect(d(1).cx).toBeGreaterThan(d(4).cx); // fret 3 right of fret 1
    expect(d(1).cy).toBeGreaterThan(d(4).cy); // string 5 below string 2
    const hm = of(diagramLayout(C, { orientation: 'horizontal', mirror: true }).shapes, 'dot');
    expect(hm.find((x) => x.string === 1)!.cx).toBeLessThan(hm.find((x) => x.string === 4)!.cx);
  });

  it('adds a title, highlights, string labels and root marks', () => {
    const { shapes } = diagramLayout(C, {
      title: 'C',
      highlight: [
        { string: 1, fret: 3 },
        { string: 0, fret: 0 },
      ],
      stringLabels: [null, 'C', 'E', 'G', 'C', 'E'],
      rootStrings: [1, 4],
    });
    expect(of(shapes, 'text').find((t) => t.role === 'title')?.text).toBe('C');
    expect(of(shapes, 'ring')).toHaveLength(1);
    expect(of(shapes, 'text').filter((t) => t.role === 'stringLabel')).toHaveLength(5);
    expect(
      of(shapes, 'dot')
        .filter((d) => d.root)
        .map((d) => d.string),
    ).toEqual([1, 4]);
    const h = diagramLayout(C, {
      orientation: 'horizontal',
      stringLabels: ['E', 'C', 'E', 'G', 'C', 'E'],
    });
    expect(of(h.shapes, 'text').filter((t) => t.role === 'stringLabel')).toHaveLength(6);
  });

  it('adds hit areas when interactive', () => {
    const { shapes } = diagramLayout(Bm, { interactive: true, frets: 5 });
    const hits = of(shapes, 'hit');
    expect(hits.filter((h) => h.kind === 'fret')).toHaveLength(30);
    expect(hits.filter((h) => h.kind === 'header')).toHaveLength(6);
    const frets = hits.flatMap((h) => (h.kind === 'fret' ? [h.fret] : []));
    expect(Math.min(...frets)).toBe(2);
    expect(Math.max(...frets)).toBe(6);
    const hh = of(
      diagramLayout(Bm, { interactive: true, orientation: 'horizontal', mirror: true }).shapes,
      'hit',
    );
    expect(hh).toHaveLength(36);
  });

  it('skips notes outside the visible window', () => {
    const v = voicingFrom('x 3 2 0 1 9');
    expect(of(diagramLayout(v).shapes, 'dot')).toHaveLength(3);
  });
});
