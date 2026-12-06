import { useState } from 'react';
import { DocumentError } from '@/model/migrations';
import { syncController, useSyncStore } from '@/persistence/sync';
import { Button, ConfirmDialog, formatRelative, useToast } from '@/ui';
import { describe } from './docSummary';
import styles from './Settings.module.css';

type Picked = Awaited<ReturnType<typeof syncController.pickFile>>;

function isAbort(e: unknown) {
  return e instanceof DOMException && e.name === 'AbortError';
}

export function DataFileSection() {
  const { supported, status, fileName, lastSavedAt, errorMessage } = useSyncStore();
  const [picked, setPicked] = useState<Picked | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const toast = useToast();

  if (!supported) {
    return (
      <div className={styles.subsection}>
        <h3>Data file</h3>
        <p className={styles.notice}>
          Your browser can't link a data file. Use export and import instead.
        </p>
      </div>
    );
  }

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      if (isAbort(e)) return;
      toast({
        message:
          e instanceof DocumentError
            ? e.message
            : "Couldn't access the file. Check that it is reachable.",
      });
    }
  };

  const linked = status !== 'none';
  return (
    <div className={styles.subsection}>
      <h3>Data file</h3>
      {linked ? (
        <dl className={styles.facts}>
          <dt>File</dt>
          <dd>{fileName}</dd>
          <dt>Last saved to file</dt>
          <dd>{lastSavedAt ? formatRelative(lastSavedAt) : 'Not yet'}</dd>
        </dl>
      ) : (
        <p className={styles.notice}>
          Link a file, for example on a NAS, to share your data between devices.
        </p>
      )}
      {status === 'error' && errorMessage ? <p className={styles.error}>{errorMessage}</p> : null}
      <div className={styles.row}>
        {status === 'needsPermission' ? (
          <Button variant="primary" onClick={() => run(() => syncController.reconnect())}>
            Reconnect
          </Button>
        ) : null}
        <Button onClick={() => run(() => syncController.createFile())}>Create data file…</Button>
        <Button
          onClick={() =>
            run(async () => {
              setPicked(await syncController.pickFile());
            })
          }
        >
          Open data file…
        </Button>
        {linked ? (
          <Button variant="ghost" onClick={() => setConfirmDisconnect(true)}>
            Disconnect
          </Button>
        ) : null}
      </div>
      <ConfirmDialog
        open={picked !== null}
        title="Replace local data with the file?"
        confirmLabel="Replace"
        onCancel={() => setPicked(null)}
        onConfirm={() => {
          const p = picked;
          setPicked(null);
          if (p) void run(() => syncController.openFile(p));
        }}
      >
        <p>{picked ? describe(picked.doc) : null}</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirmDisconnect}
        title="Disconnect the data file?"
        confirmLabel="Disconnect"
        onCancel={() => setConfirmDisconnect(false)}
        onConfirm={() => {
          setConfirmDisconnect(false);
          void run(() => syncController.disconnect());
        }}
      >
        <p>Your data stays on this device. The file is not deleted.</p>
      </ConfirmDialog>
    </div>
  );
}
