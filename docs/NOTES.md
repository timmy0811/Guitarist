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
