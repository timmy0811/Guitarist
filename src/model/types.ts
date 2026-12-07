export type PitchClass = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11; // C=0 … B=11
export type StringIndex = 0 | 1 | 2 | 3 | 4 | 5; // 0 = low E (string 6), 5 = high E (string 1)
export type Finger = 1 | 2 | 3 | 4 | 'T' | null;

export type ChordTypeId =
  | 'maj'
  | 'min'
  | '7'
  | 'maj7'
  | 'm7'
  | 'sus2'
  | 'sus4'
  | '7sus4'
  | 'add9'
  | '6'
  | 'm6'
  | '9'
  | 'dim'
  | 'aug'
  | '5'
  | 'other';

export type StringState =
  { kind: 'muted' } | { kind: 'open' } | { kind: 'fretted'; fret: number; finger: Finger }; // fret is absolute (1..24)

export interface Barre {
  fret: number;
  finger: Finger;
  firstString: StringIndex;
  lastString: StringIndex;
}

export type SixStrings = [
  StringState,
  StringState,
  StringState,
  StringState,
  StringState,
  StringState,
];

export interface Voicing {
  id: string;
  strings: SixStrings;
  barres: Barre[];
  baseFret: number; // first fret shown in diagram (1 = nut visible)
}

export interface Chord {
  id: string; // 'lib:<slug>' for library chords, 'own:<uuid>' for user chords
  source: 'library' | 'own';
  title: string;
  root: PitchClass;
  type: ChordTypeId;
  tuning: number[]; // MIDI note numbers of open strings, low→high
  voicings: Voicing[]; // ≥ 1
  defaultVoicingId: string;
  notes?: string;
  difficulty?: 1 | 2 | 3 | 4 | 5;
  tags?: string[];
  origin?: string;
  beginner?: boolean;
  beginnerOrder?: number; // library only
  createdAt: string; // ISO date
  updatedAt?: string;
}

export type LearningStatus = 'learning' | 'comfortable' | 'mastered';
export interface MyChordEntry {
  chordId: string;
  voicingId?: string;
  status: LearningStatus;
  learnedAt: string;
}

export interface ChordGroup {
  id: string;
  name: string;
  description?: string;
  chordIds: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface NotePosition {
  string: StringIndex;
  fret: number; // 0 = open
}
export type NotePracticeType = 'findNote' | 'noteOnString' | 'namePosition'; // D6 A, B, C

export type OrderMode = 'inOrder' | 'random' | 'shuffle';

export type TimeSignature = '2/4' | '3/4' | '4/4' | '6/8';
export type ClickSound = 'click' | 'wood' | 'beep';
export type SessionLength =
  { kind: 'unlimited' } | { kind: 'minutes'; value: number } | { kind: 'items'; value: number };

export interface PracticeSettings {
  metronomeOn: boolean;
  bpm: number;
  timeSignature: TimeSignature;
  accentFirstBeat: boolean;
  sound: ClickSound;
  volume: number; // 0..1
  changeEvery: { amount: number; unit: 'beats' | 'bars' };
  advance: 'auto' | 'manual';
  countIn: boolean;
  showNext: boolean;
  hideCurrentDiagram: boolean;
  hideNextDiagram: boolean;
  revealOnTap: boolean;
  /** Notes only: reveal the answer automatically when half of the item's time is over (FR-NT-07). */
  revealAutomatically: boolean;
  sessionLength: SessionLength;
  capo: number; // 0..12
  substitutionMode: boolean;
  /** FR-PS-13: raise the tempo step by step while practicing. */
  tempoTrainer: TempoTrainer;
  /** FR-PS-14: mark (and sound) the last beat before a change. */
  changeWarning: boolean;
  /** FR-PS-15: strum the new chord when it changes (chord sessions). */
  chordSoundOnChange: boolean;
  /** FR-NT-09: notes only – play the note when the answer is shown. */
  noteSoundOnReveal: boolean;
  /** FR-NT-10: notes only – "Got it" / "Missed" after the answer is shown. */
  selfCheck: boolean;
  /** FR-STR-01: chords only – e.g. "D-DU-UDU" (eighths), '' = none. */
  strumPattern: string;
}

/** FR-NT-10: self-check results for one note (pitch class). */
export interface NoteStat {
  got: number;
  missed: number;
  lastAt: string;
}

export interface TempoTrainer {
  enabled: boolean;
  /** BPM added per step. */
  step: number;
  every: number;
  unit: 'bars' | 'rounds';
  targetBpm: number;
}

export interface ChordSetItem {
  id: string;
  chordId: string;
  durationBars?: number;
}
export interface NoteSetItem {
  id: string;
  position?: NotePosition;
  pitchClass?: PitchClass;
}

interface PracticeSetBase {
  id: string;
  title: string;
  orderMode: OrderMode;
  settings: PracticeSettings;
  createdAt: string;
  updatedAt: string;
}

export interface ChordPracticeSet extends PracticeSetBase {
  kind: 'chords';
  items: ChordSetItem[];
}

export interface NotePracticeSet extends PracticeSetBase {
  kind: 'notes';
  items: NoteSetItem[];
  noteType: NotePracticeType;
}

export type PracticeSet = ChordPracticeSet | NotePracticeSet;

export interface KnownNotes {
  positions: NotePosition[];
}

export interface Song {
  id: string;
  title: string;
  url: string;
  chordIds: string[];
  createdAt: string;
  updatedAt?: string;
}

export interface PracticeLogEntry {
  id: string;
  startedAt: string;
  durationSec: number;
  setId: string; // a set id, or 'all-chords' / 'all-notes'
  bpm: number;
  changes: number;
  rating?: 1 | 2 | 3;
  /** Chords shown in the session (for per-chord stats, FR-ST-02). */
  chordIds?: string[];
  /** Set title at the time (sets can be deleted later). */
  title?: string;
}

export interface OneMinuteResult {
  id: string;
  chordA: string;
  chordB: string;
  date: string;
  count: number;
}

export interface MyChordsView {
  /** 'date': newest learned first (FR-MC-08). */
  mode: 'grid' | 'compact' | 'date';
  hideEmptyRows: boolean;
  hideEmptyColumns: boolean;
  /** Show only these statuses; empty = all (FR-MC-07). */
  statusFilter: LearningStatus[];
}

export interface AppSettings {
  theme: 'system' | 'light' | 'dark';
  leftHanded: boolean;
  diagramOrientation: 'vertical' | 'horizontal';
  showFingerNumbers: boolean;
  /** Sounding note names under the strings (FR-DIA-05). */
  showNoteNames: boolean;
  /** Draw root-note dots as squares in the accent colour (FR-DIA-06). */
  highlightRoot: boolean;
  /** Play the chord when a diagram is clicked (FR-DIA-08, D7). */
  chordSound: boolean;
  /** Frets shown in chord diagrams, 4–6 (FR-ED-09). More are shown if a chord needs them. */
  visibleFrets: number;
  /** FR-ST-05: minutes per day, 0 = no goal. */
  dailyGoalMinutes: number;
  /** FR-GEN-09: remind to export after this many days without a backup, 0 = off. */
  backupReminderDays: number;
  defaultPractice: PracticeSettings;
  allChordsPractice: PracticeSettings & { statusFilter: LearningStatus[] };
  allNotesPractice: PracticeSettings & { noteType: NotePracticeType };
  myChordsView: MyChordsView;
}

export interface AppDocument {
  schemaVersion: number;
  revision: number;
  updatedAt: string;
  ownChords: Chord[]; // library chords are NOT stored
  myChords: MyChordEntry[];
  groups: ChordGroup[];
  knownNotes: KnownNotes;
  practiceSets: PracticeSet[];
  songs: Song[];
  practiceLog: PracticeLogEntry[];
  oneMinuteResults: OneMinuteResult[];
  /** FR-NT-10, keyed by pitch class ("0" = C … "11" = B). */
  noteStats: Record<string, NoteStat>;
  settings: AppSettings;
}
