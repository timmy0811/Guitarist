import { useState, type FormEvent } from 'react';
import { DocumentError } from '@/model/migrations';
import { syncController, useSyncStore, type PickedFile } from '@/persistence/sync';
import { parseWebDavUrl, WebDavError } from '@/persistence/webdav';
import { Button, ConfirmDialog, Dialog, formatRelative, TextInput, useToast } from '@/ui';
import { describe } from './docSummary';
import styles from './Settings.module.css';

function isAbort(e: unknown) {
  return e instanceof DOMException && e.name === 'AbortError';
}

export function DataFileSection() {
  const { supported, kind, status, fileName, lastSavedAt, errorMessage } = useSyncStore();
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);
  const toast = useToast();

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (e) {
      if (isAbort(e)) return;
      toast({
        message:
          e instanceof DocumentError || e instanceof WebDavError
            ? e.message
            : e instanceof SyntaxError
              ? "The file isn't a Guitarist data file."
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
          <dt>{kind === 'webdav' ? 'Server file' : 'File'}</dt>
          <dd>{fileName}</dd>
          <dt>Last saved to file</dt>
          <dd>{lastSavedAt ? formatRelative(lastSavedAt) : 'Not yet'}</dd>
        </dl>
      ) : (
        <p className={styles.notice}>
          Link a file, for example on a NAS, to share your data between devices.
          {supported ? null : " This browser can't open files directly; use a server (WebDAV)."}
        </p>
      )}
      {status === 'error' && errorMessage ? <p className={styles.error}>{errorMessage}</p> : null}
      <div className={styles.row}>
        {status === 'needsPermission' ? (
          <Button variant="primary" onClick={() => run(() => syncController.reconnect())}>
            Reconnect
          </Button>
        ) : null}
        {supported ? (
          <>
            <Button onClick={() => run(() => syncController.createFile())}>
              Create data file…
            </Button>
            <Button
              onClick={() =>
                run(async () => {
                  setPicked(await syncController.pickFile());
                })
              }
            >
              Open data file…
            </Button>
          </>
        ) : null}
        <Button onClick={() => setServerOpen(true)}>Connect to server…</Button>
        {linked ? (
          <Button variant="ghost" onClick={() => setConfirmDisconnect(true)}>
            Disconnect
          </Button>
        ) : null}
      </div>
      <ServerDialog
        open={serverOpen}
        onClose={() => setServerOpen(false)}
        onPicked={(p) => {
          setServerOpen(false);
          if (p) setPicked(p);
          else toast({ message: 'Data file created on the server.' });
        }}
      />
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

/** WebDAV connection form (Phase 25.1): file URL plus optional user name and password. */
function ServerDialog({
  open,
  onClose,
  onPicked,
}: {
  open: boolean;
  onClose: () => void;
  onPicked: (picked: PickedFile | null) => void;
}) {
  const [url, setUrl] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [urlError, setUrlError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseWebDavUrl(url);
    if (!parsed) {
      setUrlError('Enter the full address of the file, starting with https://');
      return;
    }
    setUrlError(undefined);
    setError(null);
    setBusy(true);
    try {
      onPicked(await syncController.connectServer({ url: parsed, username, password }));
      setPassword('');
    } catch (err) {
      setError(
        err instanceof WebDavError
          ? err.message
          : err instanceof SyntaxError
            ? "The file on the server isn't a Guitarist data file."
            : err instanceof Error
              ? err.message
              : "Couldn't connect.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Connect to a server (WebDAV)"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="webdav-form" disabled={busy}>
            {busy ? 'Connecting…' : 'Connect'}
          </Button>
        </>
      }
    >
      <form id="webdav-form" className={styles.form} noValidate onSubmit={(e) => void submit(e)}>
        <TextInput
          label="File address"
          type="url"
          inputMode="url"
          placeholder="https://nas.local:5006/guitarist/guitarist-data.json"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          error={urlError}
          hint="If the file doesn't exist yet, it is created with the data on this device."
          autoComplete="url"
          required
        />
        <TextInput
          label="User name"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoComplete="username"
        />
        <TextInput
          label="Password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          hint="Stored in this browser on this device only."
        />
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
