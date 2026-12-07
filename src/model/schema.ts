import { z } from 'zod';
import type {
  AppDocument,
  AppSettings,
  Chord,
  ChordGroup,
  MyChordEntry,
  NotePosition,
  PracticeSet,
  PracticeSettings,
  Song,
  Voicing,
} from './types';

const pitchClass = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
  z.literal(6),
  z.literal(7),
  z.literal(8),
  z.literal(9),
  z.literal(10),
  z.literal(11),
]);
const stringIndex = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);
const finger = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal('T'),
  z.null(),
]);
const fret = z.number().int().min(0).max(24);

export const ChordTypeSchema = z.enum([
  'maj',
  'min',
  '7',
  'maj7',
  'm7',
  'sus2',
  'sus4',
  '7sus4',
  'add9',
  '6',
  'm6',
  '9',
  'dim',
  'aug',
  '5',
  'other',
]);

const stringState = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('muted') }),
  z.object({ kind: z.literal('open') }),
  z.object({ kind: z.literal('fretted'), fret: fret.min(1), finger }),
]);

export const VoicingSchema: z.ZodType<Voicing> = z.object({
  id: z.string().min(1),
  strings: z.tuple([stringState, stringState, stringState, stringState, stringState, stringState]),
  barres: z.array(
    z.object({ fret: fret.min(1), finger, firstString: stringIndex, lastString: stringIndex }),
  ),
  baseFret: z.number().int().min(1).max(24),
});

export const ChordSchema: z.ZodType<Chord> = z
  .object({
    id: z.string().min(1),
    source: z.enum(['library', 'own']),
    title: z.string(),
    root: pitchClass,
    type: ChordTypeSchema,
    tuning: z.array(z.number().int()).length(6),
    voicings: z.array(VoicingSchema).min(1),
    defaultVoicingId: z.string(),
    notes: z.string().optional(),
    difficulty: z
      .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)])
      .optional(),
    tags: z.array(z.string()).optional(),
    origin: z.string().optional(),
    beginner: z.boolean().optional(),
    beginnerOrder: z.number().optional(),
    createdAt: z.string(),
    updatedAt: z.string().optional(),
  })
  .refine((c) => c.voicings.some((v) => v.id === c.defaultVoicingId), {
    message: 'defaultVoicingId must refer to one of the voicings',
    path: ['defaultVoicingId'],
  });

const learningStatus = z.enum(['learning', 'comfortable', 'mastered']);

export const MyChordEntrySchema: z.ZodType<MyChordEntry> = z.object({
  chordId: z.string(),
  voicingId: z.string().optional(),
  status: learningStatus,
  learnedAt: z.string(),
});

export const ChordGroupSchema: z.ZodType<ChordGroup> = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  chordIds: z.array(z.string()),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export const NotePositionSchema: z.ZodType<NotePosition> = z.object({
  string: stringIndex,
  fret: fret,
});

const noteType = z.enum(['findNote', 'noteOnString', 'namePosition']);
const orderMode = z.enum(['inOrder', 'random', 'shuffle']);

export const PracticeSettingsSchema: z.ZodType<PracticeSettings> = z.object({
  metronomeOn: z.boolean(),
  bpm: z.number().min(30).max(240),
  timeSignature: z.enum(['2/4', '3/4', '4/4', '6/8']),
  accentFirstBeat: z.boolean(),
  sound: z.enum(['click', 'wood', 'beep']),
  volume: z.number().min(0).max(1),
  changeEvery: z.object({
    amount: z.number().int().min(1).max(64),
    unit: z.enum(['beats', 'bars']),
  }),
  advance: z.enum(['auto', 'manual']),
  countIn: z.boolean(),
  showNext: z.boolean(),
  hideCurrentDiagram: z.boolean(),
  hideNextDiagram: z.boolean(),
  revealOnTap: z.boolean(),
  revealAutomatically: z.boolean(),
  sessionLength: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('unlimited') }),
    z.object({ kind: z.literal('minutes'), value: z.number().int().min(1) }),
    z.object({ kind: z.literal('items'), value: z.number().int().min(1) }),
  ]),
  capo: z.number().int().min(0).max(12),
  substitutionMode: z.boolean(),
  tempoTrainer: z.object({
    enabled: z.boolean(),
    step: z.number().int().min(1).max(40),
    every: z.number().int().min(1).max(64),
    unit: z.enum(['bars', 'rounds']),
    targetBpm: z.number().min(30).max(240),
  }),
  changeWarning: z.boolean(),
  chordSoundOnChange: z.boolean(),
  noteSoundOnReveal: z.boolean(),
  selfCheck: z.boolean(),
  strumPattern: z.string().max(64),
});

const setBase = {
  id: z.string(),
  title: z.string(),
  orderMode,
  settings: PracticeSettingsSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
};

export const PracticeSetSchema: z.ZodType<PracticeSet> = z.discriminatedUnion('kind', [
  z.object({
    ...setBase,
    kind: z.literal('chords'),
    items: z.array(
      z.object({
        id: z.string(),
        chordId: z.string(),
        durationBars: z.number().int().min(1).optional(),
      }),
    ),
  }),
  z.object({
    ...setBase,
    kind: z.literal('notes'),
    noteType,
    items: z.array(
      z.object({
        id: z.string(),
        position: NotePositionSchema.optional(),
        pitchClass: pitchClass.optional(),
      }),
    ),
  }),
]);

export const SongSchema: z.ZodType<Song> = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string(),
  chordIds: z.array(z.string()),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});

export const AppSettingsSchema: z.ZodType<AppSettings> = z.object({
  theme: z.enum(['system', 'light', 'dark']),
  leftHanded: z.boolean(),
  diagramOrientation: z.enum(['vertical', 'horizontal']),
  showFingerNumbers: z.boolean(),
  showNoteNames: z.boolean(),
  highlightRoot: z.boolean(),
  visibleFrets: z.number().int().min(4).max(6),
  dailyGoalMinutes: z.number().int().min(0).max(600),
  backupReminderDays: z.number().int().min(0).max(365),
  chordSound: z.boolean(),
  defaultPractice: PracticeSettingsSchema,
  allChordsPractice: z.intersection(
    PracticeSettingsSchema,
    z.object({ statusFilter: z.array(learningStatus) }),
  ),
  allNotesPractice: z.intersection(PracticeSettingsSchema, z.object({ noteType })),
  myChordsView: z.object({
    mode: z.enum(['grid', 'compact', 'date']),
    hideEmptyRows: z.boolean(),
    hideEmptyColumns: z.boolean(),
    statusFilter: z.array(learningStatus),
  }),
});

export const AppDocumentSchema: z.ZodType<AppDocument> = z.object({
  schemaVersion: z.number().int().min(1),
  revision: z.number().int().min(0),
  updatedAt: z.string(),
  ownChords: z.array(ChordSchema),
  myChords: z.array(MyChordEntrySchema),
  groups: z.array(ChordGroupSchema),
  knownNotes: z.object({ positions: z.array(NotePositionSchema) }),
  practiceSets: z.array(PracticeSetSchema),
  songs: z.array(SongSchema),
  practiceLog: z.array(
    z.object({
      id: z.string(),
      startedAt: z.string(),
      durationSec: z.number().min(0),
      setId: z.string(),
      bpm: z.number(),
      changes: z.number().int().min(0),
      rating: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
      chordIds: z.array(z.string()).optional(),
      title: z.string().optional(),
    }),
  ),
  oneMinuteResults: z.array(
    z.object({
      id: z.string(),
      chordA: z.string(),
      chordB: z.string(),
      date: z.string(),
      count: z.number().int().min(0),
    }),
  ),
  noteStats: z.record(
    z.string(),
    z.object({ got: z.number().int().min(0), missed: z.number().int().min(0), lastAt: z.string() }),
  ),
  settings: AppSettingsSchema,
});

/** Human-readable list of validation problems, e.g. "ownChords.0.title: Invalid input". */
export function formatZodError(error: z.ZodError): string[] {
  return error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`);
}
