import type { Chord } from '@/model/types';
import { useActions, useStore } from '@/store';
import { ConfirmDialog, useToast } from '@/ui';
import { chordUsage } from './filterChords';

export function DeleteChordDialog({
  chord,
  onClose,
}: {
  chord: Chord | null;
  onClose: () => void;
}) {
  const doc = useStore((s) => s.doc);
  const actions = useActions();
  const toast = useToast();
  const usage = chord ? chordUsage(doc, chord.id) : null;
  const lines: string[] = [];
  if (usage?.inMyChords) lines.push('My Chords');
  if (usage?.groups.length) lines.push(`Groups: ${usage.groups.join(', ')}`);
  if (usage?.sets.length) lines.push(`Practice sets: ${usage.sets.join(', ')}`);
  if (usage?.songs.length) lines.push(`Songs: ${usage.songs.join(', ')}`);
  return (
    <ConfirmDialog
      open={chord !== null}
      title={`Delete ${chord?.title ?? ''}?`}
      confirmLabel="Delete"
      danger
      onCancel={onClose}
      onConfirm={() => {
        if (chord) {
          actions.deleteOwnChord(chord.id);
          toast({ message: 'Chord deleted.', action: { label: 'Undo', onClick: actions.undo } });
        }
        onClose();
      }}
    >
      {lines.length ? (
        <>
          <p>It will also be removed from:</p>
          <ul>
            {lines.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </>
      ) : (
        <p>This chord isn't used anywhere else.</p>
      )}
    </ConfirmDialog>
  );
}
