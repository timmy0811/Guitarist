import { useRef } from 'react';
import { TapTempo } from '@/audio/tapTempo';
import type { PracticeSettings } from '@/model/types';
import { Button, NumberStepper, SegmentedControl, Slider, Toggle } from '@/ui';
import styles from './Practice.module.css';

export const MIN_BPM = 30;
export const MAX_BPM = 240;

/** Shared practice settings (FR-PS-*). Used in the set editor, before "All … random" and in Settings. */
export function PracticeSettingsPanel({
  settings,
  onChange,
  kind,
}: {
  settings: PracticeSettings;
  onChange: (patch: Partial<PracticeSettings>) => void;
  kind: 'chords' | 'notes';
}) {
  const tap = useRef(new TapTempo());
  const notes = kind === 'notes';
  const setBpm = (bpm: number) => onChange({ bpm: Math.min(MAX_BPM, Math.max(MIN_BPM, bpm)) });

  return (
    <div className={styles.panel}>
      <div className={styles.group}>
        <Toggle
          label="Metronome"
          checked={settings.metronomeOn}
          onChange={(metronomeOn) => onChange({ metronomeOn })}
        />
      </div>
      <div className={styles.bpm}>
        <Slider
          className={styles.slider}
          label={`Tempo: ${settings.bpm} BPM`}
          value={settings.bpm}
          min={MIN_BPM}
          max={MAX_BPM}
          onChange={setBpm}
          valueText={`${settings.bpm} BPM`}
        />
        <NumberStepper
          label="BPM"
          value={settings.bpm}
          min={MIN_BPM}
          max={MAX_BPM}
          bigStep={5}
          onChange={setBpm}
        />
        <Button
          onClick={() => {
            const bpm = tap.current.tap(performance.now());
            if (bpm) setBpm(bpm);
          }}
        >
          Tap
        </Button>
      </div>
      <div className={styles.group}>
        <NumberStepper
          label={notes ? 'Next note every' : 'Change chord every'}
          value={settings.changeEvery.amount}
          min={1}
          max={64}
          onChange={(amount) => onChange({ changeEvery: { ...settings.changeEvery, amount } })}
        />
        <SegmentedControl
          label="Unit"
          value={settings.changeEvery.unit}
          onChange={(unit) => onChange({ changeEvery: { ...settings.changeEvery, unit } })}
          options={[
            { value: 'beats', label: 'Beats' },
            { value: 'bars', label: 'Bars' },
          ]}
        />
        <SegmentedControl
          label="Advance"
          value={settings.advance}
          onChange={(advance) => onChange({ advance })}
          options={[
            { value: 'auto', label: 'Automatic' },
            { value: 'manual', label: 'Manual' },
          ]}
        />
      </div>
      <div className={styles.toggles}>
        <Toggle
          label={notes ? 'Show next note' : 'Show next chord'}
          checked={settings.showNext}
          onChange={(showNext) => onChange({ showNext })}
        />
        <Toggle
          label={notes ? 'Hide answer' : 'Hide current diagram'}
          checked={settings.hideCurrentDiagram}
          onChange={(hideCurrentDiagram) => onChange({ hideCurrentDiagram })}
        />
        {notes ? null : (
          <Toggle
            label="Hide next diagram"
            checked={settings.hideNextDiagram}
            onChange={(hideNextDiagram) => onChange({ hideNextDiagram })}
          />
        )}
        <Toggle
          label="Reveal on tap"
          checked={settings.revealOnTap}
          onChange={(revealOnTap) => onChange({ revealOnTap })}
        />
        {notes ? null : (
          <Toggle
            label="Show substitutes (from groups)"
            checked={settings.substitutionMode}
            onChange={(substitutionMode) => onChange({ substitutionMode })}
          />
        )}
        {notes ? (
          <Toggle
            label="Reveal answer automatically"
            checked={settings.revealAutomatically}
            onChange={(revealAutomatically) => onChange({ revealAutomatically })}
          />
        ) : null}
      </div>
    </div>
  );
}
