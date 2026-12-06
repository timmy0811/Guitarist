import { useEffect, useState } from 'react';
import { PLUCK_SECONDS, playNote } from '@/audio/guitarSynth';
import { formatPitchClass, toPitchClass } from '@/theory/notes';
import { STANDARD_TUNING, stringNumber } from '@/theory/tuning';
import { Button, Dialog, Toggle } from '@/ui';
import styles from './Practice.module.css';

/** Reference tones for the open strings (FR-TUN-02). */
export function TuningDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [repeat, setRepeat] = useState(false);
  const [current, setCurrent] = useState<number | null>(null);

  // Repeat: replay the chosen string until another one is chosen or repeat is switched off.
  useEffect(() => {
    if (!open || !repeat || current === null) return;
    const id = window.setInterval(() => void playNote(current), PLUCK_SECONDS * 1000);
    return () => window.clearInterval(id);
  }, [open, repeat, current]);

  const close = () => {
    setCurrent(null);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Tuning"
      footer={<Button onClick={close}>Close</Button>}
    >
      <p className="muted">Standard tuning. Play a string and match it by ear.</p>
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
