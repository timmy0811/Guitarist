import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyDocument } from '@/model/defaults';
import { AppDocumentSchema } from '@/model/schema';
import { useStore } from './index';
import {
  buildChordGrid,
  selectAllChords,
  selectChordById,
  selectGroupsForChord,
  selectIsInMyChords,
  selectMyChordsGrid,
  selectSubstitutes,
} from './selectors';
import { testChord } from './testChords';

const C = testChord('lib:C-maj', 0, 'maj', 'C');
const Cmaj7 = testChord('lib:C-maj7', 0, 'maj7', 'Cmaj7');
const Am = testChord('lib:A-min', 9, 'min', 'Am');
const Em = testChord('lib:E-min', 4, 'min', 'Em');
const LIB = [C, Cmaj7, Am, Em];

const a = () => useStore.getState().actions;
const doc = () => useStore.getState().doc;

beforeEach(() => {
  useStore.setState({ doc: createEmptyDocument(), library: LIB, dirty: false, undoSnapshot: null });
});

function ownInput(title = 'D7sus4') {
  const {
    id: _id,
    source: _s,
    createdAt: _c,
    ...rest
  } = testChord('own:x', 2, '7sus4', title, 'xx0213');
  return rest;
}

describe('store basics', () => {
  it('bumps revision, sets updatedAt and dirty on every change', () => {
    const before = doc().revision;
    a().addToMyChords([C.id]);
    expect(doc().revision).toBe(before + 1);
    expect(useStore.getState().dirty).toBe(true);
    a().markClean();
    expect(useStore.getState().dirty).toBe(false);
  });

  it('does not bump the revision for no-op changes', () => {
    a().addToMyChords([C.id]);
    const rev = doc().revision;
    a().addToMyChords([C.id]);
    expect(doc().revision).toBe(rev);
  });

  it('replaceDocument keeps the revision and clears dirty', () => {
    const d = { ...createEmptyDocument(), revision: 42 };
    a().addToMyChords([C.id]);
    a().replaceDocument(d);
    expect(doc().revision).toBe(42);
    expect(useStore.getState().dirty).toBe(false);
    expect(useStore.getState().hydrated).toBe(true);
  });

  it('keeps the document valid after a series of actions', () => {
    const own = a().addOwnChord(ownInput());
    a().addToMyChords([own, C.id]);
    const g = a().createGroup({ name: 'C family', chordIds: [C.id, Cmaj7.id] });
    a().updateGroup(g, { description: 'Bright' });
    const s = a().createSet({ kind: 'chords', title: 'Grade 1' });
    a().updateSet(s, { items: [{ id: 'i1', chordId: C.id }] });
    a().addSong({ title: 'Song', url: 'https://example.com', chordIds: [C.id] });
    a().toggleKnownNote({ string: 0, fret: 3 });
    a().addPracticeLog({ startedAt: 'x', durationSec: 60, setId: s, bpm: 60, changes: 10 });
    a().addOneMinuteResult({ chordA: C.id, chordB: Am.id, date: 'x', count: 20 });
    expect(AppDocumentSchema.safeParse(doc()).success).toBe(true);
  });
});

describe('own chords', () => {
  it('adds with an own: id, updates and deletes with cascade', () => {
    const id = a().addOwnChord(ownInput());
    expect(id).toMatch(/^own:/);
    expect(doc().ownChords[0]?.source).toBe('own');
    a().updateOwnChord({ ...doc().ownChords[0]!, title: 'Renamed' });
    expect(doc().ownChords[0]?.title).toBe('Renamed');

    a().addToMyChords([id]);
    const g = a().createGroup({ name: 'G', chordIds: [id, C.id] });
    const s = a().createSet({
      kind: 'chords',
      items: [
        { id: 'i1', chordId: id },
        { id: 'i2', chordId: C.id },
      ],
    });
    const song = a().addSong({ title: 'S', url: 'https://x.y', chordIds: [id] });

    a().deleteOwnChord(id);
    expect(doc().ownChords).toHaveLength(0);
    expect(doc().myChords).toHaveLength(0);
    expect(doc().groups.find((x) => x.id === g)?.chordIds).toEqual([C.id]);
    const set = doc().practiceSets.find((x) => x.id === s);
    expect(set?.items).toHaveLength(1);
    expect(doc().songs.find((x) => x.id === song)?.chordIds).toEqual([]);
  });

  it('ignores deleting unknown or library chords', () => {
    const rev = doc().revision;
    a().deleteOwnChord(C.id);
    expect(doc().revision).toBe(rev);
  });

  it('undo restores a deleted chord', () => {
    const id = a().addOwnChord(ownInput());
    a().deleteOwnChord(id);
    expect(useStore.getState().undoSnapshot?.label).toBe('Chord deleted');
    a().undo();
    expect(doc().ownChords.map((c) => c.id)).toEqual([id]);
    expect(useStore.getState().undoSnapshot).toBeNull();
    a().undo(); // no-op
  });
});

describe('my chords', () => {
  it('adds without duplicates, sets status and voicing, removes', () => {
    a().addToMyChords([C.id, C.id, Am.id], 'comfortable');
    expect(doc().myChords.map((e) => e.chordId)).toEqual([C.id, Am.id]);
    expect(doc().myChords[0]?.status).toBe('comfortable');
    a().setMyChordStatus(C.id, 'mastered');
    expect(doc().myChords[0]?.status).toBe('mastered');
    a().setMyChordVoicing(C.id, 'v1');
    expect(doc().myChords[0]?.voicingId).toBe('v1');
    a().removeFromMyChords(C.id);
    expect(selectIsInMyChords(useStore.getState(), C.id)).toBe(false);
    expect(selectIsInMyChords(useStore.getState(), Am.id)).toBe(true);
  });
});

describe('groups', () => {
  it('supports a chord in several groups and membership edits', () => {
    const g1 = a().createGroup({ name: 'C family', chordIds: [C.id, Cmaj7.id, C.id] });
    const g2 = a().createGroup({ name: 'Relative', chordIds: [C.id, Am.id] });
    expect(doc().groups[0]?.chordIds).toEqual([C.id, Cmaj7.id]);
    expect(selectGroupsForChord(useStore.getState(), C.id).map((g) => g.id)).toEqual([g1, g2]);
    expect(selectSubstitutes(useStore.getState(), C.id)).toEqual([Cmaj7.id, Am.id]);
    a().addChordToGroup(g1, Em.id);
    a().addChordToGroup(g1, Em.id);
    expect(doc().groups[0]?.chordIds).toEqual([C.id, Cmaj7.id, Em.id]);
    a().removeChordFromGroup(g1, Cmaj7.id);
    expect(doc().groups[0]?.chordIds).toEqual([C.id, Em.id]);
    a().updateGroup(g1, { name: 'Renamed', chordIds: [Em.id, Em.id] });
    expect(doc().groups[0]).toMatchObject({ name: 'Renamed', chordIds: [Em.id] });
    a().deleteGroup(g2);
    expect(doc().groups).toHaveLength(1);
  });
});

describe('practice sets', () => {
  it('creates chord sets with default practice settings', () => {
    a().updateSettings({ defaultPractice: { ...doc().settings.defaultPractice, bpm: 90 } });
    const id = a().createSet({ kind: 'chords', title: 'Grade 1' });
    const s = doc().practiceSets.find((x) => x.id === id)!;
    expect(s).toMatchObject({ kind: 'chords', title: 'Grade 1', orderMode: 'inOrder', items: [] });
    expect(s.settings.bpm).toBe(90);
  });

  it('creates note sets with hidden answers', () => {
    const id = a().createSet({ kind: 'notes', noteType: 'noteOnString' });
    const s = doc().practiceSets.find((x) => x.id === id)!;
    expect(s.kind).toBe('notes');
    if (s.kind === 'notes') expect(s.noteType).toBe('noteOnString');
    expect(s.settings.hideCurrentDiagram).toBe(true);
  });

  it('updates, duplicates with new item ids, deletes', () => {
    const id = a().createSet({ kind: 'chords', title: 'A', items: [{ id: 'i1', chordId: C.id }] });
    a().updateSet(id, { title: 'B', orderMode: 'shuffle' });
    const copyId = a().duplicateSet(id)!;
    const copy = doc().practiceSets.find((x) => x.id === copyId)!;
    expect(copy.title).toBe('B (copy)');
    expect(copy.orderMode).toBe('shuffle');
    expect(copy.items[0]?.id).not.toBe('i1');
    expect(a().duplicateSet('nope')).toBeNull();
    a().deleteSet(id);
    expect(doc().practiceSets.map((s) => s.id)).toEqual([copyId]);
  });
});

describe('songs', () => {
  it('adds, updates and deletes', () => {
    const id = a().addSong({ title: 'Wonderwall', url: 'https://x.y', chordIds: [C.id] });
    a().updateSong(id, { title: 'Wonderwall (live)' });
    expect(doc().songs[0]?.title).toBe('Wonderwall (live)');
    a().deleteSong(id);
    expect(doc().songs).toHaveLength(0);
  });
});

describe('known notes', () => {
  it('toggles, adds without duplicates and replaces', () => {
    a().toggleKnownNote({ string: 0, fret: 3 });
    a().addKnownNotes([
      { string: 0, fret: 3 },
      { string: 0, fret: 5 },
    ]);
    expect(doc().knownNotes.positions).toHaveLength(2);
    a().toggleKnownNote({ string: 0, fret: 3 });
    expect(doc().knownNotes.positions).toEqual([{ string: 0, fret: 5 }]);
    a().setKnownNotes([
      { string: 1, fret: 0 },
      { string: 1, fret: 0 },
    ]);
    expect(doc().knownNotes.positions).toEqual([{ string: 1, fret: 0 }]);
  });
});

describe('settings, log and reset', () => {
  it('updates settings and the My Chords view', () => {
    a().updateSettings({ theme: 'dark' });
    a().updateMyChordsView({ mode: 'compact' });
    expect(doc().settings.theme).toBe('dark');
    expect(doc().settings.myChordsView).toMatchObject({ mode: 'compact', hideEmptyRows: true });
  });

  it('logs practice and one-minute results', () => {
    a().addPracticeLog({
      startedAt: 'x',
      durationSec: 10,
      setId: 'all-chords',
      bpm: 60,
      changes: 3,
    });
    a().addOneMinuteResult({ chordA: C.id, chordB: Am.id, date: 'x', count: 30 });
    expect(doc().practiceLog).toHaveLength(1);
    expect(doc().oneMinuteResults[0]?.count).toBe(30);
  });

  it('resets everything but keeps an undo snapshot', () => {
    a().addToMyChords([C.id]);
    a().resetAll();
    expect(doc().myChords).toHaveLength(0);
    a().undo();
    expect(doc().myChords).toHaveLength(1);
  });
});

describe('selectors', () => {
  it('combines library and own chords and looks them up', () => {
    const id = a().addOwnChord(ownInput());
    const s = useStore.getState();
    expect(selectAllChords(s).map((c) => c.id)).toEqual([...LIB.map((c) => c.id), id]);
    expect(selectAllChords(s)).toBe(selectAllChords(useStore.getState())); // memoised
    expect(selectChordById(s, Am.id)?.title).toBe('Am');
    expect(selectChordById(s, 'nope')).toBeUndefined();
  });

  it('builds the grid in E-order with both hide flags', () => {
    a().addToMyChords([C.id, Cmaj7.id, Am.id, Em.id, 'lib:unknown']);
    const s = useStore.getState();

    const compact = selectMyChordsGrid(s, { hideEmptyRows: true, hideEmptyColumns: true });
    expect(compact.rows.map((r) => r.root)).toEqual([4, 9, 0]); // E, A, C
    expect(compact.columns).toEqual(['maj', 'min', 'maj7']);
    expect(compact.rows[2]?.cells.map((c) => c.map((x) => x.title))).toEqual([
      ['C'],
      [],
      ['Cmaj7'],
    ]);

    const full = selectMyChordsGrid(s, { hideEmptyRows: false, hideEmptyColumns: false });
    expect(full.rows).toHaveLength(12);
    expect(full.rows[0]?.root).toBe(4);
    expect(full.columns).toHaveLength(16);

    const rowsOnly = selectMyChordsGrid(s, { hideEmptyRows: true, hideEmptyColumns: false });
    expect(rowsOnly.rows).toHaveLength(3);
    expect(rowsOnly.columns).toHaveLength(16);

    const colsOnly = selectMyChordsGrid(s, { hideEmptyRows: false, hideEmptyColumns: true });
    expect(colsOnly.rows).toHaveLength(12);
    expect(colsOnly.columns).toHaveLength(3);
  });

  it('stacks several chords of the same root and type', () => {
    const c2 = testChord('own:c2', 0, 'maj', 'C (barre)');
    const grid = buildChordGrid([C, c2], { hideEmptyRows: true, hideEmptyColumns: true });
    expect(grid.rows[0]?.cells[0]?.map((c) => c.title)).toEqual(['C', 'C (barre)']);
  });
});
