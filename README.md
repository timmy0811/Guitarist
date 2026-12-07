# Guitarist

A practice companion for beginner guitarists: keep track of your chords, look up and draw chord diagrams, and practise chord changes and fretboard notes with a metronome. Runs in the browser, works offline, and keeps your data on your device (or in a file you choose).

- What it does: `requirements.md`
- How it is built: `IMPLEMENTATION_PLAN.md`
- Progress and open manual checks: `docs/PROGRESS.md`
- Decisions and deviations: `docs/NOTES.md`

## Keyboard shortcuts

- `/` – search chords (anywhere outside a practice session)
- In a session: `Space` start/pause (manual mode: next), `←` `→` previous/next, `↑` `↓` tempo (Shift ±5), `H` hide diagrams, `M` metronome sound, `R` reveal, `Y` / `N` got it / missed (note self-check), `F` full screen, `Esc` stop
- Chord editor, with the diagram focused: arrows move the cursor, `Enter` places or removes a dot (o/x on the top row), `1`–`4` / `T` / `0` finger, `X` / `O` mute or open the string
- One-minute changes: `Space` counts a change

## Requirements

- Node.js 22 or newer, npm 10 or newer
- A Chromium-based browser (Chrome, Edge, Brave, Vivaldi) for the data-file feature. Firefox and Safari run the app too, but use export/import instead of a data file.

## Install and run

```sh
npm install
npm run dev          # development server, http://localhost:5173
```

Production build, served locally:

```sh
npm run build
npm run preview      # http://localhost:4173
```

## Checks and tests

```sh
npm run lint         # ESLint
npm run typecheck    # TypeScript
npm run test         # unit and component tests (Vitest)
npm run e2e          # end-to-end tests (Playwright, Chromium; builds the app first)
```

The first e2e run needs the browser: `npx playwright install chromium`.

`node scripts/make-fixtures.mjs` regenerates `tests/fixtures/small.json` and `large.json` (200 chords, 50 sets, 100 songs), which are used by the quality and performance tests. You can also import them via Settings → Backup → Import… to try the app with data.

The development server has a component gallery at `#/dev/ui` (both themes, chord diagrams and a metronome demo). It is not part of the production build.

## Install as an app (PWA)

1. Open the app in Chrome or Edge (`npm run preview`, or wherever you host the `dist` folder).
2. Click the install icon in the address bar (or menu → "Install Guitarist").
3. The app gets its own window and icon and works offline. When a new version is available, a small "Update available" notice offers a reload.

`localhost` counts as a secure context, so installing and the data file work without HTTPS.

## Share data between devices with a file on a NAS

1. Mount the NAS share in your operating system (e.g. as a network drive or in your file manager), so it appears in the normal file dialog.
2. In Guitarist, open **Settings → Data**:
   - **Create data file…** writes your current data to a new file, for example `NAS/Guitarist/guitarist-data.json`.
   - **Open data file…** connects an existing file. You are asked before it replaces the data on this device.
3. From then on, changes are saved to the file about a second after you make them. The app checks the file for changes from other devices when you return to the window and every 30 seconds.
4. If the file was changed on another device while this device also had unsaved changes, you choose: **Use file**, **Keep mine** or **Export mine first**.
5. After a browser restart, the browser may ask again for access to the file: click **Reconnect** in the bar at the top.

The data always stays in the browser on this device as well, so you can keep practising while the NAS is offline ("Not saved to file" appears in the sidebar until it is reachable again).

**Backups:** Settings → Backup → **Export** downloads a JSON file. **Import…** can replace or merge.

## Phones and tablets (WebDAV)

Mobile browsers (and Firefox/Safari) can't link a file directly. Instead, the app can keep its data file on a **WebDAV** server – most NAS systems have one (Synology: "WebDAV Server" package, QNAP: "WebDAV" in File Station, Nextcloud: built in).

1. **Host the app over HTTPS.** Phones only install PWAs, use the microphone and talk to HTTPS servers from an HTTPS page. Run `npm run build` and copy `dist/` to a web server on the NAS (e.g. Synology Web Station) with a certificate (Let's Encrypt via the NAS, or a reverse proxy). Plain `http://` only works on `localhost`.
2. **Enable WebDAV over HTTPS** on the NAS and create a folder, e.g. `guitarist/`, with a user that may read and write it.
3. **Allow the app's address (CORS).** The browser only lets the app talk to the WebDAV server if the server answers with these headers (for every method, including the `OPTIONS` preflight):

   ```
   Access-Control-Allow-Origin: https://<where the app is hosted>
   Access-Control-Allow-Methods: GET, HEAD, PUT, OPTIONS
   Access-Control-Allow-Headers: Authorization, Content-Type
   Access-Control-Expose-Headers: ETag, Last-Modified
   ```

   Hosting the app on the same address and port as WebDAV avoids CORS entirely. Otherwise add the headers in the NAS's reverse proxy (Synology: Control Panel → Login Portal → Advanced → Reverse Proxy → Custom Header).
4. In the app: **Settings → Data → Connect to server…**, enter the full file address (e.g. `https://nas.example:5006/guitarist/guitarist-data.json`), user name and password. If the file doesn't exist it is created with the data on this device; otherwise the app asks whether to replace the local data with the file.

The password is stored in this browser on this device only (IndexedDB), in plain form – use a NAS user that can only reach the Guitarist folder. Syncing works like the desktop data file: changes are written about a second later, the file is checked on focus and every 30 s, and if both sides changed you are asked which to keep. A desktop can use either a linked file or the server; only one is linked at a time.

## Project layout

```
src/
  app/          shell, routing, theme, PWA registration
  ui/           design tokens and UI primitives
  theory/       notes, chord types, voicings, fretboard (pure, tested)
  model/        types, zod schemas, defaults, migrations
  store/        Zustand store and selectors
  persistence/  IndexedDB, data file sync, export/import
  audio/        metronome (Web Audio + Worker), tap tempo
  practice/     practice engine: sequences, session reducer, items (pure, tested)
  data/         built-in chord library and substitution groups (JSON)
  features/     pages: chords, library, editor, groups, practice, notes, songs, settings
tests/e2e/      Playwright tests
```
