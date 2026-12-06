import type { Voicing } from '@/model/types';
import { ChordDiagramView, type DiagramSize } from '@/features/chords/ChordDiagram';
import { voicingFrom } from '@/theory/testVoicing';
import styles from './Gallery.module.css';

const C = voicingFrom('x32010', '-32-1-');
const G = voicingFrom('320003', '21---3');
const F: Voicing = {
  ...voicingFrom('133211', '134211'),
  barres: [{ fret: 1, finger: 1, firstString: 0, lastString: 5 }],
};
const Bm: Voicing = {
  ...voicingFrom('x24432', '-13421', 2),
  barres: [{ fret: 2, finger: 1, firstString: 1, lastString: 5 }],
};
const A7sus4: Voicing = {
  ...voicingFrom('575755', '131411', 5),
  barres: [{ fret: 5, finger: 1, firstString: 0, lastString: 5 }],
};

const SIZES: DiagramSize[] = ['xs', 'sm', 'md', 'lg', 'xl'];

export function DiagramGallery() {
  return (
    <section className={styles.section}>
      <h2>Chord diagrams</h2>
      <div className={styles.row}>
        <ChordDiagramView voicing={C} title="C" label="C major" size="md" />
        <ChordDiagramView voicing={G} title="G" size="md" />
        <ChordDiagramView voicing={F} title="F" size="md" />
        <ChordDiagramView voicing={Bm} title="Bm" size="md" />
        <ChordDiagramView voicing={A7sus4} title="A7sus4" size="md" />
      </div>
      <h3>Mirrored (left-handed)</h3>
      <div className={styles.row}>
        <ChordDiagramView voicing={C} title="C" size="md" mirror />
        <ChordDiagramView voicing={Bm} title="Bm" size="md" mirror />
      </div>
      <h3>Horizontal</h3>
      <div className={styles.row}>
        <ChordDiagramView voicing={C} title="C" size="md" orientation="horizontal" />
        <ChordDiagramView voicing={A7sus4} title="A7sus4" size="md" orientation="horizontal" />
        <ChordDiagramView voicing={Bm} title="Bm" size="md" orientation="horizontal" mirror />
      </div>
      <h3>Note names, root highlight, no fingers</h3>
      <div className={styles.row}>
        <ChordDiagramView
          voicing={C}
          title="C"
          size="lg"
          stringLabels={[null, 'C', 'E', 'G', 'C', 'E']}
          rootStrings={[1, 4]}
          showFingers={false}
        />
      </div>
      <h3>Sizes</h3>
      <div className={styles.row}>
        {SIZES.map((s) => (
          <ChordDiagramView key={s} voicing={F} title={s === 'xs' ? undefined : 'F'} size={s} />
        ))}
      </div>
    </section>
  );
}
