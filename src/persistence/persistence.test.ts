import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyDocument } from '@/model/defaults';
import { useStore } from '@/store';
import { startAutosave } from './autosave';
import { hydrateFromIdb } from './bootstrap';
import { debounce } from './debounce';
import {
  getDeviceValue,
  kv,
  loadDocument,
  resetKvForTests,
  saveDocument,
  setDeviceValue,
} from './idb';
import { set } from 'idb-keyval';

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetKvForTests();
  useStore.setState({
    doc: createEmptyDocument(),
    hydrated: false,
    dirty: false,
    undoSnapshot: null,
  });
});

describe('idb', () => {
  it('returns empty when nothing is stored', async () => {
    expect(await loadDocument()).toEqual({ kind: 'empty' });
  });

  it('round-trips a document through migrate', async () => {
    const doc = { ...createEmptyDocument(), revision: 5 };
    await saveDocument(doc);
    const r = await loadDocument();
    expect(r.kind).toBe('loaded');
    if (r.kind === 'loaded') expect(r.doc.revision).toBe(5);
  });

  it('keeps unreadable data under a backup key', async () => {
    await set('doc', { schemaVersion: 1, songs: 'nope' }, kv());
    const r = await loadDocument();
    expect(r.kind).toBe('corrupt');
    if (r.kind === 'corrupt')
      expect(await getDeviceValue(r.backupKey)).toEqual({ schemaVersion: 1, songs: 'nope' });
  });

  it('stores device values', async () => {
    await setDeviceValue('device:lastSetId', 'abc');
    expect(await getDeviceValue('device:lastSetId')).toBe('abc');
  });
});

describe('bootstrap', () => {
  it('hydrates from stored data', async () => {
    await saveDocument({ ...createEmptyDocument(), revision: 9 });
    expect(await hydrateFromIdb()).toEqual({});
    expect(useStore.getState().hydrated).toBe(true);
    expect(useStore.getState().doc.revision).toBe(9);
  });

  it('starts empty and warns on unreadable data', async () => {
    await set('doc', 'garbage', kv());
    const r = await hydrateFromIdb();
    expect(r.warning).toMatch(/Couldn't read/);
    expect(useStore.getState().hydrated).toBe(true);
  });

  it('starts empty when nothing is stored', async () => {
    expect(await hydrateFromIdb()).toEqual({});
    expect((await loadDocument()).kind).toBe('loaded');
  });
});

describe('autosave', () => {
  it('saves 300 ms after the last change', async () => {
    vi.useFakeTimers();
    useStore.setState({ hydrated: true });
    const stop = startAutosave();
    useStore.getState().actions.addSong({ title: 'A', url: 'https://a.b', chordIds: [] });
    useStore.getState().actions.addSong({ title: 'B', url: 'https://a.b', chordIds: [] });
    await vi.advanceTimersByTimeAsync(350);
    vi.useRealTimers();
    await vi.waitFor(async () => {
      const r = await loadDocument();
      expect(r.kind === 'loaded' && r.doc.songs.length).toBe(2);
    });
    stop();
  });

  it('debounce flushes and cancels', () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const d = debounce(fn, 100);
    d();
    expect(d.pending()).toBe(true);
    d.flush();
    expect(fn).toHaveBeenCalledTimes(1);
    d();
    d.cancel();
    vi.advanceTimersByTime(200);
    expect(fn).toHaveBeenCalledTimes(1);
    d.flush();
    expect(fn).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });
});
