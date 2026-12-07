import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ChordPicker } from '@/features/chords/ChordPicker';
import type { Song } from '@/model/types';
import { useActions, useStore } from '@/store';
import { selectChordMap } from '@/store/selectors';
import {
  Button,
  Chip,
  Dialog,
  EmptyState,
  IconButton,
  PageHeader,
  TextInput,
  useToast,
} from '@/ui';
import { normalizeForSearch } from '@/theory/notes';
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
  const myChordIds = useStore((s) => s.doc.myChords);
  const mine = useMemo(() => new Set(myChordIds.map((e) => e.chordId)), [myChordIds]);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Song | null>(null);
  const remove = (item: Song) => {
    actions.deleteSong(item.id);
    toast({ message: `${item.title} deleted.`, action: { label: 'Undo', onClick: actions.undo } });
  };
  const [query, setQuery] = useState('');
  const sorted = useMemo(() => {
    // FR-SONG-06: filter by title (case-insensitive, ♯/♭ typed as #/b).
    const q = normalizeForSearch(query.trim());
    return [...songs]
      .filter((s) => !q || normalizeForSearch(s.title).includes(q))
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [songs, query]);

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
        <>
          <TextInput
            className={styles.search}
            label="Search songs"
            hideLabel
            type="search"
            placeholder="Search by title"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {sorted.length === 0 ? (
            <p className={styles.noMatch} role="status">
              No song matches “{query.trim()}”.
            </p>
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
                      {s.chordIds.length ? (
                        <span className={styles.chordList}>
                          {s.chordIds.map((id, i) => (
                            <span
                              key={`${id}-${i}`}
                              className={mine.has(id) ? styles.chordMine : styles.chordNew}
                            >
                              {title(id)}
                              {mine.has(id) ? null : (
                                <span className="visually-hidden"> (not learned)</span>
                              )}
                            </span>
                          ))}
                        </span>
                      ) : (
                        <span className="muted">–</span>
                      )}
                    </td>
                    <td className={styles.actionsCell}>
                      <IconButton
                        aria-label={`Edit ${s.title}`}
                        icon={<Pencil {...icon} />}
                        onClick={() => setEditing(s)}
                      />
                      <IconButton
                        aria-label={`Delete ${s.title}`}
                        icon={<Trash2 {...icon} />}
                        onClick={() => remove(s)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
      {adding ? <SongDialog onClose={() => setAdding(false)} /> : null}
      {editing ? <SongDialog song={editing} onClose={() => setEditing(null)} /> : null}
    </>
  );
}

/** Add a song, or edit one when `song` is given (FR-SONG-04). */
function SongDialog({ song, onClose }: { song?: Song; onClose: () => void }) {
  const actions = useActions();
  const title = useChordTitles();
  const [name, setName] = useState(song?.title ?? '');
  const [url, setUrl] = useState(song?.url ?? '');
  const [chordIds, setChordIds] = useState<string[]>(song?.chordIds ?? []);
  const [errors, setErrors] = useState<{ title?: string; url?: string }>({});
  const [picker, setPicker] = useState(false);

  const save = () => {
    const t = name.trim();
    const u = normalizeSongUrl(url);
    const next = { title: t ? undefined : 'Enter a title.', url: u.ok ? undefined : u.error };
    setErrors(next);
    if (!t || !u.ok) return;
    if (song) actions.updateSong(song.id, { title: t, url: u.url, chordIds });
    else actions.addSong({ title: t, url: u.url, chordIds });
    onClose();
  };

  return (
    <>
      <Dialog
        open={!picker}
        onClose={onClose}
        title={song ? 'Edit song' : 'Add song'}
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
