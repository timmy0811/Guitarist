import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ChordDiagram } from '@/features/chords/ChordDiagram';
import { defaultVoicing } from '@/features/chords/chordUtils';
import type { Chord } from '@/model/types';
import { useStore } from '@/store';
import { selectChordMap } from '@/store/selectors';
import { Dialog, TextInput } from '@/ui';
import { searchChords } from './searchChords';
import styles from './Search.module.css';

/** Search all chords by name (FR-GEN-07). Enter opens the first result. */
export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const all = useMemo(() => [...selectChordMap({ doc, library }).values()], [doc, library]);
  const myIds = useMemo(() => new Set(doc.myChords.map((e) => e.chordId)), [doc.myChords]);
  const results = useMemo(() => searchChords(all, myIds, query), [all, myIds, query]);
  const first = results.mine[0] ?? results.others[0];

  const close = () => {
    setQuery('');
    onClose();
  };
  const go = (c: Chord) => {
    close();
    navigate(`/chords/${encodeURIComponent(c.id)}`);
  };

  const list = (title: string, chords: Chord[]) =>
    chords.length ? (
      <section aria-label={title}>
        <h3 className={styles.heading}>{title}</h3>
        <ul className={styles.list}>
          {chords.map((c) => (
            <li key={c.id}>
              <button type="button" className={styles.result} onClick={() => go(c)}>
                <ChordDiagram decorative voicing={defaultVoicing(c)} size="xs" />
                <span>{c.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return (
    <Dialog open={open} onClose={close} title="Search chords" initialFocusRef={inputRef}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (first) go(first);
        }}
      >
        <TextInput
          ref={inputRef}
          label="Chord name"
          hideLabel
          type="search"
          placeholder="e.g. Am, sus, F#"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </form>
      <div className={styles.results}>
        {query.trim() && !first ? <p className="muted">No chords found.</p> : null}
        {list('My Chords', results.mine)}
        {list('Library and my creations', results.others)}
      </div>
    </Dialog>
  );
}
