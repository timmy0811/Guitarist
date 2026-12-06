import type { AppDocument } from '@/model/types';
import { deleteDeviceValue, DEVICE_KEYS, getDeviceValue, setDeviceValue } from './idb';

/** A shared data file. Implemented by the File System Access API now, WebDAV later (Phase 25). */
export interface DataFileAdapter {
  readonly name: string;
  stat(): Promise<{ lastModified: number }>;
  read(): Promise<{ text: string; lastModified: number }>;
  write(text: string): Promise<{ lastModified: number }>;
}

export function isFileAccessSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.showSaveFilePicker === 'function' &&
    typeof window.showOpenFilePicker === 'function'
  );
}

/** Human-readable JSON (NFR-07). */
export function serializeDocument(doc: AppDocument): string {
  return JSON.stringify(doc, null, 2) + '\n';
}

const PICKER_TYPES: FilePickerAcceptType[] = [
  { description: 'Guitarist data', accept: { 'application/json': ['.json'] } },
];

export class FileHandleAdapter implements DataFileAdapter {
  constructor(public readonly handle: FileSystemFileHandle) {}

  get name() {
    return this.handle.name;
  }

  async stat() {
    const file = await this.handle.getFile();
    return { lastModified: file.lastModified };
  }

  async read() {
    const file = await this.handle.getFile();
    return { text: await file.text(), lastModified: file.lastModified };
  }

  async write(text: string) {
    const writable = await this.handle.createWritable();
    await writable.write(text);
    await writable.close();
    return this.stat();
  }
}

export async function pickNewDataFile(): Promise<FileSystemFileHandle> {
  if (!window.showSaveFilePicker) throw new Error('File System Access API not supported');
  return window.showSaveFilePicker({
    suggestedName: 'guitarist-data.json',
    types: PICKER_TYPES,
    id: 'guitarist-data',
  });
}

export async function pickExistingDataFile(): Promise<FileSystemFileHandle> {
  if (!window.showOpenFilePicker) throw new Error('File System Access API not supported');
  const [handle] = await window.showOpenFilePicker({ types: PICKER_TYPES, id: 'guitarist-data' });
  if (!handle) throw new Error('No file chosen');
  return handle;
}

export async function hasPermission(handle: FileSystemFileHandle): Promise<boolean> {
  if (!handle.queryPermission) return true;
  return (await handle.queryPermission({ mode: 'readwrite' })) === 'granted';
}

/** Must be called from a user gesture. */
export async function requestPermission(handle: FileSystemFileHandle): Promise<boolean> {
  if (!handle.requestPermission) return true;
  return (await handle.requestPermission({ mode: 'readwrite' })) === 'granted';
}

/** Sync bookkeeping, stored per device next to the handle. */
export interface FileSyncState {
  lastFileModified: number | null;
  lastFileRevision: number | null;
  lastFileUpdatedAt: string | null;
  /** Local document revision that equals the file content. */
  syncedRevision: number | null;
  lastSavedAt: string | null;
}

export const EMPTY_FILE_STATE: FileSyncState = {
  lastFileModified: null,
  lastFileRevision: null,
  lastFileUpdatedAt: null,
  syncedRevision: null,
  lastSavedAt: null,
};

export async function loadStoredHandle(): Promise<FileSystemFileHandle | undefined> {
  return getDeviceValue<FileSystemFileHandle>(DEVICE_KEYS.fileHandle);
}

export async function storeHandle(handle: FileSystemFileHandle): Promise<void> {
  await setDeviceValue(DEVICE_KEYS.fileHandle, handle);
}

export async function loadFileState(): Promise<FileSyncState> {
  return { ...EMPTY_FILE_STATE, ...(await getDeviceValue<FileSyncState>(DEVICE_KEYS.fileState)) };
}

export async function storeFileState(state: FileSyncState): Promise<void> {
  await setDeviceValue(DEVICE_KEYS.fileState, state);
}

export async function forgetDataFile(): Promise<void> {
  await deleteDeviceValue(DEVICE_KEYS.fileHandle);
  await deleteDeviceValue(DEVICE_KEYS.fileState);
}
