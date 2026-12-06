# Guitarist – Implementation Plan

> **For the coding agent.** This plan turns `requirements.md` (v0.2) into ordered, verifiable steps.
> `requirements.md` is the source of truth for *what* to build; this file says *how* and *in which order*.
> Requirement IDs (e.g. `FR-MC-06`) refer to that document.

---

## 0. Rules for working through this plan

1. **Work strictly in order.** Phases build on each other. Within a phase, do the steps in order unless a step says otherwise.
2. **One step = one commit** (or a few small ones). Commit message: `<step id>: <short summary>`, e.g. `P5.2: render barres in ChordDiagram`.
3. **A step is done only when its acceptance criteria are met** and these all pass:
   `npm run lint` · `npm run typecheck` · `npm run test` · `npm run build`.
4. **Do not implement items marked W (Won't)** in `requirements.md`, and don't pull items from a later version into an earlier one.
5. **Don't add dependencies** beyond the ones listed in §2 without a clear reason written in the commit message.
6. **UI style rules in §4 are binding** for every screen. When in doubt: plainer.
7. **Keep logic out of components.** Music theory, practice sequencing, persistence and audio are plain TypeScript modules with unit tests; React components only render and dispatch.
8. **If something in this plan contradicts `requirements.md`, the requirements win.** Note the contradiction in `docs/NOTES.md` and continue.
9. Update `docs/PROGRESS.md` after each step (step id, date, one line). This lets a later session resume.

---

## 1. Decisions taken (summary)

| # | Decision | Consequence for implementation |
|---|----------|-------------------------------|
| D1 | Web app, installable PWA | Vite + React + TypeScript, service worker, static hosting / localhost |
| D2 | Local data **plus a user-chosen data file** (e.g. on a NAS) shared by several devices | IndexedDB as working copy + File System Access API adapter that syncs to one JSON file; export/import as fallback (§3.4) |
| D3 | International note names, sharps (C C♯ D … B) | One formatting function; no naming setting |
| D4 | Grid (rows = roots, columns = chord types) **and** Compact view; hide empty rows **and** hide empty columns; rows start at **E** | Row order `E F F♯ G G♯ A A♯ B C C♯ D D♯` |
| D5 | Groups. Used for: chord details "can be replaced by", practice substitution mode, built-in suggestions | `ChordGroup` entity; suggestions as data file |
| D6 | Note practice types A (find the note), B (note on string), C (name the position) | Generic practice engine with item types |
| D7 | Synthesized guitar sound | Karplus-Strong synthesis in Web Audio, no sample files |
| D8 | Sets can hold any chord; doesn't mark it learned; picker has "Only my chords" filter | Practice sets reference chord ids, independent of My Chords |
| D9 | Left-handed + horizontal orientation as settings | `ChordDiagram` and `Fretboard` support `mirror` and `orientation` from the start |
| D10 | Standard tuning + capo in practice | Tuning stored per chord; capo is a session setting |
| D11 | Curated library, ~40–60 chords | Hand-written JSON, verified by unit test |
| D12 | English only | Plain strings, no i18n framework |
| D13 | Private project | No licence file needed; still only use permissively licensed deps |
| Q1 | Mainly desktop PC, later phone/tablet | Optimise layouts for desktop first; keep everything responsive |
| Q2 | Follows JustinGuitar | Starter pack / "beginner" order follows Justin's Grade 1 chord order (verify order; don't copy course content) |
| Q5 | Metronome stops when app hidden | Pause session on `visibilitychange` |
| Q6 | Learning status set manually only | No auto-promotion logic |

---

## 2. Tech stack

| Concern | Choice | Why |
|---------|--------|-----|
| Language | **TypeScript** (strict) | Catches data-model mistakes early |
| Build / dev server | **Vite** | Fast, simple, static output |
| UI | **React 18** | Most documented, best agent support |
| Routing | **react-router** with a **hash router** | Works on any static host (NAS, localhost) without server config |
| State | **Zustand** | Small, no boilerplate, easy to persist a single document |
| Validation | **zod** | Validates imported/loaded files; schema = documentation |
| Local storage | **idb-keyval** (IndexedDB) | Data is small (one JSON document); a key-value store is enough |
| Drag & drop | **@dnd-kit/core + @dnd-kit/sortable** | Accessible, keyboard support |
| Icons | **lucide-react** | Clean, consistent line icons (ISC licence) |
| Styling | **CSS Modules + CSS custom properties** (design tokens) | Full control over the plain look; no utility-class "default" aesthetic |
| PWA | **vite-plugin-pwa** | Service worker + manifest |
| Unit tests | **Vitest** + **@testing-library/react** + **fake-indexeddb** | Same toolchain as Vite |
| E2E smoke tests | **Playwright** (Chromium only) | Chromium is the target browser (File System Access API) |
| Lint / format | **ESLint** (typescript-eslint, react-hooks) + **Prettier** | |

**Target browser:** Chromium-based desktop browsers (Chrome, Edge, Brave, Vivaldi) – required for the data-file feature (D2). Firefox/Safari must still run the app, with data-file sync replaced by export/import (show one short notice in Settings).

**Running the app:** `npm run dev` during development; `npm run build && npm run preview` for a local production build. `localhost` counts as a secure context, so PWA install and file access work. Hosting on the NAS (for phones later) requires HTTPS – documented in Phase 18, not needed for v1.

---

## 3. Architecture

### 3.1 Folder structure

```
guitarist/
  index.html
  vite.config.ts
  public/                 icons, manifest assets
  src/
    main.tsx
    app/                  App shell, router, navigation, theme provider
    ui/                   Reusable presentational components (Button, Dialog, …) + tokens.css
    theory/               Pure music theory (notes, chord types, tuning, fretboard, parsing)
    model/                Types, zod schemas, defaults, migrations
    store/                Zustand store, actions, selectors
    persistence/          IndexedDB adapter, data-file adapter, sync controller, export/import
    audio/                AudioContext manager, metronome scheduler, guitar synth
    practice/             Practice engine (pure): sequences, session state machine
    data/                 library-chords.json, substitution-groups.json
    features/
      chords/             ChordDiagram, chord detail, My Chords page
      library/            Library page
      editor/             Chord editor
      groups/             Group management
      practice/           Practice pages (sources, set editor, session screen)
      notes/              Fretboard component, My Notes, note practice
      songs/              Songs page
      settings/           Settings page
    dev/                  Dev-only gallery route (not in production build)
  tests/e2e/              Playwright tests
  docs/                   PROGRESS.md, NOTES.md
```

### 3.2 Data model (TypeScript)

All shared data lives in **one document** (`AppDocument`). It's small (hundreds of entries at most), which makes export/import and file sync trivial.

```ts
// model/types.ts
export type PitchClass = 0|1|2|3|4|5|6|7|8|9|10|11;          // C=0 … B=11
export type StringIndex = 0|1|2|3|4|5;                          // 0 = low E (string 6), 5 = high E (string 1)
export type Finger = 1|2|3|4|'T'|null;

export type ChordTypeId =
  | 'maj'|'min'|'7'|'maj7'|'m7'|'sus2'|'sus4'|'7sus4'|'add9'
  | '6'|'m6'|'9'|'dim'|'aug'|'5'|'other';

export type StringState =
  | { kind: 'muted' }
  | { kind: 'open' }
  | { kind: 'fretted'; fret: number; finger: Finger };          // fret is absolute (1..24)

export interface Barre { fret: number; finger: Finger; fromString: StringIndex; toString: StringIndex }

export interface Voicing {
  id: string;
  strings: [StringState, StringState, StringState, StringState, StringState, StringState];
  barres: Barre[];
  baseFret: number;                                             // first fret shown in diagram (1 = nut visible)
}

export interface Chord {
  id: string;                     // 'lib:<slug>' for library chords, 'own:<uuid>' for user chords
  source: 'library' | 'own';
  title: string;
  root: PitchClass;
  type: ChordTypeId;
  tuning: number[];               // MIDI note numbers of open strings, low→high; standard = [40,45,50,55,59,64]
  voicings: Voicing[];            // ≥ 1
  defaultVoicingId: string;
  notes?: string; difficulty?: 1|2|3|4|5; tags?: string[]; origin?: string;
  beginner?: boolean; beginnerOrder?: number;                   // library only
  createdAt: string;              // ISO date
}

export type LearningStatus = 'learning' | 'comfortable' | 'mastered';
export interface MyChordEntry { chordId: string; voicingId?: string; status: LearningStatus; learnedAt: string }

export interface ChordGroup { id: string; name: string; description?: string; chordIds: string[] }

export interface NotePosition { string: StringIndex; fret: number }   // fret 0 = open
export type NotePracticeType = 'findNote' | 'noteOnString' | 'namePosition';   // D6 A, B, C

export type OrderMode = 'inOrder' | 'random' | 'shuffle';

export interface PracticeSettings {
  metronomeOn: boolean; bpm: number; timeSignature: '2/4'|'3/4'|'4/4'|'6/8';
  accentFirstBeat: boolean; sound: 'click'|'wood'|'beep'; volume: number;      // 0..1
  changeEvery: { amount: number; unit: 'beats'|'bars' };
  advance: 'auto' | 'manual';
  countIn: boolean;
  showNext: boolean; hideCurrentDiagram: boolean; hideNextDiagram: boolean; revealOnTap: boolean;
  sessionLength: { kind: 'unlimited' } | { kind: 'minutes'; value: number } | { kind: 'items'; value: number };
  capo: number;                   // 0..12
  substitutionMode: boolean;
}

export interface ChordSetItem { id: string; chordId: string; durationBars?: number }
export interface NoteSetItem  { id: string; position?: NotePosition; pitchClass?: PitchClass }

export interface PracticeSet {
  id: string; title: string; kind: 'chords' | 'notes';
  items: ChordSetItem[] | NoteSetItem[];
  noteType?: NotePracticeType;    // for kind = 'notes'
  orderMode: OrderMode;
  settings: PracticeSettings;
  createdAt: string; updatedAt: string;
}

export interface KnownNotes { positions: NotePosition[] }     // fretboard positions marked as known

export interface Song { id: string; title: string; url: string; chordIds: string[]; createdAt: string }

export interface PracticeLogEntry { id: string; startedAt: string; durationSec: number; setId: string | 'all-chords' | 'all-notes';
  bpm: number; changes: number; rating?: 1|2|3 }
export interface OneMinuteResult { id: string; chordA: string; chordB: string; date: string; count: number }

export interface AppSettings {
  theme: 'system' | 'light' | 'dark';
  leftHanded: boolean; diagramOrientation: 'vertical' | 'horizontal';
  showFingerNumbers: boolean;
  defaultPractice: PracticeSettings;
  allChordsPractice: PracticeSettings & { statusFilter: LearningStatus[] };
  allNotesPractice: PracticeSettings & { noteType: NotePracticeType };
  myChordsView: { mode: 'grid' | 'compact'; hideEmptyRows: boolean; hideEmptyColumns: boolean };
}

export interface AppDocument {
  schemaVersion: number;          // starts at 1; bump + migration on every breaking change
  revision: number;               // increments on every change (sync)
  updatedAt: string;
  ownChords: Chord[];             // library chords are NOT stored; they come from data/library-chords.json
  myChords: MyChordEntry[];
  groups: ChordGroup[];
  knownNotes: KnownNotes;
  practiceSets: PracticeSet[];
  songs: Song[];
  practiceLog: PracticeLogEntry[];
  oneMinuteResults: OneMinuteResult[];
  settings: AppSettings;
}
```

**Per-device data** (not in `AppDocument`, stored separately in IndexedDB): the data-file handle, last-synced file timestamp, "last export" date, last-used set id.

**References:** everything refers to chords by `id`. A chord lookup combines library chords + `ownChords`. A reference to an unknown id must never crash: render a placeholder "Unknown chord" and allow removal.

### 3.3 State management

- One Zustand store: `{ doc: AppDocument, library: Chord[], ui: {...}, actions }`.
- **All mutations go through named actions** (`addOwnChord`, `removeFromMyChords`, `createSet`, `addSong`, …). Each action increments `doc.revision`, sets `doc.updatedAt`, and marks the document dirty.
- Selectors in `store/selectors.ts` (e.g. `selectChordById`, `selectMyChordsGrid`, `selectGroupsForChord`). Memoise where needed.
- Undo: actions that delete push the previous `doc` snapshot to a single-slot undo buffer (used by toast "Undo", V2).

### 3.4 Persistence and the data file (D2)

```
          ┌────────────── Zustand store (in memory) ──────────────┐
          │                                                       │
   debounced 300 ms                                       debounced 1 s
          ▼                                                       ▼
   IndexedDB ("doc")                                 Data file (File System Access API)
   always, every device                              optional, user-chosen, e.g. NAS/Guitarist.json
```

- **IndexedDB adapter** (`persistence/idb.ts`): `load(): AppDocument | null`, `save(doc)`. Always active. Source of truth for startup when no data file is linked.
- **Data file adapter** (`persistence/dataFile.ts`), Chromium only (`'showSaveFilePicker' in window`):
  - *Create new file* → `showSaveFilePicker({ suggestedName: 'guitarist-data.json' })`, write current doc.
  - *Open existing file* → `showOpenFilePicker`, read, validate, ask "Replace local data with the file?".
  - The `FileSystemFileHandle` is stored in IndexedDB (handles are storable) under a per-device key.
  - On startup: `handle.queryPermission({ mode: 'readwrite' })`. If not `granted`, show a non-blocking bar *"Data file not connected. [Reconnect]"*; the button calls `requestPermission` (needs a user gesture).
- **Sync controller** (`persistence/sync.ts`) – simple, conservative, never silently loses data:
  - Remember `lastFileModified` (from `file.lastModified`) and `lastFileRevision` after every read/write.
  - **Check for external changes** on startup, on `window focus`, on `visibilitychange → visible`, and every 30 s while visible.
  - File changed externally **and** no local unsynced changes → load file into the store.
  - File changed externally **and** local unsynced changes → dialog: *"The data file was changed on another device."* Buttons: **Use file** · **Keep mine** (overwrite file) · **Export mine first** (downloads a backup, then shows the dialog again).
  - Writing: debounce 1 s after the last change; before writing, re-check `lastModified` (conflict → dialog above).
  - Write errors (NAS offline): keep working locally, show status "Not saved to file – retrying", retry on the next check.
- **Export/Import** (`persistence/exportImport.ts`): export = download `guitarist-backup-YYYY-MM-DD.json`; import = validate with zod → migrate → choose **Replace** or **Merge** (merge by id; on id collision keep the entry with newer `updatedAt`/`createdAt`).
- **Migrations** (`model/migrations.ts`): `migrate(raw): AppDocument` runs version-by-version upgrades. Every load path (IndexedDB, file, import) goes through it.

### 3.5 Audio (`src/audio/`)

- **`audioContext.ts`** – lazily creates one `AudioContext` on first user gesture; `resume()` helper.
- **`metronome.ts`** – lookahead scheduler ("two clocks" pattern):
  - A timer (in a **Web Worker** so background throttling doesn't affect it) ticks every 25 ms.
  - On each tick, schedule all beats whose time is `< ctx.currentTime + 0.1 s` using pre-rendered click `AudioBuffer`s (accent / normal / per sound type).
  - Emits `{ beatIndex, barIndex, beatInBar, time }` for each scheduled beat into a queue.
  - A `requestAnimationFrame` loop in the UI layer pops queue entries whose `time <= ctx.currentTime` and dispatches them → visual beat and chord changes are **in sync with the audible click**.
  - When `metronomeOn` is false the scheduler still runs (silently) because auto-advance needs the beat clock.
  - Tempo changes apply from the next scheduled beat.
- **`guitarSynth.ts`** (V2) – Karplus-Strong: render a plucked-string `AudioBuffer` per MIDI note on demand (cache), ~1.5 s, with a low-pass in the feedback loop. `playChord(voicing, tuning, capo)` = strum low→high, 25 ms between strings, muted strings skipped. `playNote(midi)`.
- **Wake lock** (`app/wakeLock.ts`): request `navigator.wakeLock.request('screen')` while a session runs; reacquire on `visibilitychange`.

### 3.6 Practice engine (`src/practice/`) – pure TypeScript, fully unit-tested

- **`sequence.ts`**: `createSequence<T>(items: T[], mode: OrderMode, rng: () => number)` returns an iterator with `current()`, `peekNext()`, `next()`, `prev()`.
  - `inOrder`: loops.
  - `random`: uniform random, never the same item index twice in a row (unless only one item).
  - `shuffle`: Fisher–Yates per round; the first item of a new round must not equal the last item of the previous round.
  - `peekNext()` must be deterministic: what it returns is exactly what `next()` returns afterwards.
  - RNG is injectable (seeded `mulberry32` in tests).
- **`session.ts`**: a reducer `sessionReducer(state, event)`:
  - States: `idle → countIn → running ⇄ paused → finished`.
  - Events: `START`, `BEAT{beatIndex}`, `NEXT`, `PREV`, `PAUSE`, `RESUME`, `STOP`, `SET_BPM`, `TICK_TIME{now}`.
  - In `auto` mode, `BEAT` advances the item when the beats spent on the current item reach `changeEvery` (or the item's `durationBars` if set).
  - In `manual` mode, only `NEXT`/`PREV` advance; beats only drive the visual indicator.
  - Tracks: elapsed time, items shown, changes count, round number; transitions to `finished` when `sessionLength` is reached.
- **`items.ts`**: maps set items to display items: `ChordPracticeItem { chord, voicing }`, `NotePracticeItem { prompt, answerPositions }` for the three note types.

### 3.7 Music theory (`src/theory/`) – pure, fully unit-tested

- `notes.ts`: `NOTE_NAMES = ['C','C♯','D',…,'B']`, `formatPitchClass(pc)`, `ROW_ORDER_FROM_E = [4,5,6,7,8,9,10,11,0,1,2,3]`, `midiToPitchClass`.
  Use the real `♯` character in display; accept `#` and `♯` (and `b`/`♭` as flats) in parsing.
- `chordTypes.ts`: `CHORD_TYPES` ordered for grid columns: `maj, min, 7, maj7, m7, sus2, sus4, 7sus4, add9, 6, m6, 9, dim, aug, 5, other` with label, suffix (`''`, `m`, `7`, `maj7`, …) and interval set (`maj: [0,4,7]`, `min: [0,3,7]`, `7: [0,4,7,10]`, `maj7: [0,4,7,11]`, `m7: [0,3,7,10]`, `sus2: [0,2,7]`, `sus4: [0,5,7]`, `7sus4: [0,5,7,10]`, `add9: [0,2,4,7]`, `6: [0,4,7,9]`, `m6: [0,3,7,9]`, `9: [0,2,4,7,10]`, `dim: [0,3,6]`, `aug: [0,4,8]`, `5: [0,7]`).
- `voicing.ts`: `soundingMidiNotes(voicing, tuning, capo=0)`, `pitchClassesOf(voicing, tuning)`, `voicingMatchesChord(voicing, root, type)` (all sounding pitch classes are chord tones, root is present; the 5th may be omitted), `voicingToText(voicing)` → `"x 3 2 0 1 0"` (for accessibility, NFR-09), `fretSpan(voicing)`.
- `parseTitle.ts`: `parseChordTitle('F#m7') → { root: 6, type: 'm7' }`, `null` if unknown.
- `fretboard.ts`: `pitchClassAt(string, fret, tuning)`, `positionsOf(pc, {strings, maxFret})`.
- `capo.ts`: `soundingChordName(root, type, capo)` → e.g. G + capo 2 → "A".

---

## 4. UI and visual style (binding – FR-GEN-05, FR-GEN-10, NFR-12)

The app should look like a well-made, quiet tool. Concrete rules:

**Colours** – defined once as CSS custom properties in `src/ui/tokens.css`, two themes, switched via `data-theme` on `<html>` (`system` follows `prefers-color-scheme`).

| Token | Light | Dark |
|-------|-------|------|
| `--bg` | `#f7f7f5` | `#141414` |
| `--surface` | `#ffffff` | `#1c1c1e` |
| `--surface-2` (hover, selected rows) | `#f0f0ee` | `#252528` |
| `--border` | `#e2e2de` | `#2e2e32` |
| `--text` | `#1b1b1d` | `#ececed` |
| `--text-muted` | `#6b6b70` | `#9d9da3` |
| `--accent` | `#2f6b8a` | `#7fb3cf` |
| `--accent-contrast` (text on accent) | `#ffffff` | `#0f1a20` |
| `--danger` | `#b3261e` | `#f2867e` |
| `--status-learning` / `-comfortable` / `-mastered` | `#b7791f` / `#2f6b8a` / `#2e7d4f` | `#e0b15a` / `#7fb3cf` / `#78c193` |

Colours above are a starting point; contrast must be ≥ 4.5:1 for text in both themes (check with a contrast tool).

**Do**
- System font stack (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`); `font-variant-numeric: tabular-nums` for BPM, timers, frets.
- Type scale: 13 / 15 (base) / 18 / 22 / 28 px; practice screen chord name up to 96 px.
- Spacing on a 4 px grid (4, 8, 12, 16, 24, 32). Border radius 6 px (buttons, inputs, cards), 8 px for dialogs.
- Separate areas with **1 px borders** and background changes, not shadows.
- One primary button per view (filled accent). Everything else: secondary (bordered) or ghost (text/icon only).
- Focus: `outline: 2px solid var(--accent); outline-offset: 2px` – visible, no glow.
- Icons (lucide) at 16/20 px, stroke 1.75, always paired with a text label or an `aria-label` + tooltip.
- Learning status = coloured dot **plus** text/icon (never colour alone).
- Chord diagrams: drawn with `currentColor` for lines and `--text` for dots, so they work in both themes.

**Don't**
- No `box-shadow` except one subtle shadow on dialogs/popovers/menus (`0 4px 16px rgb(0 0 0 / 0.12)` light, `/0.4` dark). No coloured shadows, no glow, no neon.
- No gradients, glassmorphism, backdrop blur, animated backgrounds, or decorative illustrations.
- No emojis in the UI.
- No hero sections, welcome banners, taglines, or descriptive filler ("Master your chords!", "This app stimulates your senses"). No exclamation marks.
- No animations beyond: beat indicator, 120–150 ms opacity/position transitions for dialogs, toasts and hover. Respect `prefers-reduced-motion` (turn them off).

**Copy**
- Sentence case labels: "Add chord", "New set", "Hide diagrams".
- Empty states: one short sentence + the action. Example: *"No chords yet."* `[Add chord]`.
- Errors say what happened and what to do: *"Couldn't save to the data file. Retrying when the file is reachable."*

**Layout**
- Desktop (≥ 900 px): left sidebar navigation (icon + label), content max-width 1200 px except the practice screen (full width).
- Narrow (< 900 px): bottom navigation bar with 6 items (icons + short labels); dialogs become full-screen sheets.
- Navigation order: **My Chords · Library · Practice · Notes · Songs · Settings**.

---

## 5. Phases and steps

Phases 0–18 = **Version 1** (all M requirements). Phases 19–24 = **Version 2** (S). Phase 25 = **Version 3** (C).

---

### Phase 0 – Project setup

**P0.1 Scaffold**
- `git init`; Vite React-TS template in the project root (keep `requirements.md`, `IMPLEMENTATION_PLAN.md`).
- Add dependencies from §2. Scripts: `dev`, `build`, `preview`, `lint`, `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `test:watch`, `e2e`.
- `tsconfig`: `strict: true`, `noUncheckedIndexedAccess: true`, path alias `@/` → `src/`.
- `.gitignore`, Prettier config, ESLint config.
- Create the folder structure from §3.1 (empty `index.ts` where useful), `docs/PROGRESS.md`, `docs/NOTES.md`.
- **Accept:** all four check scripts pass on the empty app; `npm run dev` shows a blank page without console errors.

**P0.2 Test setup**
- Vitest with `jsdom`, `@testing-library/jest-dom`, `fake-indexeddb/auto` in setup file.
- Playwright configured for Chromium, one smoke test that loads the app.
- **Accept:** `npm run test` and `npm run e2e` both run one passing test.

---

### Phase 1 – Design foundation and app shell

**P1.1 Tokens and themes** – `src/ui/tokens.css` per §4, base styles (`reset.css`: box-sizing, body background `var(--bg)`, text colour, font). `ThemeProvider` sets `data-theme` on `<html>` from `settings.theme` (temporarily hard-coded to `system` until the store exists) and listens to `prefers-color-scheme`.
- **Accept:** toggling the OS theme switches the app background/text; no flash of wrong theme on reload (set the attribute in an inline script in `index.html` from `localStorage` mirror of the theme).

**P1.2 UI primitives** in `src/ui/` (each a component + CSS module, all using tokens only):
`Button` (primary/secondary/ghost/danger, sizes sm/md/lg, icon slot), `IconButton` (requires `aria-label`), `TextInput`, `NumberStepper` (−/+ with configurable steps, direct input, min/max), `Select`, `Toggle` (switch), `SegmentedControl`, `Slider`, `Dialog` (focus trap, Esc closes, full-screen sheet on narrow screens), `ConfirmDialog`, `Toast` (+ `useToast`, optional action button), `EmptyState`, `Chip` (selectable / removable), `Tooltip`, `PageHeader` (title + right-side actions, no subtitle text by default).
- Add a dev-only route `#/dev/ui` that shows all primitives in both themes (excluded from production via `import.meta.env.DEV`).
- **Accept:** gallery renders; keyboard navigation works for every control; component tests for `NumberStepper` (clamping, steps) and `Dialog` (Esc, focus return).

**P1.3 App shell and routing**
- Hash router with routes: `/chords`, `/chords/:chordId`, `/library`, `/editor/new`, `/editor/:chordId`, `/practice`, `/practice/sets/:setId`, `/practice/session`, `/notes`, `/songs`, `/settings`. Default → `/chords`.
- Sidebar (desktop) / bottom bar (narrow) per §4 with lucide icons: `Music` (My Chords), `Library`, `Timer` (Practice), `Grid3x3` (Notes), `ListMusic` (Songs), `Settings`.
- Each page = `PageHeader` + placeholder `EmptyState`.
- **Accept:** navigation works by mouse and keyboard; active item clearly marked; resizing switches sidebar ↔ bottom bar; e2e test clicks through all tabs.

---

### Phase 2 – Music theory core

**P2.1** `theory/notes.ts`, `theory/chordTypes.ts` per §3.7 with tests (formatting, row order from E, interval sets).
**P2.2** `theory/voicing.ts`, `theory/fretboard.ts`, `theory/capo.ts` with tests:
- C major `x32010` → pitch classes {C, E, G}; `voicingMatchesChord` true for C maj, false for C min.
- `voicingToText` output; `fretSpan`.
- `positionsOf(G, {strings: all, maxFret: 12})` returns 6 strings' G positions incl. open G string.
- `soundingChordName(G, maj, 2)` → "A".
**P2.3** `theory/parseTitle.ts` with table-driven tests: `C`, `Cm`, `C#m7`, `Db` (→ C♯), `Fmaj7`, `D7sus4`, `Asus2`, `E5`, `Gadd9`, `Bdim`, `xyz` → null.
- **Accept:** ≥ 95 % line coverage for `src/theory`.

---

### Phase 3 – Data model, store, local persistence

**P3.1 Types and schemas** – `model/types.ts` (§3.2), `model/schema.ts` (zod schemas mirroring the types, `AppDocumentSchema`), `model/defaults.ts` (`createEmptyDocument()`, default `PracticeSettings`: metronome on, 60 BPM, 4/4, accent on, click, 0.8 volume, change every 1 bar, auto, count-in on, show next on, diagrams visible, unlimited, capo 0, substitution off).
- **Accept:** test: `AppDocumentSchema.parse(createEmptyDocument())` succeeds; invalid docs fail with readable errors.

**P3.2 Migrations** – `model/migrations.ts` with `CURRENT_SCHEMA_VERSION = 1` and `migrate(raw: unknown): AppDocument` (validates after migrating). Include a test with a fake v0 → v1 migration to prove the mechanism.

**P3.3 Store** – `store/index.ts` (Zustand). Actions for all entities (CRUD for own chords, my chords, groups, sets, songs, known notes, settings, log). Each action: immutable update, `revision++`, `updatedAt`, `dirty = true`. Library chords loaded into `library` (read-only) – data comes in Phase 6, use an empty array until then.
- `store/selectors.ts`: `selectAllChords`, `selectChordById`, `selectIsInMyChords`, `selectGroupsForChord`, `selectMyChordsGrid({hideEmptyRows, hideEmptyColumns})` (returns rows in E-order × columns in type order).
- **Accept:** unit tests for every action and the grid selector (including both hide flags).

**P3.4 IndexedDB persistence** – `persistence/idb.ts` + subscription in `persistence/autosave.ts` (debounced 300 ms). On app start: load → migrate → hydrate store; if nothing stored → empty document. Show a minimal loading state until hydrated (no splash screen).
- **Accept:** create something via a temporary dev button, reload, it's still there (e2e).

---

### Phase 4 – Data file on NAS (D2, FR-GEN-11, FR-SET-08)

**P4.1 File adapter** – `persistence/dataFile.ts`: feature detection, create/open/read/write, store and restore the handle (per-device IndexedDB key), permission query/request. Use `JSON.stringify(doc, null, 2)` (human-readable, NFR-07).
**P4.2 Sync controller** – `persistence/sync.ts` exactly per §3.4 (change checks, debounced writes, conflict detection). Implement the logic as a pure decision function `decideSync({ fileModified, lastFileModified, localDirty }) → 'noop' | 'loadFile' | 'writeFile' | 'conflict'` and unit-test all combinations. The side-effect wrapper is thin.
**P4.3 UI**
- Settings → section "Data": current file name, "Last saved to file: 2 min ago", buttons **Create data file…**, **Open data file…**, **Disconnect**.
- Non-blocking top bar when the handle exists but permission is missing: "Data file not connected." `[Reconnect]`.
- Conflict dialog per §3.4.
- Small status indicator in the sidebar footer: "Saved" / "Saving…" / "Not saved to file" (text, muted, no animation).
- Unsupported browser: Settings shows "Your browser can't link a data file. Use export and import instead."
- **Accept (manual test, document in PROGRESS.md):** with two Chromium profiles pointing at the same file on a shared folder, a change in profile A appears in profile B after focusing the window; simultaneous edits trigger the conflict dialog; unplugging the share shows the "Not saved to file" status and recovers.

**P4.4 Export / import** (FR-GEN-04, FR-SET-07) – Settings → "Backup": **Export**, **Import…** (file input → validate → Replace / Merge dialog), **Reset all data** (ConfirmDialog requiring typing `reset`).
- **Accept:** unit tests for merge logic; e2e: export → reset → import restores data.

---

### Phase 5 – Chord diagram component (FR-DIA-01…04, 07, 09)

**P5.1 `ChordDiagram`** (`features/chords/ChordDiagram.tsx`), pure SVG, props:
`voicing`, `title?`, `size: 'xs'|'sm'|'md'|'lg'|'xl'` (or numeric width), `frets = 5`, `showFingers = settings.showFingerNumbers`, `mirror = settings.leftHanded`, `orientation = settings.diagramOrientation`, `onFretClick?`, `onStringHeaderClick?` (used by the editor), `highlight?`.
- Draw: nut (thick) when `baseFret === 1`, otherwise `"{baseFret}fr"` label; strings; frets; o/x markers; dots (with finger numbers); barres as rounded bars; title above.
- Coordinates computed in a pure helper `diagramLayout(voicing, opts)` → list of shapes; component maps shapes to SVG. Unit-test the helper (mirror swaps string x-positions; horizontal swaps axes).
- `role="img"` and `aria-label="C major: x 3 2 0 1 0"` (NFR-09).
**P5.2** Add diagram gallery to `#/dev/ui`: C, G, F (barre), Bm (barre at 2), A7sus4 at 5fr, mirrored, horizontal, all sizes, both themes.
- **Accept:** visual check in both themes at xs and xl; diagrams stay sharp when zooming the browser.

---

### Phase 6 – Built-in data

**P6.1 Library chords** – `src/data/library-chords.json`, ~50 chords, one voicing each unless noted. Must include at least:
- Open majors: C, D, E, G, A; open minors: Am, Dm, Em
- Sevenths: A7, B7, C7, D7, E7, G7; minor sevenths: Am7, Dm7, Em7; major sevenths: Cmaj7, Dmaj7, Fmaj7, Amaj7
- Sus/add: Asus2, Asus4, Dsus2, Dsus4, Esus4, Cadd9, A7sus4, D7sus4
- Sixths: G6, C6, A6; power chords: E5, A5, D5, G5 (6th-string root), C5 (5th-string root)
- Barre: F, Fm, F♯m, B♭, Bm, B, Cm, C♯m, Gm, G (barre, as second voicing of G)
- Mark `beginner: true` and set `beginnerOrder` approximately following JustinGuitar Grade 1 (D, A, E, Am, Em, Dm, G, C, Fmaj7, then others). Verify the order against the course yourself and note sources in `docs/NOTES.md`. Fingerings must be standard ones, written by hand – don't copy a third-party database.
- IDs: `lib:<root>-<type>[-<n>]`, e.g. `lib:C-maj`, `lib:G-maj-barre`. **Never change an id once released** (data references them).
- Loader `data/library.ts` validates the JSON with the zod `Chord` schema at startup (in dev) and in tests.
- **Accept – correctness test:** for every library chord, every voicing passes `voicingMatchesChord`, `fretSpan ≤ 4`, each fretted string has a finger, and `parseChordTitle(title)` matches `root/type`.

**P6.2 Substitution group suggestions** – `src/data/substitution-groups.json`: e.g. `C / Cmaj7 / Cadd9 / C6`, `Am / Am7 / C`, `G / G6 / Em7`, `D / Dsus2 / Dsus4`, `E / E7 / Esus4`, `A / Asus2 / Asus4 / A7`, `Em / Em7 / G6`, `F / Fmaj7`. Chord ids must exist in the library (test). Used in Phase 21.

---

### Phase 7 – Library tab (FR-LIB-01, 02, 04, 05)

**P7.1 Library page**
- Filters: root (chips in E-order + "All"), type (select), "Beginner chords first" sort (default on), search box (matches title, case-insensitive, `#`/`♯` equivalent).
- Two sections: **Library** and **My creations** (own chords).
- Cards: diagram (sm) + title + "In My Chords" marker if already added.
- Card actions: **Add to My Chords** (or "Added"), **Duplicate and edit** (→ editor with a copy), for own chords also **Edit** and **Delete** (ConfirmDialog; also removes it from My Chords, groups, sets, songs — list what will be affected in the dialog).
- **Accept:** e2e: search "am" shows Am, Am7; add Am → marker appears; component tests for filter logic (as pure function).

---

### Phase 8 – Chord editor (FR-ED-01…08, 10, 17, 18)

**P8.1 Editor state** – `features/editor/editorReducer.ts` (pure): actions `setTitle`, `setRoot`, `setType`, `toggleStringHeader(string)` (cycles fretted→open→muted→open… ; on a fretted string the header toggles muted/open and removes the dot), `clickFret(string, fret)` (place dot; same spot again removes it; other fret on the same string moves it), `setFinger(string, finger)`, `addBarre`, `updateBarre`, `removeBarre`, `setBaseFret` (auto-adjust when a dot is placed outside the visible window), `reset`. Unit-test every action including auto base-fret shift.
**P8.2 Editor page** (`/editor/new`, `/editor/:chordId`)
- Layout desktop: left = large interactive `ChordDiagram` (`onFretClick`, `onStringHeaderClick`), right = form; narrow: stacked.
- Form: Title (typing suggests root/type via `parseChordTitle` – fill only if the user hasn't set them manually), Root (select, E-order), Type (select), Base fret (NumberStepper 1–15), per-string row: state (segmented: x / o / fret) + fret number + finger select (–, 1, 2, 3, 4, T), Barres list (fret, finger, from string, to string, remove), live preview (sm diagram as it will appear in the grid).
- Finger shortcut: with a string row focused, keys `1–4`, `t`, `0` (none), `x`, `o`.
- Buttons: **Save** (primary), **Cancel**. Opening a library chord in the editor always creates an own copy (title gets no suffix; id is new) – FR-ED-17. Tuning set to standard (FR-ED-18).
- After saving a new chord: dialog-free – navigate back and show toast "Chord saved." with action **Add to My Chords** (if not added).
- **Accept:** e2e: create "D7sus4" (strings 6→1: x x 0 2 1 3, fingers on strings 3/2/1: 2/1/3), save, find it under My creations, add to My Chords, it appears in row D, column 7sus4.

---

### Phase 9 – My Chords tab (FR-MC-01…06, D4)

**P9.1 Grid view** – rows from `selectMyChordsGrid` (E-order), first column = root label, then one column per chord type (header = type suffix label, e.g. "Major", "m", "7", "maj7"); cells hold zero or more chords (if several chords of same root+type, stack them). Horizontal scroll inside the grid container if needed (page itself never scrolls horizontally).
**P9.2 Compact view** – rows = roots; chords in a wrapping row sorted by type order.
**P9.3 Toolbar** – SegmentedControl Grid/Compact, Toggles "Hide empty rows", "Hide empty columns" (grid only), **Add chord** (primary) → dialog with two choices: **From library** (opens a picker dialog reusing the Library filters, multi-select, "Add n chords") and **Create new** (→ editor). View settings persist in `settings.myChordsView`.
**P9.4 Chord detail** (`/chords/:chordId`) – large diagram, title, root/type, `voicingToText`, notes, **Groups** ("Can be replaced by: Cmaj7, Cadd9" – each a link), buttons **Edit** (own chord) or **Duplicate and edit** (library), **Add to group…**, **Add to practice set…**, **Remove from My Chords**.
- Empty state: "No chords yet." `[Add chord]`.
- **Accept:** e2e: add C, Cmaj7, Am, Em; grid shows rows E, A, C only with hide-empty-rows on; columns Major, m, maj7 only with hide-empty-columns on; compact view lists the same chords.

---

### Phase 10 – Chord groups (FR-GRP-01…04)

**P10.1** Group dialog (create/edit): name, description, member chords (picker, same component as P9.3). Accessible from My Chords toolbar ("Groups" button → list dialog) and from chord detail ("Add to group…": choose existing or create new).
**P10.2** Group visibility in My Chords: each chord tile shows small group markers (a short label chip or a numbered dot with tooltip of the group name). Hover/focus on a tile highlights all other members of its groups (outline in accent, no glow).
- **Accept:** unit tests for group actions (chord in several groups; deleting a chord removes it from groups); e2e: create group C/Cmaj7, detail page of C lists Cmaj7.

---

### Phase 11 – Audio: metronome (FR-PS-01, 02, 05 basic, 06)

**P11.1** `audio/audioContext.ts`, click buffer rendering (short sine/noise bursts, ~30 ms, normal + accent; three sound types can share one implementation with different frequency/envelope).
**P11.2** `audio/metronome.ts` + `audio/schedulerWorker.ts` per §3.5. API: `start({ bpm, beatsPerBar, accent, sound, volume, silent })`, `stop()`, `setBpm()`, `setVolume()`, `onBeat(cb)` (called from the rAF dispatcher), `getQueue()` for tests.
- Unit-test the scheduling math with a fake clock: beat times are exactly `60/bpm` apart; a tempo change only affects future beats; no beat is scheduled twice.
**P11.3** `BeatIndicator` component: one dot per beat of the bar, current beat filled, beat 1 larger; works with sound off.
**P11.4** Tap tempo helper (`audio/tapTempo.ts`, pure): average of last 4 intervals, reset after 2 s pause; unit-tested.
**P11.5** Pause on hidden page: a hook `usePauseWhenHidden(onHide)`.
- **Accept:** manual check at 60 and 200 BPM for 5 min without audible drift while switching UI routes (document in PROGRESS.md); dev gallery has a metronome demo.

---

### Phase 12 – Practice engine (pure logic)

**P12.1** `practice/sequence.ts` per §3.6 with tests (seeded RNG): random never repeats consecutively over 10 000 draws; shuffle visits each item exactly once per round; `peekNext` equals the following `next`; single-item and empty lists handled.
**P12.2** `practice/session.ts` reducer per §3.6 with tests: auto advance every 4 beats at 4/4 with changeEvery 1 bar; `durationBars` overrides; manual mode ignores beats for advancing; pause/resume keeps position; finishes after N items / N minutes; counts changes.
**P12.3** `practice/items.ts`: build items from (a) all My Chords with status filter, (b) a chord set, (c) all known notes, (d) a note set; note prompts for the three types:
- `findNote`: prompt "G", answer = all positions of G within the known-notes range.
- `noteOnString`: prompt "G on string 5", answer = the position(s) on that string.
- `namePosition`: prompt = highlighted position, answer = note name.

---

### Phase 13 – Practice tab: sources and set editor (FR-PR-01…05, FR-PS-*)

**P13.1 Practice overview page** – two sections **Chords** and **Notes**. Each lists:
- **All chords random** / **All notes random** (built-in, cannot be deleted; shows item count), then the user's sets (title, item count, order mode).
- Row actions: **Start** (primary icon button), **Edit**, menu: **Duplicate**, **Delete** (ConfirmDialog).
- **New set** button per section.
**P13.2 Set editor** (`/practice/sets/:setId`) – Title input; order mode (SegmentedControl In order / Random / Shuffle); item list with drag & drop reorder (dnd-kit, keyboard accessible), remove buttons, the same chord allowed multiple times; **Add chords** opens the chord picker with a toggle **"Only my chords"** (D8, default on) – adding never changes My Chords.
**P13.3 Practice settings panel** (shared component, used in set editor and before starting "All … random"): Metronome toggle, BPM (Slider + NumberStepper ±1/±5 + **Tap** button), change every N beats/bars, advance auto/manual, show next, hide current diagram, hide next diagram, reveal on tap. For "All chords random": status filter is in Phase 20 (V2) – until then it includes all My Chords. Settings are saved on the set (or in `settings.allChordsPractice`).
- **Accept:** unit tests for set CRUD; e2e: create set "Grade 1" with D, A, E in order, reorder by keyboard, settings persist after reload.

---

### Phase 14 – Practice session screen (FR-PV-01…05, FR-PS-08, 10, 11)

**P14.1 Session page** (`/practice/session?source=…`)
- Center: current chord name (very large) + diagram (xl), unless hidden → name only; with "reveal on tap" a tap/click or `R` key shows it for the current item.
- Side (desktop) / below (narrow): **Next:** name + diagram (md) if enabled and not hidden.
- Top bar: BeatIndicator, BPM with −/+ , elapsed time, item counter.
- Bottom bar: Prev · Start/Pause · Next · Stop · Hide diagrams · Metronome on/off. Large hit targets (≥ 44 px).
- Count-in placeholder: not in V1 (Phase 22); start immediately on first beat.
**P14.2 Wiring** – metronome `onBeat` → `sessionReducer(BEAT)`; buttons → events; `usePauseWhenHidden` → `PAUSE`; wake lock while running.
**P14.3 Keyboard** (FR-PV-04): Space start/pause (manual mode: next), ←/→ prev/next, ↑/↓ BPM ±1 (Shift ±5), H hide/show diagrams, M metronome, R reveal, Esc stop. Also map `PageDown`/`PageUp` to next/prev (page-turner pedals). Show the shortcuts in a small "Keyboard shortcuts" popover (no permanent help text on screen).
**P14.4 End of session** – Stop returns to the Practice page; write a `PracticeLogEntry`. (Summary screen in Phase 22.)
- **Accept:** e2e with a mocked metronome clock: auto mode advances every bar; manual mode advances on Space; hidden diagrams show names only; Esc ends session and a log entry exists.

---

### Phase 15 – Notes tab (FR-NT-01…03, 05…08)

**P15.1 `Fretboard` component** – SVG, 6 strings × frets 0–15 (configurable), inlays at 3/5/7/9/12/15, supports `mirror` / orientation like the diagram, props: `marked: NotePosition[]`, `highlight: NotePosition[]`, `showNoteNames`, `onPositionClick`. Accessible: each position is a focusable button with label "String 5, fret 3, C" in edit mode.
**P15.2 My Notes page** – fretboard where clicking toggles "known"; toolbar: **Quick select…** dialog (strings multi-select, fret range, "Natural notes only" toggle → marks matching positions; option "replace" or "add"), **Clear**, toggle **Show note names**. Count: "23 positions known".
**P15.3 Note practice** – reuses Practice overview (Notes section), set editor (items picked on the fretboard; note type select A/B for V1, C in Phase 23), settings panel and session screen. For notes, the "diagram" is the answer fretboard: hidden by default, revealed on tap/`R` or automatically after the item's time is half over if "reveal answer automatically" is on (FR-NT-07).
- Range restriction (FR-NT-08) is implicit: practice only uses known positions (or the set's positions).
- **Accept:** unit tests for item generation per note type; e2e: quick-select naturals on string 6 frets 0–12, run "All notes random" type A, reveal shows all positions of the prompted note within the known set.

---

### Phase 16 – Songs tab (FR-SONG-01…03)

**P16.1 Songs page** – list (table on desktop, stacked rows on narrow): **Title** (link, opens URL in a new tab with `rel="noopener noreferrer"`), **Chords** (short names joined with " · "), row actions: **Delete** (ConfirmDialog in V1; undo toast in V2). Sorted by title. **Add song** (primary) in the header.
**P16.2 Add song dialog** – Title (required), URL (required; accept only `http:`/`https:`, auto-prefix `https://` if the scheme is missing; show inline error otherwise), Chords (chord picker reused from P9.3, "Only my chords" toggle default **off** here; selected chords shown as removable chips in chosen order). **Save** / **Cancel**.
- Empty state: "No songs yet." `[Add song]`.
- No thumbnails, previews or embedding.
- **Accept:** unit tests for URL normalisation/validation; e2e: add song with 3 chords, link has correct href and `target="_blank"`, delete removes it, data survives reload.

---

### Phase 17 – Settings page (FR-SET-02, 03, 07, 08)

Sections, in this order:
1. **Appearance** – Theme (System / Light / Dark).
2. **Practice defaults** – the practice settings panel bound to `settings.defaultPractice` (used for new sets).
3. **Data** – data file (Phase 4.3), Backup (export/import/reset, Phase 4.4).
4. **About** – version number only (from `package.json`), no other text.

(D9 handedness/orientation and finger-number toggle are added here in Phase 19.)
- **Accept:** theme change applies instantly and persists; defaults apply to a newly created set.

---

### Phase 18 – PWA, offline, v1 hardening

**P18.1 PWA** – vite-plugin-pwa: manifest (name "Guitarist", short_name "Guitarist", theme/background colours from tokens, simple monochrome icon – a plain chord-box glyph, 192/512 px + maskable), `registerType: 'prompt'` with a small toast "Update available. [Reload]". Precache all assets including the JSON data.
**P18.2 Quality pass**
- Lighthouse (Chromium): PWA installable; Accessibility ≥ 95; no console errors.
- Keyboard-only walkthrough of every page.
- Check every page at 375 px, 768 px, 1280 px, 1920 px widths; no horizontal page scroll.
- Check both themes on every page against §4 (no shadows/glow/gradients, copy rules).
- Performance: seed 200 chords + 50 sets + 100 songs via a dev script; grid scrolls smoothly, startup < 2 s.
**P18.3 Docs** – `README.md`: how to install deps, run, build, run tests; how to install the PWA; how to link the data file on the NAS (mounted share in the OS file picker); note that phone access needs HTTPS hosting (see Phase 25).
- **Accept:** e2e suite green; checklist results recorded in `docs/PROGRESS.md`; tag `v1.0.0`.

---

## Version 2 (S requirements)

### Phase 19 – Diagram and settings extras
- FR-DIA-05 note names under strings (toggle per diagram usage + setting), FR-DIA-06 root note highlight (different dot shape: ring/square + colour).
- FR-SET-04 handedness + orientation settings (wired to `ChordDiagram`/`Fretboard` props already supported), FR-SET-05 finger numbers toggle.
- FR-GEN-05 already done; FR-GEN-06 **Undo**: single-slot undo for deletions (chord, set, group, song) via toast action; replace ConfirmDialogs for songs/sets with undo toast.

### Phase 20 – Learning status & My Chords extras
- FR-MC-07 status per chord: selector in chord detail and in tile context menu; dot + text label on tiles; filter in My Chords toolbar.
- "All chords random" status filter (FR-PR-01) in its settings panel.
- FR-SONG-05 mark song chords that aren't in My Chords (outlined chip + "not learned" in accessible label).
- FR-SONG-04 edit song (reuse add dialog).

### Phase 21 – Groups in practice & suggestions
- FR-GRP-05 groups overview page/dialog.
- FR-LIB-06 / D5 suggestions: "Suggested groups" list built from `substitution-groups.json`, filtered to groups where ≥ 2 members are in My Chords; **Add** creates a group (only with members in My Chords, or all – ask with a toggle).
- FR-PS-17 / FR-GRP-06 substitution mode: under the current chord, "Or: Cmaj7 · Cadd9" (names, small diagrams when diagrams are visible).

### Phase 22 – Practice extras
- FR-PS-03 time signatures, FR-PS-04 accent toggle, FR-PS-05 sound/volume selection, FR-PS-09 count-in (one bar, shown as "1 2 3 4" countdown), FR-PS-12 session length, FR-PS-16 capo (session setting, "Capo 2 · sounds A" under chord name).
- FR-PV-06 full-screen toggle (Fullscreen API, `F` key), FR-PV-07 progress display, FR-PV-08 session summary (duration, changes, BPM, optional 3-step rating) → log entry.
- FR-PR-06 per-item duration in bars in the set editor, FR-PR-09 "Practice again" button on Practice page (last set + settings, stored per device).

### Phase 23 – Sound, voicings, note type C
- Guitar synth (§3.5): FR-DIA-08 click diagram to play, FR-ED-11 play in editor, FR-TUN-02 reference tones (Settings → or a small "Tuning" dialog reachable from Practice page: six buttons E A D G B E, each plays the open string, repeat toggle).
- FR-ED-15 multiple voicings: editor gets a voicing tab strip ("Voicing 1", "+"), default voicing marker; My Chords entry can pin a voicing; detail page shows all voicings.
- FR-ED-12 validation hints (non-blocking warnings list under the form), FR-ED-14 optional fields (notes, difficulty, tags, origin).
- FR-NT-04 note practice type C (name the position).

### Phase 24 – Statistics, one-minute changes, onboarding
- FR-PR-07 one-minute changes: pick two chords, 60 s timer with optional metronome, large +1 counter button (and Space), result saved; history per pair as a small line chart (plain SVG, no chart library needed) – FR-ST-03.
- FR-ST-01 practice log page (list), FR-ST-02 per-chord stats on chord detail (times practiced, last practiced, highest BPM).
- FR-GEN-07 global search (header search field / `/` shortcut) over all chords.
- FR-GEN-08 first-start: if the document is empty, My Chords empty state offers **Add beginner chords** (JustinGuitar Grade 1 starter set) next to **Add chord**.
- Tag `v2.0.0`.

---

## Version 3 (C requirements) – Phase 25 backlog

Implement only on request, roughly in this order:
1. **Phone/tablet access to the shared data** – host the built app on the NAS behind HTTPS; add a `WebDavAdapter` implementing the same interface as the data-file adapter (many NAS systems offer WebDAV; requires CORS configuration on the NAS). Needed because mobile browsers don't support the File System Access API.
2. FR-TUN-01 tuner (microphone, pitch detection via autocorrelation), FR-NT-11 note recognition (reuses tuner).
3. FR-PS-13 tempo trainer, FR-PS-14 change warning, FR-PS-15 chord sound on change.
4. FR-ED-13 chord name detection, FR-ED-16 keyboard-only editor, FR-ED-09 visible frets setting.
5. FR-PR-08 weak chords mode, FR-NT-09/10 note sound + self-check stats.
6. FR-ST-04 streak/calendar, FR-ST-05 daily goal, FR-GEN-09 backup reminder.
7. FR-STR-01 strumming patterns, FR-SONG-06 song search, FR-DIA-10 diagram image export.

---

## 6. Testing strategy

| Layer | Tool | What |
|-------|------|------|
| Pure modules (`theory`, `practice`, `persistence` decisions, `model`, reducers, selectors) | Vitest | Exhaustive unit tests; aim ≥ 90 % coverage |
| Data files | Vitest | Library chords correct (P6.1), group suggestions reference valid ids |
| Components | Vitest + Testing Library | Interactive primitives, editor, pickers – behaviour, not snapshots |
| Flows | Playwright (Chromium) | One test per main flow listed in the phases' acceptance criteria |
| Audio timing | Manual + fake-clock unit tests | Real-time drift can't be unit-tested reliably |
| Data file sync | Manual checklist (P4.3) | File System Access API pickers can't be automated reliably |

Fixtures: `tests/fixtures/` with a small and a large `AppDocument` (the large one generated by the dev seed script).

## 7. Definition of done (every step)

- Acceptance criteria met; lint, typecheck, unit tests, build pass; e2e tests pass when the step touches a flow.
- Works in light **and** dark mode; follows §4.
- Keyboard accessible; no new console warnings.
- `docs/PROGRESS.md` updated; committed.

## 8. Known risks

| Risk | Mitigation |
|------|-----------|
| File System Access API only in Chromium desktop | Clear notice + export/import fallback; WebDAV adapter planned (Phase 25) |
| NAS share offline or slow | Local IndexedDB is always the working copy; retry; status indicator |
| Two devices editing at the same time | Conflict dialog, never silent overwrite; "Export mine first" option |
| Browser throttles timers in background | Scheduler runs in a Worker; session pauses when hidden anyway (Q5) |
| Wrong fingerings in library | Automated correctness test (P6.1) + manual review |
| Library chord ids change later | Ids are frozen once released; references to unknown ids degrade gracefully |
| UI drifting toward a generic "AI look" | §4 rules, design tokens only, review checklist in P18.2 |
