import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ChordPicker } from '@/features/chords/ChordPicker';
import type { Song } from '@/model/types';
import { useActions, useStore } from '@/store';
import { selectChordMap } from '@/store/selectors';
import {
  Button,
  Chip,
  ConfirmDialog,
  Dialog,
  EmptyState,
  IconButton,
  PageHeader,
  TextInput,
  useToast,
} from '@/ui';
import styles from './Songs.module.css';
import { normalizeSongUrl } from './url';

const icon = { size: 16, strokeWidth: 1.75 };

function useChordTitles() {
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  const map = useMemo(() => selectChordMap({ doc, library }), [doc, library]);
  return (id: string) => map.get(id)?.title ?? 'Unknown chord';
}

export function SongsPage() {
  const songs = useStore((s) => s.doc.songs);
  const actions = useActions();
  const toast = useToast();
  const title = useChordTitles();
  const [adding, setAdding] = useState(false);
  const [toDelete, setToDelete] = useState<Song | null>(null);
  const sorted = useMemo(() => [...songs].sort((a, b) => a.title.localeCompare(b.title)), [songs]);

  const addButton = (
    <Button variant="primary" icon={<Plus {...icon} />} onClick={() => setAdding(true)}>
      Add song
    </Button>
  );

  return (
    <>
      <PageHeader title="Songs" actions={songs.length ? addButton : undefined} />
      {songs.length === 0 ? (
        <EmptyState message="No songs yet." action={addButton} />
      ) : (
        <table className={styles.table} aria-label="Songs">
          <thead>
            <tr>
              <th scope="col">Title</th>
              <th scope="col">Chords</th>
              <th scope="col">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((s) => (
              <tr key={s.id}>
                <td className={styles.titleCell}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer">
                    {s.title}
                    <ExternalLink size={14} strokeWidth={1.75} aria-hidden="true" />
                    <span className="visually-hidden">(opens in a new tab)</span>
                  </a>
                </td>
                <td className={styles.chords}>
                  {s.chordIds.map(title).join(' · ') || <span className="muted">–</span>}
                </td>
                <td className={styles.actionsCell}>
                  <IconButton
                    aria-label={`Delete ${s.title}`}
                    icon={<Trash2 {...icon} />}
                    onClick={() => setToDelete(s)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {adding ? <AddSongDialog onClose={() => setAdding(false)} /> : null}
      <ConfirmDialog
        open={toDelete !== null}
        title={`Delete ${toDelete?.title ?? ''}?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={() => {
          if (toDelete) {
            actions.deleteSong(toDelete.id);
            toast({ message: 'Song deleted.', action: { label: 'Undo', onClick: actions.undo } });
          }
          setToDelete(null);
        }}
      >
        <p>The link is removed from your list.</p>
      </ConfirmDialog>
    </>
  );
}

function AddSongDialog({ onClose }: { onClose: () => void }) {
  const actions = useActions();
  const title = useChordTitles();
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [chordIds, setChordIds] = useState<string[]>([]);
  const [errors, setErrors] = useState<{ title?: string; url?: string }>({});
  const [picker, setPicker] = useState(false);

  const save = () => {
    const t = name.trim();
    const u = normalizeSongUrl(url);
    const next = { title: t ? undefined : 'Enter a title.', url: u.ok ? undefined : u.error };
    setErrors(next);
    if (!t || !u.ok) return;
    actions.addSong({ title: t, url: u.url, chordIds });
    onClose();
  };

  return (
    <>
      <Dialog
        open={!picker}
        onClose={onClose}
        title="Add song"
        footer={
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="primary" onClick={save}>
              Save
            </Button>
          </>
        }
      >
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <TextInput
            label="Title"
            value={name}
            error={errors.title}
            onChange={(e) => setName(e.target.value)}
          />
          <TextInput
            label="URL"
            value={url}
            inputMode="url"
            placeholder="https://"
            error={errors.url}
            onChange={(e) => setUrl(e.target.value)}
            onBlur={() => {
              const r = normalizeSongUrl(url);
              if (url.trim() && r.ok) setUrl(r.url);
            }}
          />
          <div className={styles.form}>
            <h3>Chords</h3>
            <div className={styles.chips}>
              {chordIds.map((id, i) => (
                <Chip
                  key={`${id}-${i}`}
                  onRemove={() => setChordIds(chordIds.filter((_, j) => j !== i))}
                  removeLabel={`Remove ${title(id)}`}
                >
                  {title(id)}
                </Chip>
              ))}
              <Button size="sm" icon={<Plus {...icon} />} onClick={() => setPicker(true)}>
                Add chords
              </Button>
            </div>
          </div>
          <button type="submit" hidden />
        </form>
      </Dialog>
      <ChordPicker
        open={picker}
        title="Chords in this song"
        onlyMyChordsDefault={false}
        excludeIds={new Set(chordIds)}
        onClose={() => setPicker(false)}
        onConfirm={(ids) => {
          setChordIds([...chordIds, ...ids]);
          setPicker(false);
        }}
      />
    </>
  );
}
