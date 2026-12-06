import type {
  AppDocument,
  Chord,
  ChordPracticeSet,
  LearningStatus,
  NotePosition,
  NotePracticeSet,
  NotePracticeType,
  PitchClass,
  StringIndex,
  Voicing,
} from '@/model/types';
import { comparePositions, pitchClassAt, positionKey } from '@/theory/fretboard';
import { formatPitchClass } from '@/theory/notes';
import { stringNumber } from '@/theory/tuning';

export interface ChordPracticeItem {
  kind: 'chord';
  key: string;
  chord: Chord;
  voicing: Voicing;
  durationBars?: number;
}

export interface NotePracticeItem {
  kind: 'note';
  key: string;
  type: NotePracticeType;
  /** Text shown as the task, e.g. "G", "G on string 5". Empty for namePosition (the position is shown). */
  prompt: string;
  pitchClass: PitchClass;
  string?: StringIndex;
  /** namePosition: the highlighted position. */
  position?: NotePosition;
  /** Fretboard positions revealed as the answer. */
  answerPositions: NotePosition[];
  /** Text answer (note name), revealed for namePosition. */
  answerText: string;
}

export type PracticeItem = ChordPracticeItem | NotePracticeItem;

function voicingOf(chord: Chord, voicingId?: string): Voicing {
  return (
    chord.voicings.find((v) => v.id === (voicingId ?? chord.defaultVoicingId)) ?? chord.voicings[0]!
  );
}

/** (a) All My Chords, optionally filtered by status (empty filter = all). */
export function itemsFromMyChords(
  doc: AppDocument,
  chordMap: Map<string, Chord>,
  statusFilter: LearningStatus[] = [],
): ChordPracticeItem[] {
  return doc.myChords
    .filter((e) => statusFilter.length === 0 || statusFilter.includes(e.status))
    .flatMap((e) => {
      const chord = chordMap.get(e.chordId);
      return chord
        ? [{ kind: 'chord' as const, key: chord.id, chord, voicing: voicingOf(chord, e.voicingId) }]
        : [];
    });
}

/** (b) A chord set; unknown chord ids are skipped. Uses the voicing pinned in My Chords if any. */
export function itemsFromChordSet(
  set: ChordPracticeSet,
  chordMap: Map<string, Chord>,
  doc?: AppDocument,
): ChordPracticeItem[] {
  return set.items.flatMap((item) => {
    const chord = chordMap.get(item.chordId);
    if (!chord) return [];
    const pinned = doc?.myChords.find((e) => e.chordId === chord.id)?.voicingId;
    return [
      {
        kind: 'chord' as const,
        key: item.id,
        chord,
        voicing: voicingOf(chord, pinned),
        durationBars: item.durationBars,
      },
    ];
  });
}

/** Note items for a set of allowed positions (known notes or a note set). */
export function noteItems(
  positions: NotePosition[],
  type: NotePracticeType,
  tuning?: readonly number[],
): NotePracticeItem[] {
  const unique = [...new Map(positions.map((p) => [positionKey(p), p])).values()].sort(
    comparePositions,
  );
  const pcOf = (p: NotePosition) => pitchClassAt(p.string, p.fret, tuning);

  if (type === 'namePosition') {
    return unique.map((p) => {
      const pc = pcOf(p);
      return {
        kind: 'note',
        key: `pos:${positionKey(p)}`,
        type,
        prompt: '',
        pitchClass: pc,
        string: p.string,
        position: p,
        answerPositions: [p],
        answerText: formatPitchClass(pc),
      };
    });
  }

  if (type === 'findNote') {
    const byPc = new Map<PitchClass, NotePosition[]>();
    for (const p of unique) byPc.set(pcOf(p), [...(byPc.get(pcOf(p)) ?? []), p]);
    return [...byPc.entries()]
      .sort(([a], [b]) => a - b)
      .map(([pc, answer]) => ({
        kind: 'note',
        key: `pc:${pc}`,
        type,
        prompt: formatPitchClass(pc),
        pitchClass: pc,
        answerPositions: answer,
        answerText: formatPitchClass(pc),
      }));
  }

  // noteOnString
  const byStringPc = new Map<string, NotePosition[]>();
  for (const p of unique) {
    const k = `${p.string}:${pcOf(p)}`;
    byStringPc.set(k, [...(byStringPc.get(k) ?? []), p]);
  }
  return [...byStringPc.values()].map((answer) => {
    const first = answer[0]!;
    const pc = pcOf(first);
    return {
      kind: 'note',
      key: `str:${first.string}:${pc}`,
      type,
      prompt: `${formatPitchClass(pc)} on string ${stringNumber(first.string)}`,
      pitchClass: pc,
      string: first.string,
      answerPositions: answer,
      answerText: formatPitchClass(pc),
    };
  });
}

/** (c) All known notes. */
export function itemsFromKnownNotes(doc: AppDocument, type: NotePracticeType): NotePracticeItem[] {
  return noteItems(doc.knownNotes.positions, type);
}

/** (d) A note set: its picked positions define the range. Pitch-class-only items use the known notes. */
export function itemsFromNoteSet(set: NotePracticeSet, doc: AppDocument): NotePracticeItem[] {
  const positions: NotePosition[] = [];
  for (const item of set.items) {
    if (item.position) positions.push(item.position);
    else if (item.pitchClass !== undefined) {
      positions.push(
        ...doc.knownNotes.positions.filter(
          (p) => pitchClassAt(p.string, p.fret) === item.pitchClass,
        ),
      );
    }
  }
  return noteItems(positions, set.noteType);
}
