import { useState } from 'react';
import { useActions, useStore } from '@/store';
import { Button, ConfirmDialog, PageHeader, Toggle, useToast } from '@/ui';
import { Fretboard } from './Fretboard';
import styles from './Notes.module.css';
import { NoteStatsSection } from './NoteStatsSection';
import { QuickSelectDialog } from './QuickSelectDialog';

export function NotesPage() {
  const positions = useStore((s) => s.doc.knownNotes.positions);
  const actions = useActions();
  const toast = useToast();
  const [names, setNames] = useState(true);
  const [quick, setQuick] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const n = positions.length;

  return (
    <>
      <PageHeader title="Notes" />
      <div className={styles.toolbar}>
        <Button onClick={() => setQuick(true)}>Quick select…</Button>
        <Button variant="ghost" disabled={n === 0} onClick={() => setConfirmClear(true)}>
          Clear
        </Button>
        <Toggle label="Show note names" checked={names} onChange={setNames} />
        <span className={styles.count} role="status">
          {n} position{n === 1 ? '' : 's'} known
        </span>
      </div>
      <div className={styles.board}>
        <Fretboard
          label="Known notes. Select positions to mark them as known."
          marked={positions}
          showNoteNames={names}
          onPositionClick={actions.toggleKnownNote}
        />
      </div>
      <NoteStatsSection />
      <QuickSelectDialog
        open={quick}
        onClose={() => setQuick(false)}
        onApply={(ps, mode) => {
          if (mode === 'replace') actions.setKnownNotes(ps);
          else actions.addKnownNotes(ps);
          setQuick(false);
        }}
      />
      <ConfirmDialog
        open={confirmClear}
        title="Clear all known notes?"
        confirmLabel="Clear"
        danger
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          actions.setKnownNotes([]);
          setConfirmClear(false);
          toast({
            message: 'Known notes cleared.',
            action: { label: 'Undo', onClick: actions.undo },
          });
        }}
      >
        <p>{n} positions will be unmarked.</p>
      </ConfirmDialog>
    </>
  );
}
