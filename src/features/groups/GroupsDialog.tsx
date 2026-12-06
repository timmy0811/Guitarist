import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ChordPicker } from '@/features/chords/ChordPicker';
import type { ChordGroup } from '@/model/types';
import { useActions, useStore } from '@/store';
import { selectChordMap } from '@/store/selectors';
import { SUGGESTED_GROUPS } from '@/data/library';
import { Button, Chip, Dialog, EmptyState, IconButton, TextInput, Toggle, useToast } from '@/ui';
import { groupSuggestions } from './suggestions';
import styles from './Groups.module.css';

const icon = { size: 16, strokeWidth: 1.75 };

function useChordTitle() {
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  const map = useMemo(() => selectChordMap({ doc, library }), [doc, library]);
  return (id: string) => map.get(id)?.title ?? 'Unknown chord';
}

/** List of all groups (from the My Chords toolbar). */
export function GroupsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const groups = useStore((s) => s.doc.groups);
  const actions = useActions();
  const toast = useToast();
  const title = useChordTitle();
  const [editing, setEditing] = useState<ChordGroup | 'new' | null>(null);
  const myChords = useStore((s) => s.doc.myChords);
  const [includeAll, setIncludeAll] = useState(false);
  const suggestions = useMemo(
    () => groupSuggestions(SUGGESTED_GROUPS, new Set(myChords.map((e) => e.chordId)), groups),
    [myChords, groups],
  );

  return (
    <>
      <Dialog
        open={open && editing === null}
        onClose={onClose}
        title="Groups"
        footer={
          <>
            <Button onClick={onClose}>Close</Button>
            <Button variant="primary" icon={<Plus {...icon} />} onClick={() => setEditing('new')}>
              New group
            </Button>
          </>
        }
      >
        {groups.length === 0 ? (
          <EmptyState message="No groups yet." />
        ) : (
          <ul className={styles.groupList}>
            {groups.map((g) => (
              <li key={g.id} className={styles.groupItem}>
                <div className={styles.groupText}>
                  <strong>{g.name}</strong>
                  <span className={styles.groupMembers}>
                    {g.chordIds.length ? g.chordIds.map(title).join(' · ') : 'No chords'}
                  </span>
                </div>
                <IconButton
                  aria-label={`Edit ${g.name}`}
                  icon={<Pencil {...icon} />}
                  onClick={() => setEditing(g)}
                />
                <IconButton
                  aria-label={`Delete ${g.name}`}
                  icon={<Trash2 {...icon} />}
                  onClick={() => {
                    actions.deleteGroup(g.id);
                    toast({
                      message: 'Group deleted.',
                      action: { label: 'Undo', onClick: actions.undo },
                    });
                  }}
                />
              </li>
            ))}
          </ul>
        )}
        {suggestions.length ? (
          <section className={styles.suggestions} aria-labelledby="suggested-groups">
            <h3 id="suggested-groups">Suggested groups</h3>
            <p className="muted">Common substitutions with at least two of your chords.</p>
            <Toggle
              label="Include chords not in My Chords"
              checked={includeAll}
              onChange={setIncludeAll}
            />
            <ul className={styles.groupList}>
              {suggestions.map((sg) => {
                const ids = includeAll ? sg.chordIds : sg.mineIds;
                return (
                  <li key={sg.id} className={styles.groupItem}>
                    <div className={styles.groupText}>
                      <strong>{sg.name}</strong>
                      <span className={styles.groupMembers}>{ids.map(title).join(' · ')}</span>
                    </div>
                    <Button
                      size="sm"
                      icon={<Plus {...icon} />}
                      aria-label={`Add ${sg.name}`}
                      onClick={() => {
                        actions.createGroup({ name: sg.name, chordIds: ids });
                        toast({ message: `${sg.name} added.` });
                      }}
                    >
                      Add
                    </Button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </Dialog>
      {editing !== null ? (
        <GroupEditDialog
          group={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}

/** Create or edit a group: name, description, members. */
export function GroupEditDialog({
  group,
  onClose,
}: {
  group: ChordGroup | null;
  onClose: () => void;
}) {
  const actions = useActions();
  const title = useChordTitle();
  const [name, setName] = useState(group?.name ?? '');
  const [description, setDescription] = useState(group?.description ?? '');
  const [members, setMembers] = useState<string[]>(group?.chordIds ?? []);
  const [picker, setPicker] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const save = () => {
    const n = name.trim();
    if (!n) {
      setError('Enter a name.');
      return;
    }
    const patch = { name: n, description: description.trim() || undefined, chordIds: members };
    if (group) actions.updateGroup(group.id, patch);
    else actions.createGroup(patch);
    onClose();
  };

  return (
    <>
      <Dialog
        open={!picker}
        onClose={onClose}
        title={group ? 'Edit group' : 'New group'}
        footer={
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" onClick={save}>
              Save
            </Button>
          </>
        }
      >
        <div className={styles.stack}>
          <TextInput
            label="Name"
            value={name}
            error={error}
            placeholder="e.g. Bright C sounds"
            onChange={(e) => {
              setName(e.target.value);
              setError(undefined);
            }}
          />
          <TextInput
            label="Description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <div className={styles.stack}>
            <h3>Chords</h3>
            {members.length ? (
              <div className={styles.chips}>
                {members.map((id) => (
                  <Chip
                    key={id}
                    onRemove={() => setMembers(members.filter((m) => m !== id))}
                    removeLabel={`Remove ${title(id)}`}
                  >
                    {title(id)}
                  </Chip>
                ))}
              </div>
            ) : (
              <p className="muted">No chords yet.</p>
            )}
            <div>
              <Button size="sm" icon={<Plus {...icon} />} onClick={() => setPicker(true)}>
                Add chords
              </Button>
            </div>
          </div>
        </div>
      </Dialog>
      <ChordPicker
        open={picker}
        title="Add chords to the group"
        onlyMyChordsDefault
        excludeIds={new Set(members)}
        onClose={() => setPicker(false)}
        onConfirm={(ids) => {
          setMembers([...members, ...ids]);
          setPicker(false);
        }}
      />
    </>
  );
}
