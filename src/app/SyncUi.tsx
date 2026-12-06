import { exportDocument } from '@/persistence/exportImport';
import { syncController, useSyncStore } from '@/persistence/sync';
import { useStore } from '@/store';
import { Button, Dialog } from '@/ui';
import styles from './SyncUi.module.css';

/** Non-blocking bar when the handle exists but permission is missing. */
export function SyncBanner() {
  const status = useSyncStore((s) => s.status);
  if (status !== 'needsPermission') return null;
  return (
    <div className={styles.banner} role="status">
      <span>Data file not connected.</span>
      <Button size="sm" onClick={() => void syncController.reconnect()}>
        Reconnect
      </Button>
    </div>
  );
}

/** Sidebar footer text. */
export function SyncStatusText() {
  const status = useSyncStore((s) => s.status);
  const text =
    status === 'saved'
      ? 'Saved'
      : status === 'saving'
        ? 'Saving…'
        : status === 'error' || status === 'conflict'
          ? 'Not saved to file'
          : status === 'needsPermission'
            ? 'Data file not connected'
            : null;
  if (!text) return null;
  return (
    <span className={styles.status} role="status">
      {text}
    </span>
  );
}

export function ConflictDialog() {
  const status = useSyncStore((s) => s.status);
  const open = status === 'conflict';
  return (
    <Dialog
      open={open}
      onClose={() => undefined}
      title="The data file was changed on another device."
      footer={
        <>
          <Button onClick={() => void exportDocument(useStore.getState().doc)}>
            Export mine first
          </Button>
          <Button onClick={() => void syncController.resolveConflict('keepMine')}>Keep mine</Button>
          <Button variant="primary" onClick={() => void syncController.resolveConflict('useFile')}>
            Use file
          </Button>
        </>
      }
    >
      <p>This device also has changes that are not in the file. Choose which version to keep.</p>
    </Dialog>
  );
}
