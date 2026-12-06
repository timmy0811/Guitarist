import { useState } from 'react';
import type { NotePosition, StringIndex } from '@/model/types';
import { formatPitchClass } from '@/theory/notes';
import { STANDARD_TUNING, stringNumber } from '@/theory/tuning';
import { Button, Chip, Dialog, NumberStepper, SegmentedControl, Toggle } from '@/ui';
import { quickSelectPositions } from './fretboardLayout';
import styles from './Notes.module.css';

const STRINGS: StringIndex[] = [0, 1, 2, 3, 4, 5];

export function QuickSelectDialog({
  open,
  onClose,
  onApply,
  maxFret = 15,
}: {
  open: boolean;
  onClose: () => void;
  onApply: (positions: NotePosition[], mode: 'add' | 'replace') => void;
  maxFret?: number;
}) {
  const [strings, setStrings] = useState<StringIndex[]>([0]);
  const [fromFret, setFrom] = useState(0);
  const [toFret, setTo] = useState(12);
  const [naturalOnly, setNatural] = useState(true);
  const [mode, setMode] = useState<'add' | 'replace'>('add');
  const positions = quickSelectPositions({ strings, fromFret, toFret, naturalOnly });

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Quick select"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={positions.length === 0}
            onClick={() => onApply(positions, mode)}
          >
            {mode === 'add' ? 'Add' : 'Replace with'} {positions.length} positions
          </Button>
        </>
      }
    >
      <div className={styles.stack}>
        <div role="group" aria-label="Strings" className={styles.chips}>
          {[...STRINGS].reverse().map((s) => (
            <Chip
              key={s}
              selected={strings.includes(s)}
              onClick={() =>
                setStrings(strings.includes(s) ? strings.filter((x) => x !== s) : [...strings, s])
              }
            >
              String {stringNumber(s)} ({formatPitchClass(STANDARD_TUNING[s]!)})
            </Chip>
          ))}
        </div>
        <div className={styles.row}>
          <NumberStepper
            label="From fret"
            value={fromFret}
            min={0}
            max={maxFret}
            onChange={setFrom}
          />
          <NumberStepper label="To fret" value={toFret} min={0} max={maxFret} onChange={setTo} />
        </div>
        <Toggle label="Natural notes only" checked={naturalOnly} onChange={setNatural} />
        <SegmentedControl
          label="Known notes"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'add', label: 'Add to known' },
            { value: 'replace', label: 'Replace known' },
          ]}
        />
      </div>
    </Dialog>
  );
}
