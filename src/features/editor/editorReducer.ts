import type {
  Barre,
  Chord,
  ChordTypeId,
  Finger,
  PitchClass,
  SixStrings,
  StringIndex,
  StringState,
  Voicing,
} from '@/model/types';
import { parseChordTitle } from '@/theory/parseTitle';
import { STANDARD_TUNING } from '@/theory/tuning';

/** Default number of frets in the editor window; the setting (FR-ED-09) can make it 4 or 6. */
export const VISIBLE_FRETS = 5;
export const MAX_FRET = 24;
export const MAX_BASE_FRET = 15;

export interface EditorState {
  title: string;
  root: PitchClass;
  type: ChordTypeId;
  /** True once the user picked root/type by hand; title parsing then stops overwriting them. */
  rootTouched: boolean;
  typeTouched: boolean;
  /** The voicing being edited; always also present (in sync) in `voicings`. */
  voicing: Voicing;
  /** All voicings of the chord (FR-ED-15). */
  voicings: Voicing[];
  defaultVoicingId: string;
  meta: ChordMeta;
  /** Frets in the editor window (FR-ED-09). */
  visibleFrets: number;
}

/** Optional chord fields (FR-ED-14). Tags are edited as comma-separated text. */
export interface ChordMeta {
  notes: string;
  difficulty: number | null;
  tags: string;
  origin: string;
}

const EMPTY_META: ChordMeta = { notes: '', difficulty: null, tags: '', origin: '' };

export type EditorAction =
  | { type: 'setTitle'; title: string }
  | { type: 'setRoot'; root: PitchClass }
  | { type: 'setType'; chordType: ChordTypeId }
  | { type: 'toggleStringHeader'; string: StringIndex }
  | { type: 'clickFret'; string: StringIndex; fret: number }
  | { type: 'setStringState'; string: StringIndex; kind: StringState['kind'] }
  | { type: 'setStringFret'; string: StringIndex; fret: number }
  | { type: 'setFinger'; string: StringIndex; finger: Finger }
  | { type: 'addBarre' }
  | { type: 'updateBarre'; index: number; patch: Partial<Barre> }
  | { type: 'removeBarre'; index: number }
  | { type: 'setBaseFret'; baseFret: number }
  | { type: 'addVoicing' }
  | { type: 'selectVoicing'; id: string }
  | { type: 'removeVoicing'; id: string }
  | { type: 'setDefaultVoicing'; id: string }
  | { type: 'setMeta'; patch: Partial<ChordMeta> }
  | { type: 'reset'; state: EditorState };

const OPEN: StringState = { kind: 'open' };

export function emptyVoicing(): Voicing {
  return {
    id: 'v1',
    strings: [OPEN, OPEN, OPEN, OPEN, OPEN, OPEN],
    barres: [],
    baseFret: 1,
  };
}

export function createEditorState(
  chord?: Chord,
  voicingId?: string,
  visibleFrets = VISIBLE_FRETS,
): EditorState {
  if (!chord) {
    return {
      visibleFrets,
      title: '',
      root: 0,
      type: 'maj',
      rootTouched: false,
      typeTouched: false,
      voicing: emptyVoicing(),
      voicings: [emptyVoicing()],
      defaultVoicingId: 'v1',
      meta: { ...EMPTY_META },
    };
  }
  const voicings = structuredClone(chord.voicings);
  const v = voicings.find((x) => x.id === (voicingId ?? chord.defaultVoicingId)) ?? voicings[0]!;
  return {
    visibleFrets,
    title: chord.title,
    root: chord.root,
    type: chord.type,
    rootTouched: true,
    typeTouched: true,
    voicing: v,
    voicings,
    defaultVoicingId: voicings.some((x) => x.id === chord.defaultVoicingId)
      ? chord.defaultVoicingId
      : voicings[0]!.id,
    meta: {
      notes: chord.notes ?? '',
      difficulty: chord.difficulty ?? null,
      tags: (chord.tags ?? []).join(', '),
      origin: chord.origin ?? '',
    },
  };
}

/** Next free id of the form v<n>. */
export function nextVoicingId(voicings: readonly Voicing[]): string {
  const nums = voicings.map((v) => Number(/^v(\d+)$/.exec(v.id)?.[1] ?? 0));
  return `v${Math.max(0, ...nums) + 1}`;
}

const clampInt = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.round(n)));

function withStrings(v: Voicing, fn: (s: StringState, i: StringIndex) => StringState): Voicing {
  return { ...v, strings: v.strings.map((s, i) => fn(s, i as StringIndex)) as SixStrings };
}

function setString(v: Voicing, string: StringIndex, next: StringState): Voicing {
  return withStrings(v, (s, i) => (i === string ? next : s));
}

/**
 * Shifts the visible window so that `fret` is inside it. If all fretted notes fit into the
 * window they all stay visible (nut shown when possible); otherwise the new note wins.
 */
function ensureVisible(v: Voicing, fret: number, visible: number): Voicing {
  if (fret <= 0 || (fret >= v.baseFret && fret < v.baseFret + visible)) return v;
  const all = [
    ...v.strings.flatMap((s) => (s.kind === 'fretted' ? [s.fret] : [])),
    ...v.barres.map((b) => b.fret),
    fret,
  ];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  let base: number;
  if (hi - lo < visible) base = hi <= visible ? 1 : fret < v.baseFret ? lo : hi - visible + 1;
  else base = fret < v.baseFret ? fret : fret - visible + 1;
  return { ...v, baseFret: clampInt(base, 1, MAX_BASE_FRET) };
}

/** Strings covered by a barre are fretted at least at the barre fret (sound comes from the strings). */
function applyBarreCoverage(v: Voicing, b: Barre): Voicing {
  const lo = Math.min(b.firstString, b.lastString);
  const hi = Math.max(b.firstString, b.lastString);
  return withStrings(v, (s, i) => {
    if (i < lo || i > hi) return s;
    if (s.kind === 'fretted' && s.fret >= b.fret)
      return s.fret === b.fret ? { ...s, finger: b.finger } : s;
    return { kind: 'fretted', fret: b.fret, finger: b.finger };
  });
}

function lowestFret(v: Voicing): number | null {
  const frets = v.strings.flatMap((s) => (s.kind === 'fretted' ? [s.fret] : []));
  return frets.length ? Math.min(...frets) : null;
}

function updateVoicing(state: EditorState, voicing: Voicing): EditorState {
  return {
    ...state,
    voicing,
    voicings: state.voicings.map((x) => (x.id === voicing.id ? voicing : x)),
  };
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  const v = state.voicing;
  switch (action.type) {
    case 'setTitle': {
      const parsed = parseChordTitle(action.title);
      return {
        ...state,
        title: action.title,
        root: parsed && !state.rootTouched ? parsed.root : state.root,
        type: parsed && !state.typeTouched ? parsed.type : state.type,
      };
    }
    case 'setRoot':
      return { ...state, root: action.root, rootTouched: true };
    case 'setType':
      return { ...state, type: action.chordType, typeTouched: true };

    case 'toggleStringHeader': {
      const s = v.strings[action.string];
      // fretted → open → muted → open …
      const next: StringState = s.kind === 'open' ? { kind: 'muted' } : OPEN;
      return updateVoicing(state, setString(v, action.string, next));
    }
    case 'clickFret': {
      const s = v.strings[action.string];
      if (s.kind === 'fretted' && s.fret === action.fret) {
        return updateVoicing(state, setString(v, action.string, OPEN));
      }
      const finger = s.kind === 'fretted' ? s.finger : null;
      const next = setString(v, action.string, { kind: 'fretted', fret: action.fret, finger });
      return updateVoicing(state, ensureVisible(next, action.fret, state.visibleFrets));
    }
    case 'setStringState': {
      const s = v.strings[action.string];
      if (action.kind === s.kind) return state;
      if (action.kind !== 'fretted')
        return updateVoicing(state, setString(v, action.string, { kind: action.kind }));
      return updateVoicing(
        state,
        setString(v, action.string, { kind: 'fretted', fret: v.baseFret, finger: null }),
      );
    }
    case 'setStringFret': {
      const fret = clampInt(action.fret, 0, MAX_FRET);
      if (fret === 0) return updateVoicing(state, setString(v, action.string, OPEN));
      const s = v.strings[action.string];
      const finger = s.kind === 'fretted' ? s.finger : null;
      return updateVoicing(
        state,
        ensureVisible(
          setString(v, action.string, { kind: 'fretted', fret, finger }),
          fret,
          state.visibleFrets,
        ),
      );
    }
    case 'setFinger': {
      const s = v.strings[action.string];
      if (s.kind !== 'fretted') return state;
      return updateVoicing(state, setString(v, action.string, { ...s, finger: action.finger }));
    }
    case 'addBarre': {
      const fret = lowestFret(v) ?? v.baseFret;
      const barre: Barre = { fret, finger: 1, firstString: 0, lastString: 5 };
      return updateVoicing(
        state,
        applyBarreCoverage({ ...v, barres: [...v.barres, barre] }, barre),
      );
    }
    case 'updateBarre': {
      const current = v.barres[action.index];
      if (!current) return state;
      const patch = { ...action.patch };
      if (patch.fret !== undefined) patch.fret = clampInt(patch.fret, 1, MAX_FRET);
      const barre = { ...current, ...patch };
      const barres = v.barres.map((b, i) => (i === action.index ? barre : b));
      return updateVoicing(
        state,
        ensureVisible(applyBarreCoverage({ ...v, barres }, barre), barre.fret, state.visibleFrets),
      );
    }
    case 'removeBarre':
      return updateVoicing(state, { ...v, barres: v.barres.filter((_, i) => i !== action.index) });
    case 'setBaseFret':
      return updateVoicing(state, { ...v, baseFret: clampInt(action.baseFret, 1, MAX_BASE_FRET) });
    case 'addVoicing': {
      const fresh = { ...emptyVoicing(), id: nextVoicingId(state.voicings) };
      return { ...state, voicing: fresh, voicings: [...state.voicings, fresh] };
    }
    case 'selectVoicing': {
      const next = state.voicings.find((x) => x.id === action.id);
      return next ? { ...state, voicing: next } : state;
    }
    case 'removeVoicing': {
      if (state.voicings.length <= 1) return state;
      const voicings = state.voicings.filter((x) => x.id !== action.id);
      if (voicings.length === state.voicings.length) return state;
      const defaultVoicingId =
        state.defaultVoicingId === action.id ? voicings[0]!.id : state.defaultVoicingId;
      const voicing =
        state.voicing.id === action.id
          ? (voicings.find((x) => x.id === defaultVoicingId) ?? voicings[0]!)
          : state.voicing;
      return { ...state, voicings, voicing, defaultVoicingId };
    }
    case 'setDefaultVoicing':
      return state.voicings.some((x) => x.id === action.id)
        ? { ...state, defaultVoicingId: action.id }
        : state;
    case 'setMeta':
      return { ...state, meta: { ...state.meta, ...action.patch } };
    case 'reset':
      return action.state;
  }
}

/** Builds the chord fields to save. Tuning is always standard (FR-ED-18). */
export function editorToChordFields(state: EditorState) {
  const tags = state.meta.tags
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  const notes = state.meta.notes.trim();
  const origin = state.meta.origin.trim();
  const d = state.meta.difficulty;
  return {
    title: state.title.trim(),
    root: state.root,
    type: state.type,
    tuning: [...STANDARD_TUNING],
    voicings: state.voicings,
    defaultVoicingId: state.defaultVoicingId,
    notes: notes || undefined,
    difficulty: d !== null && d >= 1 && d <= 5 ? (d as 1 | 2 | 3 | 4 | 5) : undefined,
    tags: tags.length ? tags : undefined,
    origin: origin || undefined,
  };
}

/** Maps keyboard shortcuts on a string row (1–4, t, 0, x, o). Returns null for other keys. */
export function shortcutToAction(key: string, string: StringIndex): EditorAction | null {
  const k = key.toLowerCase();
  if (['1', '2', '3', '4'].includes(k))
    return { type: 'setFinger', string, finger: Number(k) as Finger };
  if (k === 't') return { type: 'setFinger', string, finger: 'T' };
  if (k === '0') return { type: 'setFinger', string, finger: null };
  if (k === 'x') return { type: 'setStringState', string, kind: 'muted' };
  if (k === 'o') return { type: 'setStringState', string, kind: 'open' };
  return null;
}
