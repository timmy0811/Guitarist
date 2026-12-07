# Progress

## Manual checks pending

- **P4.3 data file:** two Chromium profiles pointing at the same file on a shared folder: (1) change in A appears in B after focusing B; (2) edits in both before sync → conflict dialog; (3) unplug the share → "Not saved to file", plug in → recovers.
- **P11 metronome:** listen at 60 and 200 BPM for 5 min each in `#/dev/ui` (dev server) while switching routes in another window; no audible drift or stutter. (Automated: 10 beats in 5 s at 120 BPM in headless Chromium.)
- **P18.2 Lighthouse:** not run here. The same checks are automated instead (see the P18.2 checklist below). Optionally run Lighthouse in Chrome DevTools on `npm run build && npm run preview` to confirm "installable" and an Accessibility score ≥ 95.
- **P25.1 WebDAV on the real NAS:** host the build over HTTPS, enable WebDAV + CORS (README), connect a phone and a desktop to the same file, check that a change on one shows on the other and that editing both offline gives the conflict dialog.
- **P25.2 tuner with a real guitar:** tested with synthetic tones only. Check each open string reads "In tune" on a tuned guitar and that the needle is steady enough; note recognition in a note session with real playing.
- **P25.3 change warning sound:** listen whether the warning tone on the last beat is clear but not annoying at your usual volume.
- **Keyboard-only walkthrough:** the key flows are covered by e2e tests (navigation, set reordering, session shortcuts, fretboard buttons, dialogs). A full manual pass of every page is still recommended.

## P18.2 checklist (2026-12-06)

| Check | Result |
|-------|--------|
| axe (WCAG 2.1 A/AA, incl. colour contrast) on all 10 pages, light and dark | 0 violations (`tests/e2e/quality.spec.ts`) |
| Console errors/warnings on all pages, both themes | none |
| Horizontal page scroll at 375 / 768 / 1280 / 1920 px | none on any page |
| Large data (200 chords, 50 sets, 100 songs; `tests/fixtures/large.json`) | startup 236 ms (< 2 s), worst frame while scrolling 23 ms |
| PWA | manifest + icons + service worker, works offline after first load (`tests/e2e/pwa.spec.ts`) |
| Style rules (§4) | screenshots checked in both themes: borders, no shadows except dialogs/toasts, no gradients, sentence-case labels, one primary per view |

## Steps
| Step | Date | Summary |
|------|------|---------|
| P0.1 | 2026-12-06 | Vite + React 18 + TS scaffold, lint/typecheck/test/build scripts, folder structure |
| P0.2 | 2026-12-06 | Vitest (jsdom, jest-dom, fake-indexeddb) + Playwright Chromium smoke test |
| P1.1 | 2026-12-06 | Design tokens (light/dark), reset, ThemeProvider with pre-paint inline script |
| P1.2 | 2026-12-06 | UI primitives (Button, inputs, stepper, toggle, segmented, slider, dialogs, toast, chip, tooltip, page header), dev gallery #/dev/ui |
| P1.3 | 2026-12-06 | Hash router, sidebar/bottom-bar shell, placeholder pages, navigation e2e |
| P2.1 | 2026-12-06 | Model types, theory/notes.ts, theory/chordTypes.ts with tests |
| P2.2 | 2026-12-06 | voicing.ts, fretboard.ts, capo.ts, chordName.ts, tuning.ts with tests |
| P2.3 | 2026-12-06 | parseChordTitle with table tests; src/theory at 100 % line coverage |
| P3.1 | 2026-12-06 | zod schemas mirroring the types, defaults, createEmptyDocument |
| P3.2 | 2026-12-06 | migrate()/migrateWith() with version steps, default filling, newer-version guard |
| P3.3 | 2026-12-06 | Zustand store (all entity actions, cascade delete, undo slot) + selectors incl. grid builder |
| P3.4 | 2026-12-06 | IndexedDB adapter (unreadable data kept as backup), 300 ms autosave + flush on hide, hydration on startup; e2e reload test (temporary button on Songs) |
| P4.1 | 2026-12-06 | Data file adapter (File System Access API), handle + sync state stored per device |
| P4.2 | 2026-12-06 | Sync controller: pure decideSync + serialised checks (focus/visible/30 s/1 s after change), conflict detection, offline retry; tested with in-memory adapter |
| P4.3 | 2026-12-06 | Settings → Data (create/open/disconnect, last saved), reconnect bar, conflict dialog, sidebar status. **Manual two-profile NAS test still to be done by the user** (see checklist below) |
| P4.4 | 2026-12-06 | Export/import (Replace/Merge, newer entry wins), reset with typed confirmation; merge unit tests; e2e export → reset → import |
| P5.1 | 2026-12-06 | ChordDiagram: pure diagramLayout (mirror/horizontal/barres/base fret/hit areas/labels) + SVG view, aria-label with voicing text |
| P5.2 | 2026-12-06 | Diagram gallery in #/dev/ui (C, G, F, Bm 2fr, A7sus4 5fr, mirrored, horizontal, sizes, both themes); visually checked |
| P6.1 | 2026-12-06 | 50 library chords (JSON) with zod loader; correctness test per voicing (notes, span ≤ 4, fingers, title parse, barres) |
| P6.2 | 2026-12-06 | substitution-groups.json (8 suggestions), ids verified by test |
| P7.1 | 2026-12-06 | Library page: filters (root chips, type, beginner-first, search), Library + My creations, add/duplicate/edit/delete (lists affected items); filter unit tests + e2e |
| P8.1 | 2026-12-06 | Editor reducer (title→root/type suggestion, dots, headers, fingers, barres with string coverage, auto base fret, shortcuts) with tests |
| P8.2 | 2026-12-06 | Editor page: interactive diagram, title/root/type/base fret, per-string rows with shortcuts, barres, preview, save → toast with Add to My Chords; library chords always copied; e2e D7sus4 |
| P9.1 | 2026-12-06 | My Chords grid view (rows from E, type columns, stacked cells, horizontal scroll in container) |
| P9.2 | 2026-12-06 | Compact view |
| P9.3 | 2026-12-06 | Toolbar (Grid/Compact, hide rows/columns, persisted), Add chord dialog, reusable multi-select ChordPicker |
| P9.4 | 2026-12-06 | Chord detail (diagram, text, groups/substitutes, edit or duplicate, add to group/set, add/remove My Chords, unknown-id placeholder); e2e |
| P10.1 | 2026-12-06 | Groups list dialog (My Chords toolbar), create/edit group dialog with picker, Add to group from chord detail |
| P10.2 | 2026-12-06 | Group name markers on tiles, hover/focus highlights other members (accent outline); e2e C family |
| P11.1 | 2026-12-06 | AudioContext manager, pure click rendering (click/wood/beep, accent) cached as AudioBuffers |
| P11.2 | 2026-12-06 | Pure BeatScheduler (fake-clock tests: spacing, no duplicates, tempo change from next beat) + Metronome with Worker ticker and rAF dispatcher |
| P11.3 | 2026-12-06 | BeatIndicator |
| P11.4 | 2026-12-06 | TapTempo (last 4 intervals, 2 s reset) |
| P11.5 | 2026-12-06 | usePauseWhenHidden, useWakeLock; metronome demo in dev gallery |
| P12.1 | 2026-12-06 | Pure sequence state (in order / random / shuffle, history with prev, seeded mulberry32) + createSequence iterator; tests incl. 10 000 random draws |
| P12.2 | 2026-12-06 | Session reducer (idle/countIn/running/paused/finished; auto/manual; per-item bars; items/minutes limits; reveal) with tests |
| P12.3 | 2026-12-06 | Practice items: My Chords (status filter), chord sets, known notes, note sets; note prompts for findNote / noteOnString / namePosition |
| P13.1 | 2026-12-06 | Practice overview: Chords/Notes sections, built-in All … random with settings dialog, user sets with start/edit/duplicate/delete |
| P13.2 | 2026-12-06 | Set editor: title, order mode, dnd-kit list (keyboard reorder, announcements), duplicates allowed, picker with Only my chords (default on) |
| P13.3 | 2026-12-06 | PracticeSettingsPanel (metronome, BPM slider/stepper/tap, change interval, advance, show next, hide diagrams, reveal); e2e Grade 1 |
| P14.1 | 2026-12-06 | Session screen: large name + diagram, next preview, top bar (beats, BPM ±, time, counter/round), bottom controls (≥ 44 px, icon-only < 600 px), reveal on tap |
| P14.2 | 2026-12-06 | Wiring: metronome beats → reducer, pause when hidden, wake lock; fake metronome seam for e2e (window flag) |
| P14.3 | 2026-12-06 | Keyboard: Space, arrows, PageUp/Down, ↑/↓ (Shift ±5), H, M, R, Esc; shortcuts dialog |
| P14.4 | 2026-12-06 | Stop → practice log entry, tempo kept for the source, back to Practice; e2e (auto/manual/hidden/Esc + log) |
| P15.1 | 2026-12-06 | Fretboard: pure geometry (frets 0–15, inlays, mirror, vertical) + SVG with roving-tabindex position buttons ("String 5, fret 3, C") |
| P15.2 | 2026-12-06 | Notes page: click to toggle known, Quick select dialog (strings, fret range, naturals only, add/replace), Clear, note names, count |
| P15.3 | 2026-12-06 | Note sets pick positions on the fretboard; session shows the answer fretboard (hidden/revealed, auto reveal at half time); reveal is a real button; e2e naturals on string 6 |
| P16.1 | 2026-12-06 | Songs list (table on desktop, stacked rows on narrow), links open in new tab with noopener, chords joined with ·, delete with confirm, sorted by title; temporary dev button removed |
| P16.2 | 2026-12-06 | Add song dialog: title + URL validation (http/https only, https:// auto-prefix), chord picker (Only my chords off), removable chips in chosen order; unit + e2e |
| P17 | 2026-12-06 | Settings page: Appearance (theme), Practice defaults (used for new sets), Data, About (version from package.json); e2e |
| P18.1 | 2026-12-06 | PWA: manifest, chord-box icons (192/512/maskable, apple-touch), registerType prompt with "Update available. [Reload]" toast, precache all assets; e2e offline reload |
| P18.2 | 2026-12-06 | Quality pass: axe + console + overflow e2e for all pages/themes/widths, fixtures generator (scripts/make-fixtures.mjs) and performance e2e; fixed label/name mismatches (decorative diagrams in links), jest-dom pinned to 6 (v8 needs Vitest 4) |
| P18.3 | 2026-12-06 | README: install, run, build, tests, PWA install, NAS data file, phone note. Tag v1.0.0 held back until the manual checks above are done |
| V2.0 | 2026-12-06 | User feedback before Phase 19: content centred (max 1200 px), back arrow in page header (chord detail, editor, set editor; history back, else fallback route), diagrams taller (fret spacing 13 vs string 10) and larger in grid/cards, blue-tinted dark theme (Catppuccin Mocha based), session puts the next chord large in the centre and the current one smaller on the left (chord sessions with "show next"), library cards of chords in My Chords tinted with the accent |
| P19 | 2026-12-06 | Note names under strings (setting, md+ sizes) and root highlight (square dots / square open marker, accent) via `root`/`tuning` props on ChordDiagram; Settings → Chord diagrams (hand, orientation, finger numbers, note names, root highlight, live preview); set and song deletion without confirm dialog, undo toast instead (chords/groups already had undo) |
| P20 | 2026-12-06 | Learning status: badge (dot + text) on tiles, selector in chord detail, right-click / context-menu key opens a status chooser on tiles, status filter chips in My Chords toolbar (persisted in `myChordsView.statusFilter`), status filter in "All chords random"; songs: chords not in My Chords shown dashed with "(not learned)" for screen readers, edit song (same dialog) |
| P21 | 2026-12-06 | Groups overview stays the Groups dialog (FR-GRP-05); "Suggested groups" there from substitution-groups.json (≥ 2 members in My Chords, hidden once covered by an existing group; toggle to include chords not in My Chords); substitution mode toggle in practice settings shows "Or: …" under the current chord with small diagrams when diagrams are visible |
| P22 | 2026-12-06 | Practice settings panel: accent, count-in, time signature, sound, volume, session length (unlimited / minutes / chords), capo. Session: count-in actually wired (was configured but not passed), shown as "1 2 3 4" above the current item; "Capo n · sounds X"; full-screen button + F; progress bar for limited sessions; summary dialog (duration, changes, tempo, optional Hard/OK/Good rating → log entry). Set editor: per-chord length (default / 1–8 bars). Practice page: "Practice again: <title>" (last finished session, per device in localStorage) |
| P23 | 2026-12-06 | Karplus-Strong guitar synth (`audio/guitarSynth.ts`, pitch tested within 15 cents); click to play on chord detail, session and settings preview diagrams (setting "Play chords when a diagram is clicked", capo-aware in sessions); Play in editor; Tuning dialog on Practice page (six reference tones, repeat); editor voicing tabs (add/select/remove, make default), chord detail voicing switcher with "Use in My Chords" (pins the voicing); non-blocking editor hints (nothing played, finger on several frets, missing fingers, span > 5); optional notes/difficulty/tags/source; note practice type C enabled |
| P23 fix | 2026-12-06 | Performance e2e: worst scroll frame was flaky under 4 parallel workers (same commit measured 32–57 ms alone, up to 135 ms in the full suite). Now checks the median frame (< 34 ms; measured ~17 ms alone) and caps the worst at 250 ms |
| P24 | 2026-12-06 | One-minute changes page (pick two My Chords, 60 s, +1 button / Space, optional metronome, correct the count, save; history per pair as SVG line chart), practice log page, per-chord stats on chord detail (sessions now store the chords shown), global search (sidebar button + `/`, titles starting with the query first), first start "Add beginner chords" (D A E Em Am Dm C G). Version 2 complete; tag `v2.0.0` held back with `v1.0.0` (manual checks) |
| V3.0 | 2026-12-07 | User feedback before Phase 25: softer guitar attack (smoothed excitation, 12 ms fade-in, half-life based decay, 30 ms strum), diagram grid centred in its frame (equal margins), Settings and set editor use the full content width, session start shows only the first chord (large, "First") with the count-in above it; count-in now lasts the whole bar and ends on the next downbeat; library cards of chords in My Chords get a green border and light green fill (`--owned` tokens) |
| P25.1 | 2026-12-07 | WebDAV data file for phones/tablets: `WebDavAdapter` (HEAD/GET/PUT, Basic auth, ETag → version number, clear errors for 401/404/409/network-CORS), SyncController links either a file handle or a server (one at a time, restored on start), Settings → Data → "Connect to server…" (creates the file from local data or asks to replace local data), README: HTTPS hosting on the NAS + CORS headers. Unit tests with a fake server + e2e with a mocked server. **Manual test on the real NAS still to be done by the user** |
| P25.2 | 2026-12-07 | Microphone tuner in the Tuning dialog (YIN pitch detection `audio/pitch.ts`, median smoothing, closest string, cents meter ±50, "In tune" within 5 cents) and note recognition in note sessions ("Listen" button: holding the asked note ~200 ms shows "Correct" and reveals the answer; find-the-note accepts any octave, position tasks need the exact pitch). Unit tests with sines and synthesised plucks; e2e with an oscillator in place of the microphone |
| P25.3 | 2026-12-07 | Practice settings: tempo trainer (+N BPM every N bars or rounds up to a target; shown as "65 BPM → 100"; start tempo kept after the session), change warning (last beat before a change plays a distinct two-tone sound via a metronome hook and marks the next chord), play the chord on each change (strum when a chord becomes current). New `PracticeSettings` fields filled with defaults for older files |
| P25.4 | 2026-12-07 | Editor: chord name detection (sounding notes low → high, best matching names incl. slash chords, "Use <name>" sets title/root/type; `theory/detect.ts`), keyboard-only editing on the diagram (focusable, arrows move a visible cursor following orientation/handedness, Enter/Space place a dot or toggle o/x, 1–4/T/0 finger, X/O, position announced), Settings → Chord diagrams → Frets shown 4/5/6 (minimum; chords that need more frets still show all notes; editor window follows it) |
| P25.5 | 2026-12-07 | "Weak chords" on the Practice page (up to 6 My Chords ranked by status, how often and how long ago practised, difficulty; shuffled; uses the All chords random settings), note sessions: play the note when the answer is shown, self-check "Got it (Y)" / "Missed (N)" (manual mode moves on; a note recognised by the microphone counts as got it), per-note results on the Notes page (weakest first, reset). New `noteStats` in the document (merged per note on import, newest wins) |
| P25.6 | 2026-12-07 | Practice calendar on the log page (12 weeks, 4 shades by minutes, "Practised on N days in the last 4 weeks · N days in a row"; sessions and one-minute changes count), daily goal (Settings → Goals and reminders; Practice page shows "Today 8 of 15 min" / "Daily goal reached"), streak shown only from 2 days and never as a loss, backup reminder bar after N days without export (default 30, off = 0, counts from the first check on a device if never exported, "Later" = 7 days) |
| P25.7 | 2026-12-07 | Strumming patterns (chord sessions; presets or custom "D-DU-UDU", 2 strokes per beat, 1–4 bars; shown under the chords with arrows and "1 & 2 &", current stroke lit in time, "&" half a beat after the click), song search by title, chord diagram export as SVG or PNG from the chord page (light colours with title and white background, regardless of the theme). Version 3 complete |
| P25.8 | 2026-12-07 | FR-MC-08/09 (not in the plan's backlog, but C requirements): editable "Learned on" date on the chord page, My Chords view "By date" (newest first, grouped by month), summary line "8 chords · 1 mastered · 2 groups". All C requirements implemented; tag `v3.0.0` held back with v1/v2 (manual checks) |
| UI pass | 2026-12-07 | Final UI pass: Home page as the start page (`#/`, first nav item): today vs. daily goal, this week, days in the last 4 weeks (streak only from 2 days), total time; Practice again plus quick starts (weak chords, all chords, up to 4 sets, all notes, one-minute changes); practice calendar; last 6 sessions; My Chords by status (click filters My Chords) and recently added chords. Calendar has month and weekday labels; practice log grouped by day with day totals and coloured rating dots; round play buttons; brand mark in the sidebar (links Home); slightly warmer light neutrals, stronger page titles |
