import { Check } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cx } from '@/ui';
import type { Chord } from '@/model/types';
import { chordLongName } from '@/theory/chordName';
import { voicingToText } from '@/theory/voicing';
import { ChordDiagram } from './ChordDiagram';
import { defaultVoicing } from './chordUtils';
import styles from './ChordCard.module.css';

export function ChordCard({
  chord,
  inMyChords,
  actions,
}: {
  chord: Chord;
  inMyChords?: boolean;
  actions?: ReactNode;
}) {
  return (
    <div className={cx(styles.card, inMyChords && styles.mine)}>
      <Link to={`/chords/${encodeURIComponent(chord.id)}`} className={styles.link}>
        <ChordDiagram
          decorative
          voicing={defaultVoicing(chord)}
          root={chord.root}
          tuning={chord.tuning}
          label={chordLongName(chord.root, chord.type)}
          size="sm"
        />
        <span className={styles.title}>
          {chord.title}
          <span className="visually-hidden">: {voicingToText(defaultVoicing(chord))}</span>
        </span>
      </Link>
      <span className={styles.meta}>
        {inMyChords ? (
          <>
            <Check size={14} strokeWidth={1.75} aria-hidden="true" /> In My Chords
          </>
        ) : null}
      </span>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </div>
  );
}
