# Notes

Contradictions between the plan and the requirements, sources, and decisions taken during implementation.

## Colour tokens (P1.1)

Contrast checked with the WCAG formula. Light-theme `--status-learning` `#b7791f` was only 3.4:1 on white, so it is `#93600f` (≥ 4.6:1 on all surfaces). Light `--status-mastered` changed from `#2e7d4f` to `#286e45` to stay ≥ 4.5:1 on `--surface-2`. All other plan colours pass as given. Added helper tokens `--border-strong`, `--accent-soft`, `--danger-contrast`, `--overlay`.

## Data model deviations (P2.1)

- `PracticeSet` is a discriminated union (`ChordPracticeSet` | `NotePracticeSet`) instead of one interface with `items: ChordSetItem[] | NoteSetItem[]`; this keeps the item type tied to `kind`. Same JSON shape.
- `PracticeSettings.revealAutomatically` added: P15.3 / FR-NT-07 need a "reveal answer automatically" option that the plan's type list doesn't contain.
- `updatedAt?` added to `Chord`, `ChordGroup` and `Song` so merge-on-import (§3.4) can prefer the newer entry.
- Sound is computed from the per-string states only. A barre is drawn and documents the fingering; the strings it covers are stored as `fretted` at the barre fret (finger = barre finger).

## Library (P6.1)

- Fingerings are hand-written standard shapes (generated from a compact table, not copied from a database) and checked by `src/data/library.test.ts`.
- The plan lists "B♭"; per D3 (sharps only) the chord is titled **A♯** (id `lib:As-maj`). Sharp roots use `s` in ids (`lib:Fs-min`, `lib:Cs-min`).
- The barre G is the second voicing (`barre`) of `lib:G-maj` rather than a separate chord.
- Beginner order: the 8 Grade 1 chords in course order (D, A, E, Em, Am, Dm, C, G), then Fmaj7, the open 7ths, Cadd9, the sus chords, F and Bm. Sources (checked 2026-12-06): justinguitar.com/begin, justinguitar.com/guitar-lessons/the-8-essential-beginner-chord-grips-b1-701, justinguitar.com/modules/chords-for-beginners. The course pages confirm A/D first, then E, Em/Am, Dm, C and G. They don't confirm where Fmaj7 comes, so it is placed after the eight.

## Barre field names (P8.1)

The plan's `Barre { fromString, toString }` uses `toString`, which shadows `Object.prototype.toString`: partial patches like `{ fret: 2 }` don't type-check against `Partial<Barre>`, and string conversion of a barre would throw. Renamed to `firstString` / `lastString` (same meaning: string indices, any order). No data had been released yet, so no migration is needed.

## V2.0 user feedback (2026-12-06)

- Dark theme changed to a blue-tinted palette based on Catppuccin Mocha (bg `#181825`, surface `#1e1e2e`, accent `#89b4fa`). axe contrast checks pass.
- Session layout: when "show next" is on in a chord session, the next chord is the main element (large name + diagram in the centre) and the current chord is shown smaller on the left ("Now"). Note sessions keep the old layout because the current prompt is what must be answered.
- The user plans a later UI finishing pass.

## Version 2 (2026-12-06)

- **Count-in** existed in the settings and the session reducer since V1 but was never passed to the session config; P22 wires it. The default stays on, so existing sets now start with one bar of count-in (switch it off per set).
- **Per-chord stats (FR-ST-02)** need to know which chords a session showed. V1 log entries don't have that, so `PracticeLogEntry.chordIds` (and `title`) are new optional fields; stats start counting with V2 sessions.
- **Session summary (FR-PV-08)**: duration, changes, tempo and an optional Hard/OK/Good rating. "Update chord status" from the summary is not implemented; the status is set on the chord detail page or with a right-click on a My Chords tile.
- **Tile context menu (FR-MC-07)** is a small dialog opened by right-click or the context-menu key, not a floating menu – simpler and fully keyboard accessible.
- **Global search** is a sidebar button plus `/`. On narrow screens (bottom bar) there is no search button yet – to be revisited with the phone layout.
- **Root highlight** draws root dots as squares (and the open-string marker as a square) in the accent colour, so it does not rely on colour alone. Default on.
- **Guitar sound** is synthesised (Karplus-Strong, D7 option B); no samples.
- Tag `v2.0.0` is held back together with `v1.0.0` until the manual checks listed in `docs/PROGRESS.md` are done.

## V3.0 user feedback (2026-12-07)

- **Count-in timing**: the reducer switched to "running" on the 4th count-in beat, so the count-in disappeared one beat early. Now all count-in beats are shown and the first chord starts on the downbeat of the next bar (chord timing is unchanged).
- **Session start**: before the first chord is played (not started / counting in) nothing is "now", so the first chord is shown large in the centre with the count-in above it. "Now" + "Next" appear once the first chord starts.
- **Diagram centring**: the diagram's SVG frame had a wider margin on the left (base-fret label) and top (o/x markers) than on the right/bottom. Margins are now mirrored so the grid sits in the middle of its box.
- **Library "In My Chords"**: green (`--owned`, `--owned-soft`) instead of the accent colour, so it does not look like a selection.

## Version 3 (2026-12-07)

- **WebDAV (P25.1)**: the sync controller compares a number per file version. WebDAV's Last-Modified has one-second resolution, so the adapter uses a hash of the ETag instead (falls back to Last-Modified, then to a hash of the content). The server must expose `ETag` via CORS (`Access-Control-Expose-Headers`), otherwise a HEAD returns no version and the adapter downloads the file to compare. Credentials are stored per device in IndexedDB in plain form (documented in the README); there is no safer place in a browser without a backend. Hosting on the NAS itself is a deployment step, described in the README – nothing in the app depends on where it is hosted.
- **Pitch detection (P25.2)** uses YIN instead of plain autocorrelation (plan said autocorrelation): guitar strings have strong overtones and plain autocorrelation often locks on an octave. No new dependency. Microphone processing turns off echo cancellation, noise suppression and auto gain, which distort a held note. The microphone only works on HTTPS or localhost.
- **Weak chords (P25.5)** has no own settings: it uses the settings of "All chords random" (one fewer dialog). The selection is computed when the session starts, so it changes as statuses and the log change.
- **Note self-check (P25.5)** is stored per pitch class (`noteStats`), not per position: "statistics per note" in FR-NT-10. Merging two files keeps, per note, the side updated last – adding counts would double count after repeated imports.
- **Strumming (P25.7)**: patterns are eighth notes (two per beat) for every time signature; 6/8 therefore has 12 slots per bar. The metronome only ticks on beats, so the "&" is lit by a timer half a beat later.
- **Diagram export (P25.7)** renders an off-screen copy inside `data-theme="light"` so the file always has dark lines on white, then copies computed styles inline (the app's CSS isn't in the file).
- **FR-MC-08 / FR-MC-09** are C requirements missing from the plan's Phase 25 list; requirements win (rule 8), so they were added as P25.8: "Learned on" date on the chord page (stored at local noon so the day doesn't shift with time zones), a third My Chords view "By date" (newest first, by month), and the summary line "8 chords · 1 mastered · 2 groups".
