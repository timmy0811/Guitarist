import { useState } from 'react';
import type { Chord } from '@/model/types';
import { useActions, useStore } from '@/store';
import { Button, Dialog, TextInput, Toggle } from '@/ui';
import styles from './Groups.module.css';

/** From chord detail: toggle membership in existing groups or create a new one with this chord. */
export function AddToGroupDialog({
  chord,
  open,
  onClose,
}: {
  chord: Chord;
  open: boolean;
  onClose: () => void;
}) {
  const groups = useStore((s) => s.doc.groups);
  const actions = useActions();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | undefined>();

  const create = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a name.');
      return;
    }
    actions.createGroup({ name: trimmed, chordIds: [chord.id] });
    setName('');
    setError(undefined);
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Groups for ${chord.title}`}
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className={styles.stack}>
        {groups.length ? (
          <ul className={styles.toggleList}>
            {groups.map((g) => (
              <li key={g.id}>
                <Toggle
                  label={g.name}
                  checked={g.chordIds.includes(chord.id)}
                  onChange={(on) =>
                    on
                      ? actions.addChordToGroup(g.id, chord.id)
                      : actions.removeChordFromGroup(g.id, chord.id)
                  }
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No groups yet.</p>
        )}
        <form
          className={styles.inline}
          onSubmit={(e) => {
            e.preventDefault();
            create();
          }}
        >
          <TextInput
            label="New group"
            placeholder="e.g. Bright C sounds"
            value={name}
            error={error}
            onChange={(e) => {
              setName(e.target.value);
              setError(undefined);
            }}
          />
          <Button type="submit">Create group</Button>
        </form>
      </div>
    </Dialog>
  );
}
