# Guitarist – Requirements & Decision Paper

> **Status:** v0.2 (2026-12-06) – all decisions in Part B taken; Songs tab and UI style requirements added. The implementation plan lives in `IMPLEMENTATION_PLAN.md`.
>
> Not an implementation plan. This document describes *what* the application is and does, and lists the decisions that still need to be made.
>
> **How to use this document:**
> 1. Go through **Part B – Decision Paper**. Each decision has options, a recommendation, and a `Decision:` line. Tick or write your choice there.
> 2. Go through **Part C – Requirements**. Every requirement has an ID and a priority. Change priorities, delete things you don't want, add your own.
> 3. When every `Decision:` line is filled in and the open questions in **Part E** are answered, this document is the specification.

---

## Part A – Overview

### A.1 Purpose

Guitarist is a free practice companion for beginner guitarists. It does **not** teach guitar (there are no lessons or videos). It helps you:

- keep track of the chords (and notes) you have learned,
- look up and create chord diagrams,
- practice switching between chords and finding notes on the fretboard, with a metronome, in random or fixed order.

### A.2 Guiding principles

| # | Principle | Meaning |
|---|-----------|---------|
| P1 | **No paywall, no account** | Every feature is free. Nothing requires signing up or being online. |
| P2 | **Your data stays yours** | Data is stored on your device. You can export it to a file and import it again (backup, moving to another device). |
| P3 | **Usable with a guitar in your hands** | During practice your hands are busy. Big text, big buttons, keyboard shortcuts, screen doesn't go to sleep, minimal clicking. |
| P4 | **Beginner-friendly** | Sensible defaults, short explanations of music terms where they appear, nothing that requires theory knowledge to get started. |
| P5 | **Small and focused** | Do a few things well instead of everything halfway. |

### A.3 Target user

- A beginner guitarist (initially: you) practicing alone at home.
- Plays a standard 6-string guitar (acoustic or electric) in standard tuning (E A D G B E).
- Has a computer and/or phone/tablet nearby while practicing.
- Knows a handful of chords, learns new ones over time.

### A.4 Glossary (for beginners)

| Term | Meaning |
|------|---------|
| **Chord diagram** (also "chord chart", "chord box") | The little grid picture that shows where to put your fingers. Vertical lines = strings, horizontal lines = frets. What you called "guitar tabs" in your notes is usually called a *chord diagram*. |
| **Tab / Tablature** | A different notation: six horizontal lines with fret numbers on them, read left to right like text. Used for melodies and riffs. Not the main focus of this app. |
| **Fret** | The metal bars on the neck. "2nd fret" = the space just behind the 2nd metal bar. (You wrote "thread" — the word is *fret*.) |
| **String numbering** | String 6 = thickest (low E), string 1 = thinnest (high E). |
| **Open string (o)** | String is played without pressing any fret. |
| **Muted string (x)** | String is not played (or is dampened). |
| **Finger numbers** | 1 = index, 2 = middle, 3 = ring, 4 = pinky, T = thumb. |
| **Barre** | One finger presses several strings on the same fret (e.g. F major). |
| **Root note** | The note a chord is named after: the *C* in C, Cm, C7, Cmaj7. |
| **Chord quality / type** | The "flavour" of a chord: major, minor (m), seventh (7), major seventh (maj7), suspended (sus2/sus4), add9, … |
| **Voicing** | One specific way to play a chord. The same chord (e.g. G) can be played in several places on the neck → several voicings. |
| **Base fret / position** | For chords higher up the neck, the diagram starts at a fret other than 1, shown as e.g. "5fr". |
| **Capo** | A clamp placed across the neck that raises the pitch of all strings. |
| **BPM** | Beats per minute – the metronome tempo. |
| **Time signature** | How many beats make a bar (measure). 4/4 = four beats per bar; most pop/rock songs. |
| **Chord substitution** | Using one chord in place of another because they sound similar / fulfil the same role (e.g. C ↔ Cmaj7 ↔ Cadd9, or Am ↔ C). This is what you described as "chaining chords that can be used interchangeably". |
| **Enharmonic** | Two names for the same note, e.g. C♯ = D♭. |
| **Natural notes** | The notes without ♯/♭: C D E F G A B. |

> Side note on naming: "Dsus7" as written in your notes would usually be written **D7sus4** (a D7 chord where the 3rd is replaced by the 4th). The app should accept any title you type, but the built-in library will use standard names.

---

## Part B – Decision Paper

Each decision: context → options → recommendation → your decision.

---

### D1 – Platform: Web app or native desktop app?

**Context.** You practice with a guitar in your hands. The device running the app will sit on a desk, a music stand, or your lap. You need: reliable metronome timing, sound output, offline use, no install hassle, and maybe phone/tablet use later.

**Options.**

| | **A. Web app as PWA** (Progressive Web App) | **B. Native desktop app** (e.g. Electron/Tauri, Qt, .NET) | **C. Native mobile app** (Android/iOS) |
|---|---|---|---|
| Runs on | Any device with a modern browser: Linux, Windows, Mac, Android, iPad/iPhone | Only the desktop OS it is built for (cross-platform possible with Electron/Tauri) | Only phones/tablets |
| Install | Open URL; optionally "Install" → gets own window + icon | Download & install a package per OS | App store or sideloading |
| Offline | Yes, after first load (service worker) | Yes | Yes |
| Data storage | In the browser (IndexedDB); export/import as file | Files on disk | On device |
| Metronome timing | Web Audio API is sample-accurate when scheduled correctly – good enough for practice | Very good | Very good |
| Microphone (for a tuner, later) | Yes (Web Audio) | Yes | Yes |
| Screen stays awake | Yes (Wake Lock API) | Yes | Yes |
| Hosting | Free static hosting (e.g. GitHub Pages) or run locally | None needed | Store fees (iOS: yearly fee) |
| Effort to build | Lowest; one codebase for every device | Medium | Medium-high; iOS needs a Mac |
| Approachability for a learning developer | High – HTML/CSS/JS/TypeScript, huge amount of learning material | Medium | Lower |
| Risk | Browser storage could be wiped if you clear site data → mitigated by export/backup | Must maintain builds per OS | Store policies |

**Recommendation: A – Web app, built as an installable, offline-capable PWA, with all data stored locally.**

Reasons:
1. **Practice happens wherever the guitar is.** A phone or tablet on a music stand is often more practical than a laptop. A PWA covers desktop *and* phone/tablet with one codebase. A desktop app would lock you to the computer.
2. **No server needed.** All data lives on the device; the app can be hosted for free as static files, or just run locally. This fits P1 (no paywall, no account) perfectly.
3. **Everything the app needs exists in the browser**: precise audio (metronome, chord playback), SVG graphics (chord diagrams), offline mode, keeping the screen awake, microphone (tuner later).
4. **Lowest effort and most approachable.** Web technologies are the most widely documented. If you ever want a "real" desktop app, a PWA can later be wrapped (e.g. with Tauri) without a rewrite.

Downside to accept: data lives per browser per device. Without sync (see D2), the phone and the laptop each have their own data. Export/import bridges this.

**Decision:** `[X] A – PWA   [ ] B – Native desktop   [ ] C – Native mobile   [ ] Other: ______`

---

### D2 – Data storage & synchronisation between devices

**Options.**
- **A. Local only + manual export/import** (JSON file). Zero infrastructure. You move data between devices by exporting/importing.
- **B. Local + sync via a file you control** (e.g. save the export into a cloud folder like Google Drive / Nextcloud / Syncthing and re-import). Same as A, just a workflow.
- **C. Own backend with accounts.** Real sync, but needs a server, accounts, hosting costs, privacy handling. Contradicts P1/P2.

**Recommendation: A** (B is simply a usage pattern of A). Add an optional reminder like "Last backup: 23 days ago".

**Decision:** `[ ] A   [ ] B   [ ] C   [X] Other: Be able to choose the location of the safe so i can select a place on a NAS that several devices can access to`

---

### D3 – Note naming: B or H? Sharps or flats?

**Context.** In German-speaking countries the note "B" is called **H**, and "B♭" is called **B**. Many beginner books follow the local convention. Also: should black-key notes be shown as sharps (C♯) or flats (D♭)?

**Options.**
- **A. International (C D E F G A B)**, sharps by default.
- **B. German (C D E F G A H)**, sharps by default.
- **C. Setting** – the user chooses naming system *and* sharp/flat preference; the app converts everywhere (grid, diagrams, practice).

**Recommendation: C**, default to whatever you are used to from your learning material.

**Decision:** `[X] A   [ ] B   [ ] C – default: ______`

---

### D4 – Layout of the "My Chords" grid

**Context.** You described: one row per note (E, C, D …) with the chords of that note next to it. The open question is how the chords within a row are arranged.

**Options.**
- **A. Fixed columns per chord type.** Rows = root notes (C, C♯, D, … B), columns = chord types (Major, Minor, 7, maj7, m7, sus2, sus4, add9, other). Empty cells stay empty. *Pro:* very structured, you see the "gaps" in your knowledge at a glance. *Con:* lots of empty space as a beginner; wide on phones.
- **B. Free-flowing rows.** Rows = root notes, chords simply listed left to right in a row (sorted by type). Rows without chords are hidden (toggle to show). *Pro:* compact, works on phones. *Con:* less of a "map".
- **C. Both**, switchable (Grid view / Compact view).

**Recommendation: B as default, A as an optional "map" view later (→ C long-term).**

**Decision:** `[ ] A   [ ] B   [ ] C   [X] Other: Like C but i can also hide all columns at once in which i got no chord at all, so i can also have a view that is structured but just big enough for the needed chords`

Sub-decision – row order:
`[ ] Chromatic (C C♯ D D♯ E F …)   [ ] Alphabetical starting at A   [X] Starting at E (guitar-centric: E F F♯ G …)   [ ] Only natural notes, sharps/flats grouped under them`

---

### D5 – "Chord groups" (interchangeable chords): what exactly are they?

**Context.** You want to link chords that "sound somewhat similar and can be used in equal positions". Musically these are **substitutions**. There are two possible models:

- **A. Groups (sets).** A group has a name (e.g. "C family") and contains chords (C, Cmaj7, Cadd9). All members are interchangeable with each other. A chord can be in several groups.
- **B. Links (pairs).** Chord X links to chord Y with an optional note ("Am can replace C, softer/sadder"). Links are not necessarily symmetric.
- **C. Chains / ordered list** ("C → Cmaj7 → C7 – gradually more tension"). Order matters.

**Recommendation: A (Groups)**, with an optional free-text note per group. It is the simplest model and matches "used interchangeably". Show groups both in the chord detail view and as a visual connector/badge in the grid.

**What groups are used for** (to be decided which apply):
- `[X]` Shown in chord details ("can be replaced by …")
- `[X]` Practice option "Substitution mode": instead of the shown chord you may play any chord of its group (the app shows the alternatives)
- `[ ]` Practice option "Variation": the app randomly replaces a chord by a member of its group
- `[X]` Built-in suggestion list of common substitutions the user can accept

**Decision:** `[X] A – Groups   [ ] B – Links   [ ] C – Ordered chains`

---

### D6 – What is a "note" in note practice?

**Context.** You want the same practice modes for "single notes". For guitarists that can mean several things:

- **A. Note name only.** The app shows "G" – you find and play *any* G on the fretboard (or all Gs).
- **B. Note on a given string.** The app shows "G on string 5" – you find the fret.
- **C. Fretboard position.** The app shows a position (string 3, fret 2) on a mini-fretboard – you name/play the note (reverse direction).
- **D. Short sequences / melody snippets** as tab.

"Learned notes" would then be stored as notes per string/position ("I know all natural notes on strings 6 and 5 up to fret 12").

**Recommendation: support A, B and C as three note-practice *types*** (they are the classic fretboard-learning exercises and share most of the logic). D is out of scope (that's a tab player, a different app).

**Decision:** `[X] A   [X] B   [X] C   [ ] D` (multiple allowed)

---

### D7 – Should the app produce sound for chords/notes?

**Context.** Hearing what a chord *should* sound like helps a beginner check themselves.

**Options.**
- **A. No sound** except the metronome.
- **B. Synthesized guitar sound** (generated in the browser, "plucked string" algorithm). Free, no files, sounds decent, not like a real guitar.
- **C. Recorded samples** of a real guitar (one sample per string/fret). Sounds best, needs freely licensed audio files (~ a few MB).

**Recommendation: B for the first version** (works with user-created chords automatically), C as a later improvement.

**Decision:** `[ ] A   [X] B   [ ] C`

---

### D8 – Do chords in practice sets have to be "learned" first?

**Context.** You wrote that practice sets can contain "learned **or new** chords".

**Options.**
- **A.** Sets can contain any chord from the library or your own; adding it to a set does *not* mark it as learned.
- **B.** Adding a chord to a set automatically adds it to "My Chords" with status "Learning".
- **C.** Only learned chords can be added.

**Recommendation: B**, combined with a status per chord (see FR-MC-07: *Learning → Comfortable → Mastered*). Then "My Chords" honestly shows what you are working on, and "All chords random" can be filtered by status.

**Decision:** `[X] A, but when selecting a chord for practice i can filter for learned chords   [ ] B   [ ] C`

---

### D9 – Handedness and diagram orientation

**Options.**
- **A.** Right-handed, vertical diagrams only (the standard in most books).
- **B.** Setting for left-handed (mirrored diagrams) and/or horizontal orientation (like looking down at the neck).

**Recommendation: B, with right-handed/vertical as default.** Cheap to add if planned from the start, expensive later.

**Decision:** `[ ] A   [X] B`

---

### D10 – Tunings and capo

**Options.**
- **A.** Standard tuning only, no capo.
- **B.** Standard tuning, plus a capo setting in practice (shows "Capo 2" and the sounding chord names).
- **C.** Arbitrary tunings (Drop D, DADGAD, …) per chord and globally.

**Recommendation: A for the first version**, but store the tuning with every chord so B/C can be added later without migrating data.

**Decision:** `[ ] A   [X] B   [ ] C`

---

### D11 – Built-in chord library: how big, and where does it come from?

**Options.**
- **A. Small curated set (~40–60 chords)**: the common open chords and the most important barre chords. Hand-checked.
- **B. Large generated set (hundreds/thousands of voicings)** from an open-licensed chord database.
- **C. A + optional import** of a larger database later.

**Recommendation: A first (→ C).** Beginners need the ~30 most common chords done right much more than 2,000 voicings. The content must be freely licensed or self-made.

**Decision:** `[X] A   [ ] B   [ ] C`

---

### D12 – App language

**Options:** `[X] English only   [ ] German only   [ ] Both, switchable (more effort; all texts must be translatable)`

**Recommendation:** English UI, but prepared for translation from the start (texts not hard-coded).

**Decision:** ______

---

### D13 – Open source / licence

**Context.** Not required, but since the motivation is "no paywall", publishing the code could help others.

**Options:** `[X] Private project   [ ] Open source (e.g. MIT / GPL-3.0)   [ ] Decide later`

**Decision:** ______

---

## Part C – Functional Requirements

**Priority legend:**
- **M** – Must (first usable version)
- **S** – Should (soon after, high value)
- **C** – Could (nice to have, later)
- **W** – Won't (explicitly not planned, listed to avoid scope creep)

### C.1 Navigation & general

| ID | Requirement | Prio |
|----|-------------|------|
| FR-GEN-01 | The app has main areas: **My Chords**, **Library**, **Practice**, **Notes** (fretboard), **Songs**, **Settings**. On desktop as tabs/sidebar, on phone as bottom navigation. | M |
| FR-GEN-02 | The app works fully offline after the first start. | M |
| FR-GEN-03 | All data is saved automatically (no "Save" button needed except in editors). | M |
| FR-GEN-04 | Export all data to one file; import it again (replace or merge). | M |
| FR-GEN-05 | **Light (bright) and dark mode.** Follows the system setting by default; can be forced to light or dark in Settings. Both modes are first-class (equal contrast and polish). | M |
| FR-GEN-10 | **Calm, plain visual style** (see Part D, NFR-12): no glow, neon, gradients, glassmorphism or heavy shadows; no decorative or marketing text ("This app stimulates your senses", welcome banners, slogans). Text in the UI is limited to labels, values, short hints and error messages. | M |
| FR-GEN-11 | **Storage location (D2):** the user can choose a data file location (e.g. a folder on a NAS mounted on the PC). The app reads from and writes to that file automatically so several devices can share the same data. If the file was changed by another device since it was last read, the app reloads it (or asks if both sides changed). Browsers that can't do this fall back to manual export/import. | M |
| FR-GEN-06 | Undo for destructive actions (deleting a chord, set or group) – at least "Undo" in a short notification. | S |
| FR-GEN-07 | Global search: type "Am" or "sus" to find chords in My Chords and Library. | S |
| FR-GEN-08 | First-start experience: offers to add a starter pack of beginner chords (E, Em, A, Am, D, Dm, C, G) to My Chords, or start empty. | S |
| FR-GEN-09 | Backup reminder after N days without export (N configurable, can be disabled). | C |

### C.2 Chord diagram (display component)

Used everywhere a chord is shown (grid, library, practice, editor preview).

| ID | Requirement | Prio |
|----|-------------|------|
| FR-DIA-01 | Shows: title, 6 strings, a configurable number of frets (default 5), the nut (thick line) when starting at fret 1, or the base fret label (e.g. "5fr") otherwise. | M |
| FR-DIA-02 | Above each string: **o** (open), **x** (muted), or nothing (fretted). | M |
| FR-DIA-03 | Fretted notes as dots; optional finger number inside the dot. | M |
| FR-DIA-04 | Barres drawn as a bar across the involved strings. | M |
| FR-DIA-05 | Optional: note names below the strings (e.g. E B G D A E → the sounding notes of the chord). | S |
| FR-DIA-06 | Optional: highlight the root note (different dot colour/shape). | S |
| FR-DIA-07 | Scales cleanly from thumbnail (grid) to full-screen (practice), always sharp (vector graphics). | M |
| FR-DIA-08 | Click/tap on the diagram → play the chord (strummed) if sound is enabled (D7). | S |
| FR-DIA-09 | Left-handed mirroring and horizontal orientation (D9). | S |
| FR-DIA-10 | Export a diagram as image (PNG/SVG) e.g. to print a cheat sheet. | C |
| FR-DIA-11 | Print view: all of My Chords on one page as a cheat sheet. *(Not wanted – see Part G, Q7.)* | W |

### C.3 Chord diagram editor

| ID | Requirement | Prio |
|----|-------------|------|
| FR-ED-01 | Create a new chord from scratch, or **duplicate** an existing chord (library or own) and modify it. | M |
| FR-ED-02 | **Title** – free text (e.g. "D7sus4", "My weird G"). | M |
| FR-ED-03 | **Root note** – picked from a list (C … B), used to place the chord in the My Chords grid. Suggested automatically from the title if recognisable. | M |
| FR-ED-04 | **Chord type** – picked from a list (Major, Minor, 7, maj7, m7, dim, aug, sus2, sus4, 7sus4, add9, 6, m6, 9, power chord (5), Other). Suggested from title. | M |
| FR-ED-05 | **Per string**: state = muted / open / fretted; if fretted: fret number; finger (1, 2, 3, 4, T, or none). | M |
| FR-ED-06 | **Interaction**: click on a fret position on the diagram to place/move/remove a dot; click above the string to toggle o/x; select a finger with a number key or a small picker. | M |
| FR-ED-07 | **Barre**: define fret, finger and string range (e.g. finger 1, fret 1, strings 6–1). Multiple barres allowed (rare, but exists). | M |
| FR-ED-08 | **Base fret** – the diagram can start at any fret (1–15); the editor shifts the view automatically when dots are placed beyond the visible range. | M |
| FR-ED-09 | **Number of visible frets** – 4, 5 (default) or 6. | C |
| FR-ED-10 | **Live preview** of the final diagram while editing. | M |
| FR-ED-11 | **Play** button to hear the chord as currently edited (D7). | S |
| FR-ED-12 | **Validation & hints** (warnings, never blocking): no string played at all; same finger on two different frets (without a barre); fretted string without finger assignment; span wider than ~5 frets ("hard to reach"). | S |
| FR-ED-13 | **Chord name detection**: shows which notes the chord contains (e.g. "D – F♯ – A – C") and suggests a name ("looks like D7"). | C |
| FR-ED-14 | Optional fields: **notes/tips** (free text, e.g. "keep thumb behind the neck"), **difficulty** (1–5), **tags**, **source** (e.g. "from lesson 4"). | S |
| FR-ED-15 | Multiple **voicings** under one chord: e.g. "G" has voicing 1 (open), voicing 2 (barre at fret 3). One voicing is marked as "my default". | S |
| FR-ED-16 | Keyboard-only editing (arrows to move between strings/frets, number keys for fingers, X/O keys). | C |
| FR-ED-17 | Library chords cannot be edited directly; editing creates a personal copy. | M |
| FR-ED-18 | Tuning stored with the chord (default standard). | M |

### C.4 Chord library

| ID | Requirement | Prio |
|----|-------------|------|
| FR-LIB-01 | Built-in library of common chords (size per D11), each with correct fingering. | M |
| FR-LIB-02 | Browse by root note and type; search by name. | M |
| FR-LIB-03 | Mark chords as "beginner" / "common" so a beginner sees the important ones first. | S |
| FR-LIB-04 | "Add to My Chords" from the library with one click (optionally choosing the status, see FR-MC-07). | M |
| FR-LIB-05 | Your own created chords appear in the library under "My creations" and can be reused. | M |
| FR-LIB-06 | Built-in suggestion of common substitution groups (e.g. C / Cmaj7 / Cadd9; Am / Am7; G / G6 / Em7). | S |

### C.5 Tab "My Chords"

| ID | Requirement | Prio |
|----|-------------|------|
| FR-MC-01 | Shows all chords you have learned (or are learning), arranged as a grid: **one row per root note**, chords of that root next to each other (layout per D4). | M |
| FR-MC-02 | Each cell shows the diagram (thumbnail) and the title. | M |
| FR-MC-03 | "Add chord" opens a choice: **Pick from library** or **Create new** (opens the editor). | M |
| FR-MC-04 | Clicking a chord opens a **detail view**: large diagram, play button, notes, voicings, groups it belongs to, practice statistics, buttons Edit / Remove from My Chords / Add to practice set. | M |
| FR-MC-05 | Remove a chord from My Chords (does not delete it from the library or from your creations). | M |
| FR-MC-06 | Per D4: two views, **Grid** (rows = root notes starting at E: E F F♯ G G♯ A A♯ B C C♯ D D♯; columns = chord types) and **Compact** (chords listed per row). Toggles: **hide empty rows** and **hide empty columns** (columns of chord types you have no chord in), so the grid stays structured but only as big as needed. | M |
| FR-MC-07 | **Learning status** per chord: *Learning*, *Comfortable*, *Mastered* (shown as a colour/badge). Filter the grid by status. | S |
| FR-MC-08 | "Date learned" stored automatically, editable. Optional sorting by date. | C |
| FR-MC-09 | Count summary at the top ("14 chords · 3 mastered · 2 groups"). | C |

### C.6 Chord groups (interchangeable chords)

Model per D5. Assuming *Groups*:

| ID | Requirement | Prio |
|----|-------------|------|
| FR-GRP-01 | Create a group with a name (e.g. "Bright C sounds") and optional description. | M |
| FR-GRP-02 | Add/remove chords to/from a group, from the group editor or from a chord's detail view. | M |
| FR-GRP-03 | A chord can belong to several groups. | M |
| FR-GRP-04 | Groups are visible in My Chords (badge/colour on member chords; hovering/selecting one highlights the others) and in chord details ("Can be replaced by: …"). | M |
| FR-GRP-05 | Overview list of all groups with their members. | S |
| FR-GRP-06 | Practice uses groups as decided in D5 (substitution mode / variation). | S |

### C.7 Tab "Practice" – chord practice

#### C.7.1 Practice sources (what is practiced)

| ID | Requirement | Prio |
|----|-------------|------|
| FR-PR-01 | **All chords random**: all chords in My Chords, random order. Optional filter by learning status (e.g. exclude "Mastered"). | M |
| FR-PR-02 | **Custom practice sets**: user-created, with a customisable **title**, a selection of chords (from My Chords and/or library, see D8) and an **order mode**. Adding a chord to a set does **not** mark it as learned; the chord picker has a filter "Only my chords". | M |
| FR-PR-03 | Create, rename, edit, duplicate, delete sets. | M |
| FR-PR-04 | **Order modes**: *In order* (as arranged, loops), *Random* (true random, may repeat but never the same chord twice in a row), *Shuffle* (each chord once per round, then reshuffled). | M |
| FR-PR-05 | In a set, chords can be reordered by drag & drop; the same chord can appear multiple times (to model a song progression, e.g. G – D – Em – C). | M |
| FR-PR-06 | Optional per-chord duration within a set (e.g. G for 2 bars, D for 1 bar) – needed for real song progressions. | S |
| FR-PR-07 | **Chord pair mode ("one-minute changes")**: pick two chords; switch between them as often as possible in 60 s; enter/count the number of changes; result is stored and shown as progress over time. This is a widely used beginner exercise. | S |
| FR-PR-08 | **Weak chords mode**: practice the chords with the lowest status / least practiced / marked as difficult. | C |
| FR-PR-09 | Quick-start: "Practice again" for the last-used set with the last settings. | S |

#### C.7.2 Practice settings (available in every mode)

Settings are stored per set (and a default for "All chords random"), so each set remembers its tempo etc.

| ID | Requirement | Prio |
|----|-------------|------|
| FR-PS-01 | **Metronome** on/off. The metronome/session pauses when the app is hidden (other tab or app) – see Part G, Q5. | M |
| FR-PS-02 | **Tempo** 30–240 BPM: slider, +/– buttons (±1 and ±5), direct input, and **tap tempo**. | M |
| FR-PS-03 | **Time signature**: 2/4, 3/4, 4/4 (default), 6/8. | S |
| FR-PS-04 | **Accent on beat 1** (different sound), on/off. | S |
| FR-PS-05 | Metronome **volume** and **sound** (click, wood block, beep). | S |
| FR-PS-06 | **Visual beat indicator** (flashing dots/bar), usable with sound off. | M |
| FR-PS-07 | **Chord change interval**: change chord every N beats or N bars (default: every 1 bar = 4 beats). | M |
| FR-PS-08 | **Advance mode**: *Automatic* (with metronome timing) or *Manual* (press space/tap screen/click to go to the next chord – for when you are still slow). | M |
| FR-PS-09 | **Count-in**: one bar of clicks before the first chord. | S |
| FR-PS-10 | **Show next chord**: on/off. Shows the upcoming chord's name (and diagram, see FR-PS-11) smaller next to the current one. | M |
| FR-PS-11 | **Hide diagrams**: separately for *current* and *next* chord. With diagrams hidden, only the name is shown (tests memory). Option "reveal on tap". | M |
| FR-PS-12 | **Session length**: unlimited, N minutes, or N chords/rounds. | S |
| FR-PS-13 | **Tempo trainer (speed-up)**: start at X BPM, increase by Y BPM every Z bars/rounds until a target BPM. | C |
| FR-PS-14 | **Change warning**: the last beat before a change is highlighted/sounds different so you can prepare the switch. | C |
| FR-PS-15 | **Play chord sound** on each change (reference sound, D7). | C |
| FR-PS-16 | **Capo** (D10): set a capo fret (0–12) for a session; the screen shows "Capo n" and, in smaller text, the sounding chord name (e.g. shape G with capo 2 → sounds A). | S |
| FR-PS-17 | **Substitution mode** (D5): under the current chord, the other members of its group(s) are listed as allowed alternatives. | S |

#### C.7.3 Practice screen

| ID | Requirement | Prio |
|----|-------------|------|
| FR-PV-01 | Large, readable from ~1–2 m: current chord name + diagram dominate the screen. | M |
| FR-PV-02 | Next chord shown smaller (if enabled). | M |
| FR-PV-03 | Controls: Start/Pause, Stop, Previous/Next chord, tempo +/–, toggle diagrams, toggle metronome – reachable without leaving the screen. | M |
| FR-PV-04 | Keyboard shortcuts: Space = start/pause (or next in manual mode), ←/→ = previous/next, ↑/↓ = tempo, H = hide/show diagrams, M = metronome on/off, Esc = stop. Also works with a Bluetooth page-turner pedal (these send arrow/page keys). | M |
| FR-PV-05 | Screen is kept awake during a session. | M |
| FR-PV-06 | Full-screen mode. | S |
| FR-PV-07 | Progress display: elapsed time, chord x of y / round n. | S |
| FR-PV-08 | **Session summary** at the end: duration, number of chord changes, tempo used; optionally rate how it went and update chord status. | S |

### C.8 Note practice (fretboard)

Mirrors the chord practice (C.7) for single notes, scoped per D6.

| ID | Requirement | Prio |
|----|-------------|------|
| FR-NT-01 | **My Notes** overview: a fretboard view (6 strings × 12–15 frets) where you mark which notes/positions you know. Alternative quick-select: "all natural notes on string 6, frets 0–12". | M |
| FR-NT-02 | **Practice type A – Find the note**: shows a note name; you play it anywhere (or all occurrences). | M |
| FR-NT-03 | **Practice type B – Note on string**: shows note name + string; you find the fret. | M |
| FR-NT-04 | **Practice type C – Name the position**: shows a position on a mini fretboard; you name/play the note. | S |
| FR-NT-05 | **All notes random**, **custom note sets** (title, selection, order mode) – same as FR-PR-01…05. | M |
| FR-NT-06 | All practice settings from C.7.2 apply (metronome, tempo, change interval, manual/auto advance, show next, hide answer). For notes, "hide diagram" means: hide the **fretboard position** of the answer. | M |
| FR-NT-07 | **Reveal answer** after a delay or on tap (show position(s) on the fretboard). | M |
| FR-NT-08 | Restrict range: which strings, which frets, natural notes only or including ♯/♭. | M |
| FR-NT-09 | Play the note sound on reveal (D7). | C |
| FR-NT-10 | Self-check: after reveal, tap "I got it" / "Missed" → statistics per note. | C |
| FR-NT-11 | Microphone check: the app listens and recognises whether you played the right note. | C (later; see FR-TUN) |

### C.9 Progress & statistics

| ID | Requirement | Prio |
|----|-------------|------|
| FR-ST-01 | Practice log: date, duration, mode/set, tempo. | S |
| FR-ST-02 | Per chord: times practiced, last practiced, highest tempo used. | S |
| FR-ST-03 | One-minute-changes history per chord pair, as a simple chart. | S |
| FR-ST-04 | Practice calendar / streak (days practiced). Must stay encouraging, never nagging. | C |
| FR-ST-05 | Daily goal (e.g. 15 min) – optional. | C |

### C.10 Extra tools

| ID | Requirement | Prio |
|----|-------------|------|
| FR-TUN-01 | **Tuner** using the microphone (shows note and how sharp/flat). Every practice session starts with tuning; having it built in avoids switching apps. | C |
| FR-TUN-02 | Reference tones for each string (works without microphone). | S |
| FR-STR-01 | **Strumming patterns** (e.g. D – D U – U D U) shown below the chord in practice, synchronised with the metronome. | C |

### C.10a Tab "Songs"

A plain list of links to songs/diagrams found online. Deliberately simple: no thumbnails, no previews, no embedded content.

| ID | Requirement | Prio |
|----|-------------|------|
| FR-SONG-01 | The Songs tab shows a list of entries. Each entry shows **title**, the **chords needed** (as short names, e.g. "G · D · Em · C") and a link that opens the **URL** in a new browser tab. | M |
| FR-SONG-02 | **Add** an entry: title (required), URL (required, must be a valid http/https address), chords (pick from library and own chords; zero or more). | M |
| FR-SONG-03 | **Delete** an entry (with confirmation or undo). | M |
| FR-SONG-04 | **Edit** an existing entry (same form as add). | S |
| FR-SONG-05 | Chords of a song that are not in My Chords are visually marked (e.g. outlined instead of filled + text "not learned"). | S |
| FR-SONG-06 | Filter/search the list by title. | C |

### C.11 Settings

| ID | Requirement | Prio |
|----|-------------|------|
| FR-SET-01 | Note naming is fixed to international names with sharps (C C♯ D … B), per D3 – no setting needed. | — |
| FR-SET-02 | Theme (system / light / dark). | M |
| FR-SET-08 | Data file location (FR-GEN-11): choose / change / disconnect the data file; shows the current file and last save time. | M |
| FR-SET-03 | Default practice settings (tempo, time signature, change interval, sounds). | M |
| FR-SET-04 | Handedness / diagram orientation (D9). | S |
| FR-SET-05 | Show finger numbers in diagrams: on/off. | S |
| FR-SET-06 | Language (D12): English only – no setting. | — |
| FR-SET-07 | Export / import / reset all data. | M |

### C.12 Explicitly out of scope (W)

| ID | Not planned |
|----|-------------|
| W-01 | Lessons, videos, courses. |
| W-02 | User accounts, cloud sync, social features, sharing within the app. |
| W-03 | Ads, in-app purchases, tracking/analytics. |
| W-04 | Full tablature editor / tab player / sheet music. |
| W-05 | Instruments other than 6-string guitar (bass, ukulele) – *could* be reconsidered if tunings (D10) are generalised. |
| W-06 | AI-based play-along or audio accompaniment. |

---

## Part D – Non-functional Requirements

| ID | Requirement |
|----|-------------|
| NFR-01 | **Timing accuracy:** metronome clicks must not drift or stutter, even if the screen is busy or the device is slow. Deviation imperceptible (target < 5 ms). |
| NFR-02 | **Latency of controls:** tapping "next", pause, or tempo change reacts immediately (< 100 ms). |
| NFR-03 | **Readability:** practice screen readable from 1–2 m on a laptop/tablet; good contrast in both themes. |
| NFR-04 | **Responsive:** usable on phone (portrait), tablet (landscape on a music stand) and desktop. |
| NFR-05 | **Offline:** all features work without an internet connection. |
| NFR-06 | **Privacy:** no data leaves the device; no trackers; microphone only used when the tuner/recognition is actively opened, never recorded or stored. |
| NFR-07 | **Data safety:** auto-save; export format is human-readable (JSON), versioned, and stays importable by future versions. |
| NFR-08 | **Performance:** app starts in < 2 s; a grid with 200 chords scrolls smoothly. |
| NFR-09 | **Accessibility:** full keyboard navigation; chord diagrams have a text alternative (e.g. "C major: x 3 2 0 1 0"); colour is never the only carrier of information (learning status also uses icons/text). |
| NFR-10 | **Maintainability:** chord data separated from code; built-in library stored as data files that can be extended without code changes. |
| NFR-11 | **Licensing of content:** all built-in chord data, sounds and icons must be self-made or freely licensed. |
| NFR-12 | **Visual style:** neutral colours plus one accent colour; flat surfaces separated by thin borders, not shadows; no glow, neon, gradients, blur/glass effects or animated backgrounds; animations only where they carry meaning (beat indicator) and short (≤150 ms); no emojis as decoration; no hero sections, slogans, or descriptive filler text. Empty states are one short sentence plus the relevant action button. The app should look like a well-made tool, not a demo. |

---

## Part E – Data the app needs to keep (conceptual)

Not a database design – just the "things" and what describes them, to make sure nothing is forgotten.

| Thing | Described by |
|-------|--------------|
| **Chord** | title, root note, chord type, voicings (≥1), tuning, notes/tips, difficulty, tags, source (library / own), created date |
| **Voicing** | per string: muted/open/fret + finger; barres (fret, finger, from string, to string); base fret; is-default |
| **My Chords entry** | reference to a chord (+ chosen voicing), learning status, date learned |
| **Chord group** | name, description, member chords |
| **Known notes** | set of fretboard positions (string + fret) and/or note names |
| **Practice set** | title, type (chord/note), items (ordered, with optional duration), order mode, practice settings |
| **Practice settings** | metronome on/off, BPM, time signature, accent, sound, volume, change interval, advance mode, count-in, show next, hide current/next diagram, session length, tempo trainer |
| **Practice session (log)** | date, duration, set/mode, settings used, number of changes, optional rating |
| **One-minute-changes result** | chord A, chord B, date, count |
| **Song** | title, URL, list of chords needed, created date |
| **App settings** | theme, handedness, diagram orientation, default practice settings, last backup date (the data file handle itself is stored per device, not in the shared data) |

---

## Part F – Suggested release scope

Proposal, adjust together with the priorities above.

**Version 1 – "Usable for daily practice"** (all **M** items)
- My Chords grid, library (~40–60 chords), chord editor (incl. barres, fingers, base fret)
- Chord groups (basic)
- Practice: all random + custom sets, order modes, metronome, show next, hide diagrams, manual/auto advance, keyboard shortcuts
- Note practice types A and B
- Songs tab (list, add, delete)
- Light/dark mode, plain visual style
- Data file location (NAS), export/import, offline

**Version 2 – "Practice smarter"** (most **S** items)
- Chord sound, learning status, one-minute changes, statistics, count-in, accent, session summary, reference tones, voicings

**Version 3 – "Extras"** (**C** items)
- Tuner, strumming patterns, songs, tempo trainer, name detection, microphone note recognition, printing

---

## Part G – Open questions

1. On which device do you expect to practice most often: laptop/desktop, phone, or tablet? (Influences D1 and layout priorities.)
    - Desktop PC, later Mobile Smartphone or Tablet
2. Do you follow a specific book/course/YouTube teacher? Their chord order and naming could shape the starter pack and D3.
    - I follow Justing Guitar https://www.justinguitar.com/
3. Acoustic or electric guitar? (Relevant mainly for sound samples, D7.)
    - Acoustic
4. Do you want to see *which song* uses a chord (link chords to songs) – or is that out of scope?
    - No
5. Should the metronome keep running when you switch to another tab/app (e.g. to look at a song sheet)?
    - No
6. Should learning status be set manually only, or also suggested automatically (e.g. "practiced 10× at ≥ 80 BPM → Comfortable?")?
    - Manually
7. Is a printable cheat sheet of "My Chords" useful for you (FR-DIA-11)?
    - No
8. Does "note practice" also mean learning to *read* notes from sheet music/tab, or only the fretboard?
    - Only Fretboard
