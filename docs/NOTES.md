# Notes

Contradictions between the plan and the requirements, sources, and decisions taken during implementation.

## Colour tokens (P1.1)

Contrast checked with the WCAG formula. Light-theme `--status-learning` `#b7791f` was only 3.4:1 on white, so it is `#93600f` (≥ 4.6:1 on all surfaces). Light `--status-mastered` changed from `#2e7d4f` to `#286e45` to stay ≥ 4.5:1 on `--surface-2`. All other plan colours pass as given. Added helper tokens `--border-strong`, `--accent-soft`, `--danger-contrast`, `--overlay`.

## Data model deviations (P2.1)

- `PracticeSet` is a discriminated union (`ChordPracticeSet` | `NotePracticeSet`) instead of one interface with `items: ChordSetItem[] | NoteSetItem[]`; this keeps the item type tied to `kind`. Same JSON shape.
- `PracticeSettings.revealAutomatically` added: P15.3 / FR-NT-07 need a "reveal answer automatically" option that the plan's type list doesn't contain.
- `updatedAt?` added to `Chord`, `ChordGroup` and `Song` so merge-on-import (§3.4) can prefer the newer entry.
- Sound is computed from the per-string states only. A barre is drawn and documents the fingering; the strings it covers are stored as `fretted` at the barre fret (finger = barre finger).
