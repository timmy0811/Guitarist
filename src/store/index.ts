import { create } from 'zustand';
import { createEmptyDocument } from '@/model/defaults';
import { newId, newOwnChordId, nowIso } from '@/model/ids';
import type {
  AppDocument,
  AppSettings,
  Chord,
  ChordGroup,
  ChordPracticeSet,
  LearningStatus,
  MyChordsView,
  NotePosition,
  NotePracticeSet,
  NotePracticeType,
  OneMinuteResult,
  PracticeLogEntry,
  PracticeSet,
  Song,
} from '@/model/types';
import { positionKey } from '@/theory/fretboard';

export type NewSetInput =
  | ({ kind: 'chords' } & Partial<Omit<ChordPracticeSet, 'kind' | 'id'>>)
  | ({ kind: 'notes'; noteType?: NotePracticeType } & Partial<
      Omit<NotePracticeSet, 'kind' | 'id'>
    >);

export interface StoreState {
  doc: AppDocument;
  /** Built-in chords, read-only, loaded from data/library-chords.json. */
  library: Chord[];
  hydrated: boolean;
  /** True after a user change, until the data file has been written (see persistence/sync). */
  dirty: boolean;
  /** Single-slot undo buffer for deletions. */
  undoSnapshot: { doc: AppDocument; label: string } | null;
  actions: StoreActions;
}

export interface StoreActions {
  /** Loads a document (startup, data file, import). Does not bump the revision. */
  replaceDocument: (doc: AppDocument, opts?: { dirty?: boolean }) => void;
  setLibrary: (chords: Chord[]) => void;
  markClean: () => void;
  /** Applies an imported or merged document as a user change (bumps the revision, undoable). */
  applyImportedDocument: (doc: AppDocument) => void;
  undo: () => void;
  resetAll: () => void;

  addOwnChord: (chord: Omit<Chord, 'id' | 'source' | 'createdAt'> & { id?: string }) => string;
  updateOwnChord: (chord: Chord) => void;
  deleteOwnChord: (chordId: string) => void;

  addToMyChords: (chordIds: string[], status?: LearningStatus) => void;
  removeFromMyChords: (chordId: string) => void;
  setMyChordStatus: (chordId: string, status: LearningStatus) => void;
  setMyChordVoicing: (chordId: string, voicingId: string | undefined) => void;
  /** FR-MC-08: edit the date a chord was learned (ISO string). */
  setLearnedAt: (chordId: string, learnedAt: string) => void;

  createGroup: (input: { name: string; description?: string; chordIds?: string[] }) => string;
  updateGroup: (id: string, patch: Partial<Omit<ChordGroup, 'id'>>) => void;
  deleteGroup: (id: string) => void;
  addChordToGroup: (groupId: string, chordId: string) => void;
  removeChordFromGroup: (groupId: string, chordId: string) => void;

  createSet: (input: NewSetInput) => string;
  updateSet: (
    id: string,
    patch:
      | Partial<Omit<ChordPracticeSet, 'id' | 'kind'>>
      | Partial<Omit<NotePracticeSet, 'id' | 'kind'>>,
  ) => void;
  duplicateSet: (id: string) => string | null;
  deleteSet: (id: string) => void;

  addSong: (input: { title: string; url: string; chordIds: string[] }) => string;
  updateSong: (id: string, patch: Partial<Omit<Song, 'id' | 'createdAt'>>) => void;
  deleteSong: (id: string) => void;

  setKnownNotes: (positions: NotePosition[]) => void;
  toggleKnownNote: (position: NotePosition) => void;
  addKnownNotes: (positions: NotePosition[]) => void;

  updateSettings: (patch: Partial<AppSettings>) => void;
  updateMyChordsView: (patch: Partial<MyChordsView>) => void;

  addPracticeLog: (entry: Omit<PracticeLogEntry, 'id'>) => string;
  addOneMinuteResult: (entry: Omit<OneMinuteResult, 'id'>) => string;
  /** FR-NT-10: counts a self-check (or a note recognised by the microphone). */
  recordNoteCheck: (pitchClass: number, got: boolean) => void;
  resetNoteStats: () => void;
}

type Recipe = (doc: AppDocument) => AppDocument;

function dedupePositions(positions: NotePosition[]): NotePosition[] {
  const seen = new Map<string, NotePosition>();
  for (const p of positions) seen.set(positionKey(p), p);
  return [...seen.values()];
}

/** Removes every reference to a chord id from a document (cascade on delete). */
export function removeChordReferences(doc: AppDocument, chordId: string): AppDocument {
  return {
    ...doc,
    myChords: doc.myChords.filter((e) => e.chordId !== chordId),
    groups: doc.groups.map((g) =>
      g.chordIds.includes(chordId)
        ? { ...g, chordIds: g.chordIds.filter((id) => id !== chordId) }
        : g,
    ),
    practiceSets: doc.practiceSets.map((s) =>
      s.kind === 'chords' && s.items.some((i) => i.chordId === chordId)
        ? { ...s, items: s.items.filter((i) => i.chordId !== chordId) }
        : s,
    ),
    songs: doc.songs.map((s) =>
      s.chordIds.includes(chordId)
        ? { ...s, chordIds: s.chordIds.filter((id) => id !== chordId) }
        : s,
    ),
  };
}

export const useStore = create<StoreState>((set, get) => {
  const commit = (recipe: Recipe, undoLabel?: string) => {
    const prev = get().doc;
    const next = recipe(prev);
    if (next === prev) return;
    set({
      doc: { ...next, revision: prev.revision + 1, updatedAt: nowIso() },
      dirty: true,
      ...(undoLabel ? { undoSnapshot: { doc: prev, label: undoLabel } } : {}),
    });
  };

  const actions: StoreActions = {
    replaceDocument: (doc, opts) =>
      set({ doc, dirty: opts?.dirty ?? false, hydrated: true, undoSnapshot: null }),
    setLibrary: (library) => set({ library }),
    markClean: () => set({ dirty: false }),
    applyImportedDocument: (doc) => commit(() => ({ ...doc }), 'Import'),
    undo: () => {
      const snap = get().undoSnapshot;
      if (!snap) return;
      set({ undoSnapshot: null });
      commit(() => ({ ...snap.doc }));
    },
    resetAll: () => commit(() => createEmptyDocument(), 'Reset'),

    addOwnChord: (input) => {
      const id = input.id && input.id.startsWith('own:') ? input.id : newOwnChordId();
      const now = nowIso();
      const chord: Chord = { ...input, id, source: 'own', createdAt: now, updatedAt: now };
      commit((d) => ({ ...d, ownChords: [...d.ownChords, chord] }));
      return id;
    },
    updateOwnChord: (chord) =>
      commit((d) => ({
        ...d,
        ownChords: d.ownChords.map((c) =>
          c.id === chord.id ? { ...chord, updatedAt: nowIso() } : c,
        ),
      })),
    deleteOwnChord: (chordId) =>
      commit((d) => {
        if (!d.ownChords.some((c) => c.id === chordId)) return d;
        return removeChordReferences(
          { ...d, ownChords: d.ownChords.filter((c) => c.id !== chordId) },
          chordId,
        );
      }, 'Chord deleted'),

    addToMyChords: (chordIds, status = 'learning') =>
      commit((d) => {
        const existing = new Set(d.myChords.map((e) => e.chordId));
        const added = [...new Set(chordIds)]
          .filter((id) => !existing.has(id))
          .map((chordId) => ({ chordId, status, learnedAt: nowIso() }));
        return added.length ? { ...d, myChords: [...d.myChords, ...added] } : d;
      }),
    removeFromMyChords: (chordId) =>
      commit(
        (d) => ({ ...d, myChords: d.myChords.filter((e) => e.chordId !== chordId) }),
        'Removed from My Chords',
      ),
    setMyChordStatus: (chordId, status) =>
      commit((d) => ({
        ...d,
        myChords: d.myChords.map((e) => (e.chordId === chordId ? { ...e, status } : e)),
      })),
    setMyChordVoicing: (chordId, voicingId) =>
      commit((d) => ({
        ...d,
        myChords: d.myChords.map((e) => (e.chordId === chordId ? { ...e, voicingId } : e)),
      })),
    setLearnedAt: (chordId, learnedAt) =>
      commit((d) => ({
        ...d,
        myChords: d.myChords.map((e) => (e.chordId === chordId ? { ...e, learnedAt } : e)),
      })),

    createGroup: ({ name, description, chordIds = [] }) => {
      const id = newId();
      const now = nowIso();
      commit((d) => ({
        ...d,
        groups: [
          ...d.groups,
          {
            id,
            name,
            description,
            chordIds: [...new Set(chordIds)],
            createdAt: now,
            updatedAt: now,
          },
        ],
      }));
      return id;
    },
    updateGroup: (id, patch) =>
      commit((d) => ({
        ...d,
        groups: d.groups.map((g) =>
          g.id === id
            ? {
                ...g,
                ...patch,
                chordIds: patch.chordIds ? [...new Set(patch.chordIds)] : g.chordIds,
                updatedAt: nowIso(),
              }
            : g,
        ),
      })),
    deleteGroup: (id) =>
      commit((d) => ({ ...d, groups: d.groups.filter((g) => g.id !== id) }), 'Group deleted'),
    addChordToGroup: (groupId, chordId) =>
      commit((d) => ({
        ...d,
        groups: d.groups.map((g) =>
          g.id === groupId && !g.chordIds.includes(chordId)
            ? { ...g, chordIds: [...g.chordIds, chordId], updatedAt: nowIso() }
            : g,
        ),
      })),
    removeChordFromGroup: (groupId, chordId) =>
      commit((d) => ({
        ...d,
        groups: d.groups.map((g) =>
          g.id === groupId
            ? { ...g, chordIds: g.chordIds.filter((c) => c !== chordId), updatedAt: nowIso() }
            : g,
        ),
      })),

    createSet: (input) => {
      const id = newId();
      const now = nowIso();
      const base = {
        id,
        title: input.title ?? 'New set',
        orderMode: input.orderMode ?? 'inOrder',
        settings: input.settings ?? { ...get().doc.settings.defaultPractice },
        createdAt: now,
        updatedAt: now,
      };
      const newSet: PracticeSet =
        input.kind === 'chords'
          ? { ...base, kind: 'chords', items: input.items ?? [] }
          : {
              ...base,
              kind: 'notes',
              items: input.items ?? [],
              noteType: input.noteType ?? 'findNote',
              settings: input.settings ?? {
                ...get().doc.settings.defaultPractice,
                hideCurrentDiagram: true,
                hideNextDiagram: true,
              },
            };
      commit((d) => ({ ...d, practiceSets: [...d.practiceSets, newSet] }));
      return id;
    },
    updateSet: (id, patch) =>
      commit((d) => ({
        ...d,
        practiceSets: d.practiceSets.map((s) =>
          s.id === id ? ({ ...s, ...patch, updatedAt: nowIso() } as PracticeSet) : s,
        ),
      })),
    duplicateSet: (id) => {
      const src = get().doc.practiceSets.find((s) => s.id === id);
      if (!src) return null;
      const newSetId = newId();
      const now = nowIso();
      const copy = {
        ...structuredClone(src),
        id: newSetId,
        title: `${src.title} (copy)`,
        createdAt: now,
        updatedAt: now,
      } as PracticeSet;
      copy.items = copy.items.map((i) => ({ ...i, id: newId() })) as typeof copy.items;
      commit((d) => ({ ...d, practiceSets: [...d.practiceSets, copy] }));
      return newSetId;
    },
    deleteSet: (id) =>
      commit(
        (d) => ({ ...d, practiceSets: d.practiceSets.filter((s) => s.id !== id) }),
        'Set deleted',
      ),

    addSong: ({ title, url, chordIds }) => {
      const id = newId();
      const now = nowIso();
      commit((d) => ({
        ...d,
        songs: [...d.songs, { id, title, url, chordIds, createdAt: now, updatedAt: now }],
      }));
      return id;
    },
    updateSong: (id, patch) =>
      commit((d) => ({
        ...d,
        songs: d.songs.map((s) => (s.id === id ? { ...s, ...patch, updatedAt: nowIso() } : s)),
      })),
    deleteSong: (id) =>
      commit((d) => ({ ...d, songs: d.songs.filter((s) => s.id !== id) }), 'Song deleted'),

    setKnownNotes: (positions) =>
      commit((d) => ({ ...d, knownNotes: { positions: dedupePositions(positions) } })),
    toggleKnownNote: (position) =>
      commit((d) => {
        const key = positionKey(position);
        const has = d.knownNotes.positions.some((p) => positionKey(p) === key);
        return {
          ...d,
          knownNotes: {
            positions: has
              ? d.knownNotes.positions.filter((p) => positionKey(p) !== key)
              : [...d.knownNotes.positions, position],
          },
        };
      }),
    addKnownNotes: (positions) =>
      commit((d) => ({
        ...d,
        knownNotes: { positions: dedupePositions([...d.knownNotes.positions, ...positions]) },
      })),

    updateSettings: (patch) => commit((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
    updateMyChordsView: (patch) =>
      commit((d) => ({
        ...d,
        settings: { ...d.settings, myChordsView: { ...d.settings.myChordsView, ...patch } },
      })),

    addPracticeLog: (entry) => {
      const id = newId();
      commit((d) => ({ ...d, practiceLog: [...d.practiceLog, { ...entry, id }] }));
      return id;
    },
    addOneMinuteResult: (entry) => {
      const id = newId();
      commit((d) => ({ ...d, oneMinuteResults: [...d.oneMinuteResults, { ...entry, id }] }));
      return id;
    },
    recordNoteCheck: (pitchClass, got) =>
      commit((d) => {
        const key = String(pitchClass);
        const prev = d.noteStats[key] ?? { got: 0, missed: 0, lastAt: '' };
        return {
          ...d,
          noteStats: {
            ...d.noteStats,
            [key]: {
              got: prev.got + (got ? 1 : 0),
              missed: prev.missed + (got ? 0 : 1),
              lastAt: nowIso(),
            },
          },
        };
      }),
    resetNoteStats: () => commit((d) => ({ ...d, noteStats: {} })),
  };

  return {
    doc: createEmptyDocument(),
    library: [],
    hydrated: false,
    dirty: false,
    undoSnapshot: null,
    actions,
  };
});

export const useActions = () => useStore((s) => s.actions);
