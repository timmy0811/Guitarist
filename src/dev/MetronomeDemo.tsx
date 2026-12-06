import { useEffect, useRef, useState } from 'react';
import { BeatIndicator } from '@/audio/BeatIndicator';
import { metronome } from '@/audio/metronome';
import { TapTempo } from '@/audio/tapTempo';
import { usePauseWhenHidden } from '@/audio/usePauseWhenHidden';
import type { ClickSound } from '@/model/types';
import { Button, NumberStepper, SegmentedControl, Toggle } from '@/ui';
import styles from './Gallery.module.css';

export function MetronomeDemo() {
  const [running, setRunning] = useState(false);
  const [bpm, setBpm] = useState(60);
  const [beat, setBeat] = useState(-1);
  const [count, setCount] = useState(0);
  const [sound, setSound] = useState<ClickSound>('click');
  const [silent, setSilent] = useState(false);
  const tap = useRef(new TapTempo());

  useEffect(
    () =>
      metronome.onBeat((b) => {
        setBeat(b.beatInBar);
        setCount(b.beatIndex + 1);
      }),
    [],
  );
  useEffect(() => () => metronome.stop(), []);
  usePauseWhenHidden(() => {
    metronome.stop();
    setRunning(false);
    setBeat(-1);
  });

  const toggle = async () => {
    if (running) {
      metronome.stop();
      setBeat(-1);
      setRunning(false);
    } else {
      await metronome.start({ bpm, beatsPerBar: 4, accent: true, sound, volume: 0.8, silent });
      setRunning(true);
    }
  };

  return (
    <section className={styles.section}>
      <h2>Metronome</h2>
      <div className={styles.row}>
        <BeatIndicator beatsPerBar={4} current={beat} large />
        <span className="tabular">Beats: {count}</span>
      </div>
      <div className={styles.row}>
        <NumberStepper
          label="BPM"
          value={bpm}
          min={30}
          max={240}
          bigStep={5}
          onChange={(v) => {
            setBpm(v);
            metronome.setBpm(v);
          }}
        />
        <Button
          onClick={() => {
            const v = tap.current.tap(performance.now());
            if (v) {
              const c = Math.min(240, Math.max(30, v));
              setBpm(c);
              metronome.setBpm(c);
            }
          }}
        >
          Tap
        </Button>
        <SegmentedControl
          label="Sound"
          value={sound}
          onChange={(s) => {
            setSound(s);
            metronome.setSound(s);
          }}
          options={[
            { value: 'click', label: 'Click' },
            { value: 'wood', label: 'Wood' },
            { value: 'beep', label: 'Beep' },
          ]}
        />
      </div>
      <Toggle
        label="Silent"
        checked={silent}
        onChange={(v) => {
          setSilent(v);
          metronome.setSilent(v);
        }}
      />
      <div>
        <Button variant="primary" onClick={() => void toggle()}>
          {running ? 'Stop' : 'Start'}
        </Button>
      </div>
    </section>
  );
}
