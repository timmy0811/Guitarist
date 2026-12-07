import { useEffect, useState } from 'react';
import { PLUCK_SECONDS, playNote } from '@/audio/guitarSynth';
import { isMicrophoneSupported, micErrorText, usePitchListener } from '@/audio/microphone';
import { tunerTarget } from '@/audio/pitch';
import { formatPitchClass, toPitchClass } from '@/theory/notes';
import { STANDARD_TUNING, stringNumber } from '@/theory/tuning';
import { Button, Dialog, Toggle } from '@/ui';
import styles from './Practice.module.css';

const noteName = (midi: number) => formatPitchClass(toPitchClass(midi));

/** Microphone tuner (FR-TUN-01): heard note, closest string and a cents meter. */
function Tuner({ active }: { active: boolean }) {
  const { reading, error, listening } = usePitchListener(active);
  if (error) return <p className={styles.tunerError}>{micErrorText(error)}</p>;
  if (!active) return null;
  const target = reading ? tunerTarget(reading.frequency, STANDARD_TUNING) : null;
  const shown = target ? Math.max(-50, Math.min(50, target.cents)) : 0;
  const verdict = !target
    ? listening
      ? 'Play one string'
      : 'Starting microphone…'
    : target.inTune
      ? 'In tune'
      : target.cents < 0
        ? `${-target.cents} cents flat · tune up`
        : `${target.cents} cents sharp · tune down`;
  return (
    <div className={styles.tuner} data-testid="tuner">
      <div className={styles.tunerHead}>
        <span className={styles.tunerNote}>{reading ? noteName(reading.midi) : '–'}</span>
        <span className={styles.tunerString}>
          {target
            ? `String ${stringNumber(target.stringIndex)} (${noteName(target.targetMidi)})`
            : ' '}
        </span>
      </div>
      <div
        className={styles.meter}
        role="meter"
        aria-label="Tuning"
        aria-valuemin={-50}
        aria-valuemax={50}
        aria-valuenow={target ? shown : 0}
        aria-valuetext={verdict}
      >
        <span className={styles.meterCentre} />
        {target ? (
          <span
            className={`${styles.needle} ${target.inTune ? styles.needleInTune : ''}`}
            style={{ left: `${50 + shown}%` }}
          />
        ) : null}
      </div>
      <div className={styles.meterScale} aria-hidden="true">
        <span>−50</span>
        <span>0</span>
        <span>+50</span>
      </div>
      <p
        className={`${styles.verdict} ${target?.inTune ? styles.verdictInTune : ''}`}
        aria-live="polite"
      >
        {verdict}
      </p>
    </div>
  );
}

/** Reference tones for the open strings (FR-TUN-02) and the microphone tuner (FR-TUN-01). */
export function TuningDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [repeat, setRepeat] = useState(false);
  const [current, setCurrent] = useState<number | null>(null);
  const [mic, setMic] = useState(false);

  // Repeat: replay the chosen string until another one is chosen or repeat is switched off.
  useEffect(() => {
    if (!open || !repeat || current === null) return;
    const id = window.setInterval(() => void playNote(current), PLUCK_SECONDS * 1000);
    return () => window.clearInterval(id);
  }, [open, repeat, current]);

  const close = () => {
    setCurrent(null);
    setMic(false);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Tuning"
      footer={<Button onClick={close}>Close</Button>}
    >
      <p className="muted">Standard tuning.</p>
      {isMicrophoneSupported() ? (
        <>
          <Toggle label="Tuner (microphone)" checked={mic} onChange={setMic} />
          <Tuner active={open && mic} />
        </>
      ) : (
        <p className="muted">{micErrorText('unsupported')}</p>
      )}
      <h3 className={styles.tuningHeading}>Reference tones</h3>
      <div className={styles.tuning} role="group" aria-label="Strings">
        {STANDARD_TUNING.map((midi, i) => {
          const name = formatPitchClass(toPitchClass(midi));
          return (
            <Button
              key={i}
              aria-pressed={current === midi}
              aria-label={`String ${stringNumber(i)}, ${name}`}
              onClick={() => {
                setCurrent(midi);
                void playNote(midi);
              }}
            >
              <span className={styles.tuningName}>{name}</span>
              <span className={styles.tuningString}>{stringNumber(i)}</span>
            </Button>
          );
        })}
      </div>
      <Toggle label="Repeat" checked={repeat} onChange={setRepeat} />
    </Dialog>
  );
}
