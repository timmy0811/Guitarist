import { create } from 'zustand';
import { migrate } from '@/model/migrations';
import { nowIso } from '@/model/ids';
import type { AppDocument } from '@/model/types';
import { useStore } from '@/store';
import {
  EMPTY_FILE_STATE,
  FileHandleAdapter,
  forgetDataFile,
  hasPermission,
  isFileAccessSupported,
  loadFileState,
  loadStoredHandle,
  pickExistingDataFile,
  pickNewDataFile,
  requestPermission,
  serializeDocument,
  storeFileState,
  storeHandle,
  type DataFileAdapter,
  type FileSyncState,
} from './dataFile';
import { debounce } from './debounce';
import { decideSync } from './syncDecision';
import {
  forgetWebDavConfig,
  loadWebDavConfig,
  storeWebDavConfig,
  WebDavAdapter,
  WebDavError,
  type WebDavConfig,
} from './webdav';

/** A data file chosen in Settings, read and validated, waiting for "Replace local data?". */
export interface PickedFile {
  adapter: DataFileAdapter;
  doc: AppDocument;
  lastModified: number;
  /** Remembers the file on this device once confirmed. */
  remember: () => Promise<void>;
}

export type SyncStatus =
  | 'none' // no data file linked
  | 'needsPermission' // handle stored, permission not granted on this visit
  | 'saved'
  | 'saving'
  | 'error' // couldn't reach/write the file; retrying
  | 'conflict';

export interface SyncUiState {
  /** File System Access API available (desktop Chromium). WebDAV works everywhere. */
  supported: boolean;
  /** Which kind of data file is linked. */
  kind: 'file' | 'webdav' | null;
  status: SyncStatus;
  fileName: string | null;
  lastSavedAt: string | null;
  errorMessage: string | null;
  /** Set while status is 'conflict'. */
  conflictFileDoc: AppDocument | null;
}

export const useSyncStore = create<SyncUiState>(() => ({
  supported: isFileAccessSupported(),
  kind: null,
  status: 'none',
  fileName: null,
  lastSavedAt: null,
  errorMessage: null,
  conflictFileDoc: null,
}));

export const WRITE_DEBOUNCE_MS = 1000;
export const CHECK_INTERVAL_MS = 30_000;

/**
 * Side-effect wrapper around decideSync. One instance per app; tests create their own
 * with an in-memory adapter.
 */
export class SyncController {
  private adapter: DataFileAdapter | null = null;
  private handle: FileSystemFileHandle | null = null;
  private state: FileSyncState = { ...EMPTY_FILE_STATE };
  private busy: Promise<void> | null = null;
  private recheck = false;
  private readonly scheduleWrite = debounce(() => void this.check(), WRITE_DEBOUNCE_MS);
  private teardown: Array<() => void> = [];

  constructor(
    private readonly persistState: (s: FileSyncState) => Promise<void> = storeFileState,
  ) {}

  private setUi(patch: Partial<SyncUiState>) {
    useSyncStore.setState(patch);
  }

  private localDirty(): boolean {
    return useStore.getState().doc.revision !== this.state.syncedRevision;
  }

  private async saveState(patch: Partial<FileSyncState>) {
    this.state = { ...this.state, ...patch };
    await this.persistState(this.state);
  }

  /** Startup: restore the stored handle or server and check it, or ask for permission. */
  async init(): Promise<void> {
    const handle = isFileAccessSupported()
      ? await loadStoredHandle().catch(() => undefined)
      : undefined;
    if (handle) {
      this.handle = handle;
      this.state = await loadFileState();
      this.setUi({ kind: 'file', fileName: handle.name, lastSavedAt: this.state.lastSavedAt });
      if (await hasPermission(handle).catch(() => false)) {
        this.attach(new FileHandleAdapter(handle));
        await this.check();
      } else {
        this.setUi({ status: 'needsPermission' });
      }
      return;
    }
    const server = await loadWebDavConfig().catch(() => undefined);
    if (server) {
      this.state = await loadFileState();
      this.setUi({ lastSavedAt: this.state.lastSavedAt });
      this.attach(new WebDavAdapter(server));
      await this.check();
    }
  }

  /** "Reconnect" button: needs a user gesture. */
  async reconnect(): Promise<void> {
    if (!this.handle) return;
    if (await requestPermission(this.handle)) {
      this.attach(new FileHandleAdapter(this.handle));
      await this.check();
    }
  }

  /** Links an adapter and starts listening for changes. Exposed for tests. */
  attach(adapter: DataFileAdapter, state?: FileSyncState) {
    this.adapter = adapter;
    if (state) this.state = state;
    this.setUi({
      kind: adapter instanceof WebDavAdapter ? 'webdav' : 'file',
      fileName: adapter.name,
      status: 'saved',
      errorMessage: null,
    });
    this.startWatching();
  }

  /** "Create data file…": writes the current data to a new file. */
  async createFile(): Promise<void> {
    const handle = await pickNewDataFile();
    await this.linkNew(new FileHandleAdapter(handle), async () => {
      this.handle = handle;
      await storeHandle(handle);
    });
  }

  /** Writes the current data to a new data file and links it. */
  private async linkNew(adapter: DataFileAdapter, remember: () => Promise<void>) {
    const doc = useStore.getState().doc;
    const { lastModified } = await adapter.write(serializeDocument(doc));
    await this.forgetLinked();
    await remember();
    this.state = { ...EMPTY_FILE_STATE };
    await this.saveState({
      lastFileModified: lastModified,
      lastFileRevision: doc.revision,
      lastFileUpdatedAt: doc.updatedAt,
      syncedRevision: doc.revision,
      lastSavedAt: nowIso(),
    });
    this.attach(adapter);
    this.setUi({ lastSavedAt: this.state.lastSavedAt });
    useStore.getState().actions.markClean();
  }

  /** "Open data file…" step 1: pick and validate. The UI then asks "Replace local data with the file?". */
  async pickFile(): Promise<PickedFile> {
    const handle = await pickExistingDataFile();
    return this.readPicked(new FileHandleAdapter(handle), async () => {
      this.handle = handle;
      await storeHandle(handle);
    });
  }

  private async readPicked(
    adapter: DataFileAdapter,
    remember: () => Promise<void>,
  ): Promise<PickedFile> {
    const { text, lastModified } = await adapter.read();
    const doc = migrate(JSON.parse(text));
    return { adapter, doc, lastModified, remember };
  }

  /**
   * "Connect" to a server file (WebDAV). If the file exists it is read and returned for the
   * "Replace local data?" question; otherwise it is created from the local data (returns null).
   */
  async connectServer(config: WebDavConfig): Promise<PickedFile | null> {
    const adapter = new WebDavAdapter(config);
    const remember = () => storeWebDavConfig(config);
    if (await adapter.exists()) return this.readPicked(adapter, remember);
    await this.linkNew(adapter, remember);
    return null;
  }

  /** "Open data file…" step 2, after the user confirmed. */
  async openFile(picked: PickedFile) {
    await this.forgetLinked();
    await picked.remember();
    useStore.getState().actions.replaceDocument(picked.doc);
    this.state = { ...EMPTY_FILE_STATE };
    await this.saveState({
      lastFileModified: picked.lastModified,
      lastFileRevision: picked.doc.revision,
      lastFileUpdatedAt: picked.doc.updatedAt,
      syncedRevision: picked.doc.revision,
      lastSavedAt: nowIso(),
    });
    this.attach(picked.adapter);
    this.setUi({ lastSavedAt: this.state.lastSavedAt });
  }

  /** Only one data file is linked at a time: drop the previous one (file handle or server). */
  private async forgetLinked() {
    this.stopWatching();
    this.adapter = null;
    this.handle = null;
    await forgetDataFile();
    await forgetWebDavConfig();
  }

  async disconnect(): Promise<void> {
    await this.forgetLinked();
    this.state = { ...EMPTY_FILE_STATE };
    this.setUi({
      kind: null,
      status: 'none',
      fileName: null,
      lastSavedAt: null,
      errorMessage: null,
      conflictFileDoc: null,
    });
  }

  /** Called on changes, focus, visibility and every 30 s. Serialised: never two checks at once. */
  check(): Promise<void> {
    if (this.busy) {
      this.recheck = true;
      return this.busy;
    }
    this.busy = this.runCheck().finally(() => {
      this.busy = null;
      if (this.recheck) {
        this.recheck = false;
        void this.check();
      }
    });
    return this.busy;
  }

  private async runCheck(): Promise<void> {
    const adapter = this.adapter;
    if (!adapter || useSyncStore.getState().status === 'conflict') return;
    try {
      const { lastModified } = await adapter.stat();
      const decision = decideSync({
        fileModified: lastModified,
        lastFileModified: this.state.lastFileModified,
        localDirty: this.localDirty(),
      });
      if (decision === 'noop') {
        if (useSyncStore.getState().status !== 'saved')
          this.setUi({ status: 'saved', errorMessage: null });
        return;
      }
      if (decision === 'writeFile') return await this.write(adapter);

      const { text, lastModified: modified } = await adapter.read();
      const fileDoc = migrate(JSON.parse(text));
      const sameContent =
        fileDoc.revision === this.state.lastFileRevision &&
        fileDoc.updatedAt === this.state.lastFileUpdatedAt;
      if (sameContent) {
        // Timestamp changed (e.g. copied by the NAS) but content is what we last saw.
        await this.saveState({ lastFileModified: modified });
        return this.localDirty()
          ? await this.write(adapter)
          : this.setUi({ status: 'saved', errorMessage: null });
      }
      if (decision === 'loadFile') {
        useStore.getState().actions.replaceDocument(fileDoc);
        await this.saveState({
          lastFileModified: modified,
          lastFileRevision: fileDoc.revision,
          lastFileUpdatedAt: fileDoc.updatedAt,
          syncedRevision: fileDoc.revision,
        });
        this.setUi({ status: 'saved', errorMessage: null });
        return;
      }
      this.setUi({ status: 'conflict', conflictFileDoc: fileDoc });
    } catch (e) {
      this.setUi({
        status: 'error',
        errorMessage:
          e instanceof SyntaxError
            ? "The data file couldn't be read. Fix or replace it, or disconnect it."
            : e instanceof WebDavError && e.status !== null
              ? `${e.message} Retrying.`
              : "Couldn't save to the data file. Retrying when the file is reachable.",
      });
    }
  }

  private async write(adapter: DataFileAdapter) {
    this.setUi({ status: 'saving' });
    const doc = useStore.getState().doc;
    const { lastModified } = await adapter.write(serializeDocument(doc));
    await this.saveState({
      lastFileModified: lastModified,
      lastFileRevision: doc.revision,
      lastFileUpdatedAt: doc.updatedAt,
      syncedRevision: doc.revision,
      lastSavedAt: nowIso(),
    });
    if (useStore.getState().doc.revision === doc.revision) useStore.getState().actions.markClean();
    this.setUi({ status: 'saved', errorMessage: null, lastSavedAt: this.state.lastSavedAt });
  }

  /** Conflict dialog: "Use file" or "Keep mine". */
  async resolveConflict(choice: 'useFile' | 'keepMine'): Promise<void> {
    const adapter = this.adapter;
    const fileDoc = useSyncStore.getState().conflictFileDoc;
    if (!adapter || !fileDoc) return;
    this.setUi({ status: 'saving', conflictFileDoc: null });
    try {
      if (choice === 'useFile') {
        const { lastModified } = await adapter.stat();
        useStore.getState().actions.replaceDocument(fileDoc);
        await this.saveState({
          lastFileModified: lastModified,
          lastFileRevision: fileDoc.revision,
          lastFileUpdatedAt: fileDoc.updatedAt,
          syncedRevision: fileDoc.revision,
        });
        this.setUi({ status: 'saved' });
      } else {
        await this.write(adapter);
      }
    } catch {
      this.setUi({
        status: 'error',
        errorMessage: "Couldn't save to the data file. Retrying when the file is reachable.",
      });
    }
  }

  private startWatching() {
    this.stopWatching();
    const unsub = useStore.subscribe((s, prev) => {
      if (s.doc !== prev.doc && s.doc.revision !== this.state.syncedRevision) this.scheduleWrite();
    });
    const onFocus = () => void this.check();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void this.check();
      else this.scheduleWrite.flush();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void this.check();
    }, CHECK_INTERVAL_MS);
    this.teardown = [
      unsub,
      () => window.removeEventListener('focus', onFocus),
      () => document.removeEventListener('visibilitychange', onVisible),
      () => window.clearInterval(interval),
      () => this.scheduleWrite.cancel(),
    ];
  }

  stopWatching() {
    this.teardown.forEach((f) => f());
    this.teardown = [];
  }
}

export const syncController = new SyncController();
