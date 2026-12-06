import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyDocument } from '@/model/defaults';
import type { AppDocument } from '@/model/types';
import { useStore } from '@/store';
import { EMPTY_FILE_STATE, serializeDocument, type DataFileAdapter } from './dataFile';
import { SyncController, useSyncStore } from './sync';
import { decideSync } from './syncDecision';

describe('decideSync', () => {
  it.each([
    [100, 100, false, 'noop'],
    [100, 100, true, 'writeFile'],
    [200, 100, false, 'loadFile'],
    [200, 100, true, 'conflict'],
    [100, null, false, 'loadFile'],
    [100, null, true, 'conflict'],
  ] as const)(
    'file %s, last %s, dirty %s → %s',
    (fileModified, lastFileModified, localDirty, expected) => {
      expect(decideSync({ fileModified, lastFileModified, localDirty })).toBe(expected);
    },
  );
});

class MemoryFile implements DataFileAdapter {
  name = 'guitarist-data.json';
  text = '';
  mtime = 1;
  offline = false;
  writes = 0;
  async stat() {
    if (this.offline) throw new Error('offline');
    return { lastModified: this.mtime };
  }
  async read() {
    if (this.offline) throw new Error('offline');
    return { text: this.text, lastModified: this.mtime };
  }
  async write(text: string) {
    if (this.offline) throw new Error('offline');
    this.text = text;
    this.mtime += 1;
    this.writes += 1;
    return { lastModified: this.mtime };
  }
  /** Another device writes the file. */
  externalWrite(doc: AppDocument) {
    this.text = serializeDocument(doc);
    this.mtime += 10;
  }
  doc(): AppDocument {
    return JSON.parse(this.text);
  }
}

function setup() {
  const file = new MemoryFile();
  const doc = createEmptyDocument();
  useStore.setState({ doc, hydrated: true, dirty: false, undoSnapshot: null });
  file.text = serializeDocument(doc);
  const ctl = new SyncController(async () => undefined);
  ctl.attach(file, {
    ...EMPTY_FILE_STATE,
    lastFileModified: file.mtime,
    lastFileRevision: doc.revision,
    lastFileUpdatedAt: doc.updatedAt,
    syncedRevision: doc.revision,
  });
  return { file, ctl };
}

const actions = () => useStore.getState().actions;

describe('SyncController', () => {
  let file: MemoryFile;
  let ctl: SyncController;

  beforeEach(() => {
    useSyncStore.setState({ status: 'none', conflictFileDoc: null, errorMessage: null });
    ({ file, ctl } = setup());
  });

  it('does nothing when neither side changed', async () => {
    await ctl.check();
    expect(file.writes).toBe(0);
    expect(useSyncStore.getState().status).toBe('saved');
    ctl.stopWatching();
  });

  it('writes local changes to the file', async () => {
    actions().addSong({ title: 'Local', url: 'https://a.b', chordIds: [] });
    await ctl.check();
    expect(file.doc().songs[0]?.title).toBe('Local');
    expect(useStore.getState().dirty).toBe(false);
    expect(useSyncStore.getState().lastSavedAt).not.toBeNull();
    ctl.stopWatching();
  });

  it('loads external changes when there are no local changes', async () => {
    file.externalWrite({
      ...createEmptyDocument(),
      revision: 7,
      songs: [{ id: 's', title: 'Remote', url: 'https://x.y', chordIds: [], createdAt: 'd' }],
    });
    await ctl.check();
    expect(useStore.getState().doc.songs[0]?.title).toBe('Remote');
    expect(file.writes).toBe(0);
    // A later local change is written on top
    actions().addSong({ title: 'Local', url: 'https://a.b', chordIds: [] });
    await ctl.check();
    expect(file.doc().songs.map((s) => s.title)).toEqual(['Remote', 'Local']);
    ctl.stopWatching();
  });

  it('detects conflicts and resolves with "Keep mine"', async () => {
    actions().addSong({ title: 'Local', url: 'https://a.b', chordIds: [] });
    file.externalWrite({ ...createEmptyDocument(), revision: 3 });
    await ctl.check();
    expect(useSyncStore.getState().status).toBe('conflict');
    expect(useSyncStore.getState().conflictFileDoc?.revision).toBe(3);
    await ctl.check(); // stays in conflict, no write
    expect(file.writes).toBe(0);
    await ctl.resolveConflict('keepMine');
    expect(file.doc().songs[0]?.title).toBe('Local');
    expect(useSyncStore.getState().status).toBe('saved');
    ctl.stopWatching();
  });

  it('resolves a conflict with "Use file"', async () => {
    actions().addSong({ title: 'Local', url: 'https://a.b', chordIds: [] });
    file.externalWrite({ ...createEmptyDocument(), revision: 3 });
    await ctl.check();
    await ctl.resolveConflict('useFile');
    expect(useStore.getState().doc.songs).toHaveLength(0);
    expect(useStore.getState().doc.revision).toBe(3);
    await ctl.check();
    expect(file.writes).toBe(0);
    ctl.stopWatching();
  });

  it('treats a touched file with the same content as unchanged', async () => {
    file.mtime += 5;
    actions().addSong({ title: 'Local', url: 'https://a.b', chordIds: [] });
    await ctl.check();
    expect(useSyncStore.getState().status).toBe('saved');
    expect(file.doc().songs[0]?.title).toBe('Local');
    ctl.stopWatching();
  });

  it('keeps working offline and recovers', async () => {
    file.offline = true;
    actions().addSong({ title: 'Offline', url: 'https://a.b', chordIds: [] });
    await ctl.check();
    expect(useSyncStore.getState().status).toBe('error');
    expect(useSyncStore.getState().errorMessage).toMatch(/Retrying/);
    expect(useStore.getState().doc.songs).toHaveLength(1);
    file.offline = false;
    await ctl.check();
    expect(useSyncStore.getState().status).toBe('saved');
    expect(file.doc().songs[0]?.title).toBe('Offline');
    ctl.stopWatching();
  });

  it('reports an unreadable file without overwriting it', async () => {
    file.text = '{ not json';
    file.mtime += 3;
    await ctl.check();
    expect(useSyncStore.getState().status).toBe('error');
    expect(useSyncStore.getState().errorMessage).toMatch(/couldn't be read/);
    expect(file.writes).toBe(0);
    ctl.stopWatching();
  });

  it('serialises concurrent checks', async () => {
    actions().addSong({ title: 'A', url: 'https://a.b', chordIds: [] });
    await Promise.all([ctl.check(), ctl.check(), ctl.check()]);
    await ctl.check();
    expect(file.writes).toBe(1);
    ctl.stopWatching();
  });
});
