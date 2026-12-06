// Generates tests/fixtures/small.json and large.json (200 chords, 50 sets, 100 songs) for tests and the P18.2 performance check.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const lib = JSON.parse(
  readFileSync(new URL('../src/data/library-chords.json', import.meta.url), 'utf8'),
);
const now = '2026-12-06T12:00:00.000Z';
const defaultPractice = {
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
};

function doc({ ownCount, setCount, songCount }) {
  const ownChords = Array.from({ length: ownCount }, (_, i) => {
    const src = lib[i % lib.length];
    return {
      ...structuredClone(src),
      id: `own:seed-${i}`,
      source: 'own',
      title: `${src.title} v${Math.floor(i / lib.length) + 1}`,
      beginner: undefined,
      beginnerOrder: undefined,
      createdAt: now,
      updatedAt: now,
    };
  });
  const allIds = [...lib.map((c) => c.id), ...ownChords.map((c) => c.id)];
  return {
    schemaVersion: 1,
    revision: 1,
    updatedAt: now,
    ownChords,
    myChords: allIds
      .slice(0, lib.length + ownCount)
      .map((chordId, i) => ({
        chordId,
        status: ['learning', 'comfortable', 'mastered'][i % 3],
        learnedAt: now,
      })),
    groups: [{ id: 'g1', name: 'C family', chordIds: ['lib:C-maj', 'lib:C-maj7', 'lib:C-add9'] }],
    knownNotes: { positions: [0, 1, 3, 5, 7, 8, 10, 12].map((fret) => ({ string: 0, fret })) },
    practiceSets: Array.from({ length: setCount }, (_, i) => ({
      id: `set-${i}`,
      kind: 'chords',
      title: `Set ${i + 1}`,
      orderMode: ['inOrder', 'random', 'shuffle'][i % 3],
      items: Array.from({ length: 8 }, (_, j) => ({
        id: `set-${i}-${j}`,
        chordId: allIds[(i * 7 + j) % allIds.length],
      })),
      settings: defaultPractice,
      createdAt: now,
      updatedAt: now,
    })),
    songs: Array.from({ length: songCount }, (_, i) => ({
      id: `song-${i}`,
      title: `Song ${String(i + 1).padStart(3, '0')}`,
      url: `https://example.com/song/${i + 1}`,
      chordIds: allIds.slice(i % 40, (i % 40) + 4),
      createdAt: now,
      updatedAt: now,
    })),
    practiceLog: [],
    oneMinuteResults: [],
    settings: {
      theme: 'system',
      leftHanded: false,
      diagramOrientation: 'vertical',
      showFingerNumbers: true,
      defaultPractice,
      allChordsPractice: { ...defaultPractice, statusFilter: [] },
      allNotesPractice: {
        ...defaultPractice,
        noteType: 'findNote',
        hideCurrentDiagram: true,
        hideNextDiagram: true,
        showNext: false,
        revealAutomatically: true,
        changeEvery: { amount: 2, unit: 'bars' },
      },
      myChordsView: { mode: 'grid', hideEmptyRows: true, hideEmptyColumns: true },
    },
  };
}

const dir = new URL('../tests/fixtures/', import.meta.url);
mkdirSync(dir, { recursive: true });
writeFileSync(
  new URL('small.json', dir),
  JSON.stringify(doc({ ownCount: 2, setCount: 2, songCount: 3 }), null, 2) + '\n',
);
writeFileSync(
  new URL('large.json', dir),
  JSON.stringify(doc({ ownCount: 150, setCount: 50, songCount: 100 }), null, 2) + '\n',
);
console.log('fixtures written');
