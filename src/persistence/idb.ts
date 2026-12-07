import { createStore, del, get, set, type UseStore } from 'idb-keyval';
import { migrate } from '@/model/migrations';
import type { AppDocument } from '@/model/types';

let store: UseStore | null = null;

/** One IndexedDB database, one key-value object store. Created lazily (tests replace indexedDB). */
export function kv(): UseStore {
  if (!store) store = createStore('guitarist', 'kv');
  return store;
}

/** For tests: forget the cached store after replacing the IndexedDB factory. */
export function resetKvForTests() {
  store = null;
}

const DOC_KEY = 'doc';

/** Per-device keys – never part of the shared AppDocument. */
export const DEVICE_KEYS = {
  fileHandle: 'device:fileHandle',
  fileState: 'device:fileState',
  lastExport: 'device:lastExport',
  lastSetId: 'device:lastSetId',
  webdav: 'device:webdav',
  backupReminder: 'device:backupReminder',
} as const;

export type LoadResult =
  | { kind: 'empty' }
  | { kind: 'loaded'; doc: AppDocument }
  | { kind: 'corrupt'; error: unknown; backupKey: string };

/** Loads and migrates the stored document. A document that fails to load is kept under a backup key. */
export async function loadDocument(): Promise<LoadResult> {
  const raw = await get(DOC_KEY, kv());
  if (raw === undefined) return { kind: 'empty' };
  try {
    return { kind: 'loaded', doc: migrate(raw) };
  } catch (error) {
    const backupKey = `doc-unreadable-${Date.now()}`;
    await set(backupKey, raw, kv());
    return { kind: 'corrupt', error, backupKey };
  }
}

export async function saveDocument(doc: AppDocument): Promise<void> {
  await set(DOC_KEY, doc, kv());
}

export async function getDeviceValue<T>(key: string): Promise<T | undefined> {
  return get<T>(key, kv());
}

export async function setDeviceValue(key: string, value: unknown): Promise<void> {
  await set(key, value, kv());
}

export async function deleteDeviceValue(key: string): Promise<void> {
  await del(key, kv());
}
