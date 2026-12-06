import { Copy, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import type { Chord } from '@/model/types';
import { ChordCard } from '@/features/chords/ChordCard';
import chordCardStyles from '@/features/chords/ChordCard.module.css';
import { useActions, useStore } from '@/store';
import { Button, EmptyState, IconButton, PageHeader } from '@/ui';
import { DeleteChordDialog } from './DeleteChordDialog';
import { DEFAULT_FILTER, filterChords, type ChordFilter } from './filterChords';
import { LibraryFilters } from './LibraryFilters';
import styles from './LibraryPage.module.css';

const icon = { size: 16, strokeWidth: 1.75 };

export function LibraryPage() {
  const library = useStore((s) => s.library);
  const own = useStore((s) => s.doc.ownChords);
  const myChords = useStore((s) => s.doc.myChords);
  const actions = useActions();
  const navigate = useNavigate();
  const [filter, setFilter] = useState<ChordFilter>(DEFAULT_FILTER);
  const [toDelete, setToDelete] = useState<Chord | null>(null);

  const mine = useMemo(() => new Set(myChords.map((e) => e.chordId)), [myChords]);
  const libResults = useMemo(() => filterChords(library, filter), [library, filter]);
  const ownResults = useMemo(
    () => filterChords(own, { ...filter, beginnerFirst: false }),
    [own, filter],
  );

  const cardActions = (chord: Chord) => (
    <>
      {mine.has(chord.id) ? (
        <Button size="sm" variant="ghost" disabled>
          Added
        </Button>
      ) : (
        <Button
          size="sm"
          variant="ghost"
          icon={<Plus {...icon} />}
          onClick={() => actions.addToMyChords([chord.id])}
          aria-label={`Add ${chord.title} to My Chords`}
        >
          Add
        </Button>
      )}
      <IconButton
        size="sm"
        aria-label={`Duplicate and edit ${chord.title}`}
        icon={<Copy {...icon} />}
        onClick={() => navigate(`/editor/new?from=${encodeURIComponent(chord.id)}`)}
      />
      {chord.source === 'own' ? (
        <>
          <IconButton
            size="sm"
            aria-label={`Edit ${chord.title}`}
            icon={<Pencil {...icon} />}
            onClick={() => navigate(`/editor/${encodeURIComponent(chord.id)}`)}
          />
          <IconButton
            size="sm"
            aria-label={`Delete ${chord.title}`}
            icon={<Trash2 {...icon} />}
            onClick={() => setToDelete(chord)}
          />
        </>
      ) : null}
    </>
  );

  return (
    <>
      <PageHeader
        title="Library"
        actions={
          <Button
            variant="primary"
            icon={<Plus {...icon} />}
            onClick={() => navigate('/editor/new')}
          >
            Create chord
          </Button>
        }
      />
      <LibraryFilters filter={filter} onChange={setFilter} />

      <section className={styles.section} aria-labelledby="lib-heading">
        <h2 id="lib-heading">Library</h2>
        {libResults.length ? (
          <div className={chordCardStyles.grid}>
            {libResults.map((c) => (
              <ChordCard
                key={c.id}
                chord={c}
                inMyChords={mine.has(c.id)}
                actions={cardActions(c)}
              />
            ))}
          </div>
        ) : (
          <EmptyState message="No chords match the filters." />
        )}
      </section>

      <section className={styles.section} aria-labelledby="own-heading">
        <h2 id="own-heading">My creations</h2>
        {own.length === 0 ? (
          <EmptyState
            message="No own chords yet."
            action={<Button onClick={() => navigate('/editor/new')}>Create chord</Button>}
          />
        ) : ownResults.length ? (
          <div className={chordCardStyles.grid}>
            {ownResults.map((c) => (
              <ChordCard
                key={c.id}
                chord={c}
                inMyChords={mine.has(c.id)}
                actions={cardActions(c)}
              />
            ))}
          </div>
        ) : (
          <EmptyState message="No own chords match the filters." />
        )}
      </section>
      <DeleteChordDialog chord={toDelete} onClose={() => setToDelete(null)} />
    </>
  );
}
