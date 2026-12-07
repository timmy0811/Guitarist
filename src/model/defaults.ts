import { nowIso } from './ids';
import type { AppDocument, AppSettings, PracticeSettings } from './types';

export const CURRENT_SCHEMA_VERSION = 1;

export function defaultPracticeSettings(): PracticeSettings {
  return {
    metronomeOn: true,
    bpm: 60,
    timeSignature: '4/4',
    accentFirstBeat: true,
    sound: 'click',
    volume: 0.8,
    changeEvery: { amount: 1, unit: 'bars' },
    advance: 'auto',
    countIn: true,
    showNext: true,
    hideCurrentDiagram: false,
    hideNextDiagram: false,
    revealOnTap: true,
    revealAutomatically: false,
    sessionLength: { kind: 'unlimited' },
    capo: 0,
    substitutionMode: false,
    tempoTrainer: { enabled: false, step: 5, every: 4, unit: 'bars', targetBpm: 100 },
    changeWarning: false,
    chordSoundOnChange: false,
    noteSoundOnReveal: false,
    selfCheck: false,
    strumPattern: '',
  };
}

export function defaultSettings(): AppSettings {
  return {
    theme: 'system',
    leftHanded: false,
    diagramOrientation: 'vertical',
    showFingerNumbers: true,
    showNoteNames: false,
    highlightRoot: true,
    visibleFrets: 5,
    dailyGoalMinutes: 0,
    backupReminderDays: 30,
    chordSound: true,
    defaultPractice: defaultPracticeSettings(),
    allChordsPractice: { ...defaultPracticeSettings(), statusFilter: [] },
    allNotesPractice: {
      ...defaultPracticeSettings(),
      changeEvery: { amount: 2, unit: 'bars' },
      hideCurrentDiagram: true,
      hideNextDiagram: true,
      showNext: false,
      revealAutomatically: true,
      noteType: 'findNote',
    },
    myChordsView: { mode: 'grid', hideEmptyRows: true, hideEmptyColumns: true, statusFilter: [] },
  };
}

export function createEmptyDocument(): AppDocument {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    revision: 0,
    updatedAt: nowIso(),
    ownChords: [],
    myChords: [],
    groups: [],
    knownNotes: { positions: [] },
    practiceSets: [],
    songs: [],
    practiceLog: [],
    oneMinuteResults: [],
    noteStats: {},
    settings: defaultSettings(),
  };
}
