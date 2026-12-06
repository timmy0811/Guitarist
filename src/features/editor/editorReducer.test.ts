import { describe, expect, it } from 'vitest';
import { voicingToText } from '@/theory/voicing';
import { voicingFrom } from '@/theory/testVoicing';
import { testChord } from '@/store/testChords';
import {
  createEditorState,
  editorReducer,
  editorToChordFields,
  shortcutToAction,
  type EditorAction,
  type EditorState,
} from './editorReducer';

const run = (state: EditorState, ...actions: EditorAction[]) =>
  actions.reduce(editorReducer, state);
const text = (s: EditorState) => voicingToText(s.voicing);

describe('editorReducer', () => {
  it('starts with all strings open', () => {
    expect(text(createEditorState())).toBe('0 0 0 0 0 0');
  });

  it('suggests root/type from the title until set manually', () => {
    let s = run(createEditorState(), { type: 'setTitle', title: 'F#m7' });
    expect([s.root, s.type]).toEqual([6, 'm7']);
    s = run(s, { type: 'setTitle', title: 'My weird G' });
    expect([s.root, s.type]).toEqual([6, 'm7']); // unparseable keeps values
    s = run(s, { type: 'setRoot', root: 2 }, { type: 'setTitle', title: 'Am' });
    expect([s.root, s.type]).toEqual([2, 'min']);
    s = run(s, { type: 'setType', chordType: '7' }, { type: 'setTitle', title: 'Cmaj7' });
    expect([s.root, s.type, s.title]).toEqual([2, '7', 'Cmaj7']);
  });

  it('places, moves and removes dots', () => {
    let s = run(createEditorState(), { type: 'clickFret', string: 1, fret: 3 });
    expect(text(s)).toBe('0 3 0 0 0 0');
    s = run(
      s,
      { type: 'setFinger', string: 1, finger: 3 },
      { type: 'clickFret', string: 1, fret: 2 },
    );
    expect(s.voicing.strings[1]).toEqual({ kind: 'fretted', fret: 2, finger: 3 });
    s = run(s, { type: 'clickFret', string: 1, fret: 2 });
    expect(s.voicing.strings[1]).toEqual({ kind: 'open' });
  });

  it('toggles string headers: fretted → open → muted → open', () => {
    let s = run(createEditorState(), { type: 'clickFret', string: 0, fret: 1 });
    s = run(s, { type: 'toggleStringHeader', string: 0 });
    expect(s.voicing.strings[0]).toEqual({ kind: 'open' });
    s = run(s, { type: 'toggleStringHeader', string: 0 });
    expect(s.voicing.strings[0]).toEqual({ kind: 'muted' });
    s = run(s, { type: 'toggleStringHeader', string: 0 });
    expect(s.voicing.strings[0]).toEqual({ kind: 'open' });
  });

  it('sets string state and fret from the form', () => {
    let s = run(createEditorState(), { type: 'setStringState', string: 2, kind: 'fretted' });
    expect(s.voicing.strings[2]).toEqual({ kind: 'fretted', fret: 1, finger: null });
    expect(run(s, { type: 'setStringState', string: 2, kind: 'fretted' })).toBe(s);
    s = run(s, { type: 'setStringState', string: 2, kind: 'muted' });
    expect(s.voicing.strings[2]).toEqual({ kind: 'muted' });
    s = run(
      s,
      { type: 'setStringFret', string: 2, fret: 4 },
      { type: 'setStringFret', string: 2, fret: 0 },
    );
    expect(s.voicing.strings[2]).toEqual({ kind: 'open' });
  });

  it('auto-shifts the base fret when a dot is outside the window', () => {
    let s = run(createEditorState(), { type: 'setStringFret', string: 1, fret: 7 });
    expect(s.voicing.baseFret).toBe(3);
    s = run(s, { type: 'setStringFret', string: 2, fret: 5 });
    expect(s.voicing.baseFret).toBe(3);
    s = run(s, { type: 'setStringFret', string: 3, fret: 2 }); // 2..7 doesn't fit → new note wins
    expect(s.voicing.baseFret).toBe(2);
    let t = run(
      createEditorState(),
      { type: 'setStringFret', string: 1, fret: 7 },
      { type: 'setStringFret', string: 2, fret: 4 },
    );
    expect(t.voicing.baseFret).toBe(3); // 4 is inside 3..7
    t = run(
      t,
      { type: 'setStringFret', string: 1, fret: 3 },
      { type: 'setStringFret', string: 3, fret: 1 },
    );
    expect(t.voicing.baseFret).toBe(1); // 1..4 fit with the nut
    s = run(s, { type: 'clickFret', string: 4, fret: 12 });
    expect(s.voicing.baseFret).toBe(8);
    s = run(s, { type: 'setBaseFret', baseFret: 99 });
    expect(s.voicing.baseFret).toBe(15);
    s = run(s, { type: 'setBaseFret', baseFret: 0 });
    expect(s.voicing.baseFret).toBe(1);
  });

  it('ignores finger changes on unfretted strings', () => {
    const s = createEditorState();
    expect(run(s, { type: 'setFinger', string: 0, finger: 1 })).toBe(s);
  });

  it('adds, updates and removes barres, covering strings', () => {
    let s = run(
      createEditorState(),
      { type: 'clickFret', string: 1, fret: 3 },
      { type: 'addBarre' },
    );
    expect(s.voicing.barres).toEqual([{ fret: 3, finger: 1, firstString: 0, lastString: 5 }]);
    expect(text(s)).toBe('3 3 3 3 3 3');
    s = run(s, {
      type: 'updateBarre',
      index: 0,
      patch: { fret: 1, firstString: 5, lastString: 4 },
    });
    expect(s.voicing.barres[0]).toMatchObject({ fret: 1, firstString: 5, lastString: 4 });
    expect(s.voicing.baseFret).toBe(1);
    s = run(s, { type: 'updateBarre', index: 3, patch: { fret: 2 } });
    s = run(s, { type: 'removeBarre', index: 0 });
    expect(s.voicing.barres).toHaveLength(0);
    const empty = run(createEditorState(), { type: 'addBarre' });
    expect(empty.voicing.barres[0]?.fret).toBe(1);
  });

  it('builds an F barre chord', () => {
    const s = run(
      createEditorState(),
      { type: 'setTitle', title: 'F' },
      { type: 'addBarre' },
      { type: 'clickFret', string: 1, fret: 3 },
      { type: 'setFinger', string: 1, finger: 3 },
      { type: 'clickFret', string: 2, fret: 3 },
      { type: 'setFinger', string: 2, finger: 4 },
      { type: 'clickFret', string: 3, fret: 2 },
      { type: 'setFinger', string: 3, finger: 2 },
    );
    expect(text(s)).toBe('1 3 3 2 1 1');
    expect(editorToChordFields(s)).toMatchObject({
      title: 'F',
      root: 5,
      type: 'maj',
      defaultVoicingId: 'v1',
    });
  });

  it('loads an existing chord and resets', () => {
    const c = testChord('own:1', 2, '7sus4', 'D7sus4', 'xx0213');
    const s = createEditorState(c);
    expect(text(s)).toBe('x x 0 2 1 3');
    expect(s.voicing).not.toBe(c.voicings[0]);
    expect(run(s, { type: 'reset', state: createEditorState() }).title).toBe('');
    expect(createEditorState(c, 'missing').voicing.id).toBe('v1');
  });

  it('maps keyboard shortcuts', () => {
    expect(shortcutToAction('3', 1)).toEqual({ type: 'setFinger', string: 1, finger: 3 });
    expect(shortcutToAction('T', 1)).toEqual({ type: 'setFinger', string: 1, finger: 'T' });
    expect(shortcutToAction('0', 1)).toEqual({ type: 'setFinger', string: 1, finger: null });
    expect(shortcutToAction('x', 1)).toEqual({ type: 'setStringState', string: 1, kind: 'muted' });
    expect(shortcutToAction('o', 1)).toEqual({ type: 'setStringState', string: 1, kind: 'open' });
    expect(shortcutToAction('q', 1)).toBeNull();
  });

  it('uses the voicing helper consistently', () => {
    expect(voicingToText(voicingFrom('xx0213'))).toBe('x x 0 2 1 3');
  });
});
