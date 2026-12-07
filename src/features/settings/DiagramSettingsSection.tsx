import { ChordDiagram } from '@/features/chords/ChordDiagram';
import { defaultVoicing } from '@/features/chords/chordUtils';
import { useActions, useStore } from '@/store';
import { selectChordById } from '@/store/selectors';
import { SegmentedControl, Toggle } from '@/ui';
import styles from './Settings.module.css';

const PREVIEW_ID = 'lib:C-maj';

/** Handedness, orientation, frets shown, finger numbers, note names and root highlight (FR-SET-04/05, FR-ED-09, FR-DIA-05/06). */
export function DiagramSettingsSection() {
  const settings = useStore((s) => s.doc.settings);
  const preview = useStore((s) => selectChordById(s, PREVIEW_ID));
  const actions = useActions();
  return (
    <div className={styles.diagramSettings}>
      <div className={styles.subsection}>
        <SegmentedControl
          label="Hand"
          value={settings.leftHanded ? 'left' : 'right'}
          onChange={(v) => actions.updateSettings({ leftHanded: v === 'left' })}
          options={[
            { value: 'right', label: 'Right-handed' },
            { value: 'left', label: 'Left-handed' },
          ]}
        />
        <SegmentedControl
          label="Diagram orientation"
          value={settings.diagramOrientation}
          onChange={(diagramOrientation) => actions.updateSettings({ diagramOrientation })}
          options={[
            { value: 'vertical', label: 'Vertical' },
            { value: 'horizontal', label: 'Horizontal' },
          ]}
        />
        <SegmentedControl
          label="Frets shown"
          value={String(settings.visibleFrets) as '4' | '5' | '6'}
          onChange={(v) => actions.updateSettings({ visibleFrets: Number(v) })}
          options={[
            { value: '4', label: '4' },
            { value: '5', label: '5' },
            { value: '6', label: '6' },
          ]}
        />
        <Toggle
          label="Finger numbers"
          checked={settings.showFingerNumbers}
          onChange={(showFingerNumbers) => actions.updateSettings({ showFingerNumbers })}
        />
        <Toggle
          label="Note names under the strings"
          checked={settings.showNoteNames}
          onChange={(showNoteNames) => actions.updateSettings({ showNoteNames })}
        />
        <Toggle
          label="Play chords when a diagram is clicked"
          checked={settings.chordSound}
          onChange={(chordSound) => actions.updateSettings({ chordSound })}
        />
        <Toggle
          label="Highlight root notes"
          checked={settings.highlightRoot}
          onChange={(highlightRoot) => actions.updateSettings({ highlightRoot })}
        />
      </div>
      {preview ? (
        <figure className={styles.preview}>
          <ChordDiagram
            voicing={defaultVoicing(preview)}
            root={preview.root}
            tuning={preview.tuning}
            label="Preview, C major"
            size="md"
            playable
          />
          <figcaption>Preview: C</figcaption>
        </figure>
      ) : null}
    </div>
  );
}
