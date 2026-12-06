import type { AppDocument, Chord, ChordGroup, ChordTypeId, PitchClass } from '@/model/types';
import { CHORD_TYPE_IDS, chordTypeIndex } from '@/theory/chordTypes';
import { ROW_ORDER_FROM_E } from '@/theory/notes';
import type { StoreState } from './index';

type ChordsState = Pick<StoreState, 'library'> & { doc: Pick<AppDocument, 'ownChords'> };

let cacheKey: [Chord[], Chord[]] | null = null;
let cacheAll: Chord[] = [];
let cacheMap = new Map<string, Chord>();

function ensureCache(state: ChordsState) {
  if (!cacheKey || cacheKey[0] !== state.library || cacheKey[1] !== state.doc.ownChords) {
    cacheKey = [state.library, state.doc.ownChords];
    cacheAll = [...state.library, ...state.doc.ownChords];
    cacheMap = new Map(cacheAll.map((c) => [c.id, c]));
  }
}

/** Library chords followed by own chords (memoised on both arrays). */
export function selectAllChords(state: ChordsState): Chord[] {
  ensureCache(state);
  return cacheAll;
}

export function selectChordMap(state: ChordsState): Map<string, Chord> {
  ensureCache(state);
  return cacheMap;
}

export function selectChordById(state: ChordsState, id: string): Chord | undefined {
  return selectChordMap(state).get(id);
}

export function selectIsInMyChords(state: Pick<StoreState, 'doc'>, chordId: string): boolean {
  return state.doc.myChords.some((e) => e.chordId === chordId);
}

export function selectGroupsForChord(
  state: Pick<StoreState, 'doc'>,
  chordId: string,
): ChordGroup[] {
  return state.doc.groups.filter((g) => g.chordIds.includes(chordId));
}

/** Other members of all groups the chord belongs to, without duplicates, in group order. */
export function selectSubstitutes(state: Pick<StoreState, 'doc'>, chordId: string): string[] {
  const out: string[] = [];
  for (const g of selectGroupsForChord(state, chordId)) {
    for (const id of g.chordIds) if (id !== chordId && !out.includes(id)) out.push(id);
  }
  return out;
}

export function selectMyChords(state: Pick<StoreState, 'doc' | 'library'>): Chord[] {
  const map = selectChordMap(state);
  const out: Chord[] = [];
  for (const e of state.doc.myChords) {
    const c = map.get(e.chordId);
    if (c) out.push(c);
  }
  return out;
}

export interface GridRow {
  root: PitchClass;
  /** One cell per entry in `columns`; each holds 0..n chords. */
  cells: Chord[][];
}

export interface ChordGrid {
  columns: ChordTypeId[];
  rows: GridRow[];
}

/** Sorts chords by type order, then title. */
export function compareChords(a: Chord, b: Chord): number {
  return chordTypeIndex(a.type) - chordTypeIndex(b.type) || a.title.localeCompare(b.title);
}

/** Pure grid builder: rows in E-order × columns in chord-type order. */
export function buildChordGrid(
  chords: Chord[],
  opts: { hideEmptyRows: boolean; hideEmptyColumns: boolean },
): ChordGrid {
  const used = new Set(chords.map((c) => c.type));
  const columns = opts.hideEmptyColumns
    ? CHORD_TYPE_IDS.filter((t) => used.has(t))
    : [...CHORD_TYPE_IDS];
  const rows: GridRow[] = [];
  for (const root of ROW_ORDER_FROM_E) {
    const inRow = chords.filter((c) => c.root === root);
    if (opts.hideEmptyRows && inRow.length === 0) continue;
    rows.push({
      root,
      cells: columns.map((t) => inRow.filter((c) => c.type === t).sort(compareChords)),
    });
  }
  return { columns, rows };
}

export function selectMyChordsGrid(
  state: Pick<StoreState, 'doc' | 'library'>,
  opts: { hideEmptyRows: boolean; hideEmptyColumns: boolean },
): ChordGrid {
  return buildChordGrid(selectMyChords(state), opts);
}
