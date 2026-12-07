import { useRef, useState } from 'react';
import { TapTempo } from '@/audio/tapTempo';
import type { ClickSound, PracticeSettings, SessionLength, TimeSignature } from '@/model/types';
import { beatsPerBar } from '@/practice/session';
import { normalizePattern, patternError, STRUM_PRESETS } from '@/practice/strum';
import { Button, NumberStepper, SegmentedControl, Select, Slider, TextInput, Toggle } from '@/ui';
import styles from './Practice.module.css';

export const MIN_BPM = 30;
export const MAX_BPM = 240;

const TIME_SIGNATURES: Array<{ value: TimeSignature; label: string }> = [
  { value: '2/4', label: '2/4' },
  { value: '3/4', label: '3/4' },
  { value: '4/4', label: '4/4' },
  { value: '6/8', label: '6/8' },
];

const SOUNDS: Array<{ value: ClickSound; label: string }> = [
  { value: 'click', label: 'Click' },
  { value: 'wood', label: 'Wood block' },
  { value: 'beep', label: 'Beep' },
];

const DEFAULT_LIMIT = { minutes: 10, items: 20 } as const;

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
        <Toggle
          label="Accent on beat 1"
          checked={settings.accentFirstBeat}
          onChange={(accentFirstBeat) => onChange({ accentFirstBeat })}
        />
        <Toggle
          label="Count-in (one bar)"
          checked={settings.countIn}
          onChange={(countIn) => onChange({ countIn })}
        />
      </div>
      <div className={styles.group}>
        <Select
          label="Time signature"
          value={settings.timeSignature}
          options={TIME_SIGNATURES}
          onChange={(timeSignature) => onChange({ timeSignature })}
        />
        <Select
          label="Sound"
          value={settings.sound}
          options={SOUNDS}
          onChange={(sound) => onChange({ sound })}
        />
        <Slider
          className={styles.slider}
          label={`Volume: ${Math.round(settings.volume * 100)} %`}
          value={Math.round(settings.volume * 100)}
          min={0}
          max={100}
          step={5}
          onChange={(v) => onChange({ volume: v / 100 })}
          valueText={`${Math.round(settings.volume * 100)} percent`}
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
        <Toggle
          label="Tempo trainer"
          checked={settings.tempoTrainer.enabled}
          onChange={(enabled) =>
            onChange({
              tempoTrainer: {
                ...settings.tempoTrainer,
                enabled,
                // Start with a target above the current tempo.
                targetBpm: Math.max(
                  settings.tempoTrainer.targetBpm,
                  Math.min(MAX_BPM, settings.bpm + 20),
                ),
              },
            })
          }
        />
        {settings.tempoTrainer.enabled ? (
          <>
            <NumberStepper
              label="Add BPM"
              value={settings.tempoTrainer.step}
              min={1}
              max={40}
              onChange={(step) => onChange({ tempoTrainer: { ...settings.tempoTrainer, step } })}
            />
            <NumberStepper
              label="Every"
              value={settings.tempoTrainer.every}
              min={1}
              max={64}
              onChange={(every) => onChange({ tempoTrainer: { ...settings.tempoTrainer, every } })}
            />
            <SegmentedControl
              label="Tempo step unit"
              value={settings.tempoTrainer.unit}
              onChange={(unit) => onChange({ tempoTrainer: { ...settings.tempoTrainer, unit } })}
              options={[
                { value: 'bars', label: 'Bars' },
                { value: 'rounds', label: 'Rounds' },
              ]}
            />
            <NumberStepper
              label="Up to BPM"
              value={settings.tempoTrainer.targetBpm}
              min={MIN_BPM}
              max={MAX_BPM}
              bigStep={5}
              onChange={(targetBpm) =>
                onChange({ tempoTrainer: { ...settings.tempoTrainer, targetBpm } })
              }
            />
            {settings.tempoTrainer.targetBpm <= settings.bpm ? (
              <p className={styles.hint}>The target must be above the start tempo.</p>
            ) : null}
          </>
        ) : null}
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
      <div className={styles.group}>
        <SegmentedControl
          label="Session length"
          value={settings.sessionLength.kind}
          onChange={(kind) => onChange({ sessionLength: lengthOf(kind, settings.sessionLength) })}
          options={[
            { value: 'unlimited', label: 'Unlimited' },
            { value: 'minutes', label: 'Minutes' },
            { value: 'items', label: notes ? 'Notes' : 'Chords' },
          ]}
        />
        {settings.sessionLength.kind !== 'unlimited' ? (
          <NumberStepper
            label={
              settings.sessionLength.kind === 'minutes' ? 'Minutes' : notes ? 'Notes' : 'Chords'
            }
            value={settings.sessionLength.value}
            min={1}
            max={settings.sessionLength.kind === 'minutes' ? 120 : 500}
            bigStep={5}
            onChange={(value) =>
              onChange({
                sessionLength: { kind: settings.sessionLength.kind as 'minutes' | 'items', value },
              })
            }
          />
        ) : null}
        {notes ? null : (
          <NumberStepper
            label="Capo"
            value={settings.capo}
            min={0}
            max={12}
            onChange={(capo) => onChange({ capo })}
          />
        )}
      </div>
      {notes ? null : <StrumPatternField settings={settings} onChange={onChange} />}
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
        <Toggle
          label={notes ? 'Warn before the next note' : 'Warn before a change'}
          checked={settings.changeWarning}
          onChange={(changeWarning) => onChange({ changeWarning })}
        />
        {notes ? null : (
          <Toggle
            label="Play the chord on each change"
            checked={settings.chordSoundOnChange}
            onChange={(chordSoundOnChange) => onChange({ chordSoundOnChange })}
          />
        )}
        {notes ? (
          <>
            <Toggle
              label="Play the note when the answer is shown"
              checked={settings.noteSoundOnReveal}
              onChange={(noteSoundOnReveal) => onChange({ noteSoundOnReveal })}
            />
            <Toggle
              label="Self-check (got it / missed)"
              checked={settings.selfCheck}
              onChange={(selfCheck) => onChange({ selfCheck })}
            />
          </>
        ) : null}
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

function lengthOf(kind: SessionLength['kind'], current: SessionLength): SessionLength {
  if (kind === 'unlimited') return { kind };
  if (current.kind === kind) return current;
  return { kind, value: DEFAULT_LIMIT[kind] };
}

const CUSTOM = 'custom';

/** FR-STR-01: none, a preset, or a custom pattern (D, U, -). */
function StrumPatternField({
  settings,
  onChange,
}: {
  settings: PracticeSettings;
  onChange: (patch: Partial<PracticeSettings>) => void;
}) {
  const current = normalizePattern(settings.strumPattern);
  const preset = STRUM_PRESETS.find((p) => p.pattern === current);
  const [custom, setCustom] = useState(!preset && current !== '');
  const [draft, setDraft] = useState(current);
  const bpb = beatsPerBar(settings.timeSignature);
  const choice = custom ? CUSTOM : (preset?.pattern ?? '');
  const error = custom ? patternError(draft, bpb) : null;
  return (
    <div className={styles.group}>
      <Select
        label="Strumming pattern"
        value={choice}
        options={[
          { value: '', label: 'None' },
          ...STRUM_PRESETS.filter((p) => patternError(p.pattern, bpb) === null).map((p) => ({
            value: p.pattern,
            label: p.label,
          })),
          { value: CUSTOM, label: 'Custom…' },
        ]}
        onChange={(v) => {
          if (v === CUSTOM) {
            setCustom(true);
            return;
          }
          setCustom(false);
          setDraft(v);
          onChange({ strumPattern: v });
        }}
      />
      {custom ? (
        <TextInput
          label="Pattern"
          value={draft}
          placeholder={'D-DU-UDU'}
          hint="D = down, U = up, - = pause; two per beat."
          error={error ?? undefined}
          onChange={(e) => {
            setDraft(e.target.value);
            if (patternError(e.target.value, bpb) === null)
              onChange({ strumPattern: normalizePattern(e.target.value) });
          }}
        />
      ) : null}
    </div>
  );
}
