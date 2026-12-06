import { useRef, useState } from 'react';
import { DocumentError } from '@/model/migrations';
import type { AppDocument } from '@/model/types';
import { exportDocument, mergeDocuments, parseImport } from '@/persistence/exportImport';
import { useActions, useStore } from '@/store';
import { Button, ConfirmDialog, Dialog, useToast } from '@/ui';
import { describe } from './docSummary';
import styles from './Settings.module.css';

export function BackupSection() {
  const actions = useActions();
  const toast = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const [incoming, setIncoming] = useState<AppDocument | null>(null);
  const [importError, setImportError] = useState<{ message: string; details: string[] } | null>(
    null,
  );
  const [confirmReset, setConfirmReset] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setIncoming(parseImport(await file.text()));
    } catch (e) {
      setImportError(
        e instanceof DocumentError
          ? { message: e.message, details: e.details }
          : { message: "Couldn't read the file.", details: [] },
      );
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const apply = (mode: 'replace' | 'merge') => {
    if (!incoming) return;
    const local = useStore.getState().doc;
    actions.applyImportedDocument(mode === 'replace' ? incoming : mergeDocuments(local, incoming));
    setIncoming(null);
    toast({
      message: mode === 'replace' ? 'Data replaced.' : 'Data merged.',
      action: { label: 'Undo', onClick: actions.undo },
    });
  };

  return (
    <div className={styles.subsection}>
      <h3>Backup</h3>
      <div className={styles.row}>
        <Button onClick={() => void exportDocument(useStore.getState().doc)}>Export</Button>
        <Button onClick={() => fileInput.current?.click()}>Import…</Button>
        <Button variant="danger" onClick={() => setConfirmReset(true)}>
          Reset all data
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          data-testid="import-input"
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
      </div>

      <Dialog
        open={incoming !== null}
        onClose={() => setIncoming(null)}
        title="Import data"
        footer={
          <>
            <Button onClick={() => setIncoming(null)}>Cancel</Button>
            <Button onClick={() => apply('merge')}>Merge</Button>
            <Button variant="primary" onClick={() => apply('replace')}>
              Replace
            </Button>
          </>
        }
      >
        <p>{incoming ? describe(incoming) : null}</p>
        <p className={styles.notice} style={{ marginTop: 'var(--sp-3)' }}>
          Replace overwrites everything on this device. Merge keeps your data and adds what is new.
        </p>
      </Dialog>

      <Dialog
        open={importError !== null}
        onClose={() => setImportError(null)}
        title="Couldn't import"
        footer={<Button onClick={() => setImportError(null)}>Close</Button>}
      >
        <p>{importError?.message}</p>
        {importError?.details.length ? (
          <ul className={styles.list}>
            {importError.details.slice(0, 20).map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        ) : null}
      </Dialog>

      <ConfirmDialog
        open={confirmReset}
        title="Reset all data?"
        confirmLabel="Reset all data"
        danger
        requireText="reset"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          setConfirmReset(false);
          actions.resetAll();
          toast({
            message: 'All data was reset.',
            action: { label: 'Undo', onClick: actions.undo },
          });
        }}
      >
        <p>
          This deletes your chords, groups, practice sets, songs and known notes. Export first if
          you want a backup.
        </p>
      </ConfirmDialog>
    </div>
  );
}
