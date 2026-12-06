import { useEffect, useMemo, useRef, useState } from 'react';
import { metronome } from '@/audio/metronome';
import { nowIso } from '@/model/ids';
import { useActions, useStore } from '@/store';
import { selectChordMap, selectMyChords } from '@/store/selectors';
import { Button, EmptyState, NumberStepper, PageHeader, Select, Toggle, useToast } from '@/ui';
import { PairChart } from './PairChart';
import { pairHistories, pairKey } from './stats';
import styles from './Stats.module.css';

const DURATION_MS = 60_000;
type Phase = 'ready' | 'running' | 'done';

/** One-minute changes (FR-PR-07) with history per chord pair (FR-ST-03). */
export function OneMinutePage() {
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  const actions = useActions();
  const toast = useToast();
  const mine = useMemo(() => selectMyChords({ doc, library }), [doc, library]);
  const chordMap = useMemo(() => selectChordMap({ doc, library }), [doc, library]);
  const titleOf = (id: string) => chordMap.get(id)?.title ?? 'Unknown chord';

  const [a, setA] = useState(mine[0]?.id ?? '');
  const [b, setB] = useState(mine[1]?.id ?? '');
  const [clickOn, setClickOn] = useState(false);
  const [bpm, setBpm] = useState(60);
  const [phase, setPhase] = useState<Phase>('ready');
  const [count, setCount] = useState(0);
  const [leftMs, setLeftMs] = useState(DURATION_MS);
  const endAt = useRef(0);

  useEffect(() => {
    if (phase !== 'running') return;
    const id = window.setInterval(() => {
      const left = Math.max(0, endAt.current - performance.now());
      setLeftMs(left);
      if (left === 0) {
        metronome.stop();
        setPhase('done');
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [phase]);
  useEffect(() => () => metronome.stop(), []);

  // Space counts a change while running.
  useEffect(() => {
    if (phase !== 'running') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ') return;
      e.preventDefault();
      setCount((c) => c + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  const options = mine.map((c) => ({ value: c.id, label: c.title }));
  const valid = a !== '' && b !== '' && a !== b;
  const histories = useMemo(() => pairHistories(doc.oneMinuteResults), [doc.oneMinuteResults]);
  const current = histories.find((h) => h.key === pairKey(a, b));

  const start = () => {
    setCount(0);
    setLeftMs(DURATION_MS);
    endAt.current = performance.now() + DURATION_MS;
    setPhase('running');
    if (clickOn)
      void metronome.start({
        bpm,
        beatsPerBar: 4,
        accent: true,
        sound: 'click',
        volume: 0.8,
        silent: false,
      });
  };
  const stop = () => {
    metronome.stop();
    setPhase('ready');
    setLeftMs(DURATION_MS);
  };
  const save = () => {
    actions.addOneMinuteResult({ chordA: a, chordB: b, date: nowIso(), count });
    toast({ message: `Saved: ${count} changes.` });
    setPhase('ready');
    setLeftMs(DURATION_MS);
  };

  const seconds = Math.ceil(leftMs / 1000);

  return (
    <>
      <PageHeader title="One-minute changes" back="/practice" />
      {mine.length < 2 ? (
        <EmptyState message="Add at least two chords to My Chords first." />
      ) : (
        <div className={styles.page}>
          <section className={styles.card} aria-label="Exercise">
            <p className={styles.muted}>
              Switch between two chords as often as you can in one minute. Count each change with
              the button or Space, or enter the number at the end.
            </p>
            <div className={styles.row}>
              <Select
                label="Chord 1"
                value={a}
                options={options}
                onChange={setA}
                disabled={phase !== 'ready'}
              />
              <Select
                label="Chord 2"
                value={b}
                options={options}
                onChange={setB}
                disabled={phase !== 'ready'}
              />
              <Toggle label="Metronome" checked={clickOn} onChange={setClickOn} />
              {clickOn ? (
                <NumberStepper
                  label="BPM"
                  value={bpm}
                  min={30}
                  max={240}
                  bigStep={5}
                  onChange={setBpm}
                />
              ) : null}
            </div>
            {!valid ? <p className={styles.muted}>Choose two different chords.</p> : null}

            <div className={styles.runner}>
              <span className={styles.clock} aria-live="off">
                {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
              </span>
              <span className={styles.count} data-testid="omc-count" aria-live="polite">
                {count}
              </span>
              {phase === 'ready' ? (
                <Button variant="primary" size="lg" disabled={!valid} onClick={start}>
                  Start
                </Button>
              ) : phase === 'running' ? (
                <>
                  <Button
                    variant="primary"
                    size="lg"
                    className={styles.plus}
                    onClick={() => setCount((c) => c + 1)}
                  >
                    +1 change
                  </Button>
                  <Button onClick={stop}>Cancel</Button>
                </>
              ) : (
                <>
                  <p>Time is up. Correct the number if you counted yourself.</p>
                  <NumberStepper
                    label="Changes"
                    value={count}
                    min={0}
                    max={999}
                    bigStep={5}
                    onChange={setCount}
                  />
                  <div className={styles.row}>
                    <Button onClick={stop}>Discard</Button>
                    <Button variant="primary" onClick={save}>
                      Save result
                    </Button>
                  </div>
                </>
              )}
            </div>
          </section>

          {current ? (
            <section className={styles.card} aria-labelledby="omc-this-pair">
              <h2 id="omc-this-pair">
                {titleOf(a)} ↔ {titleOf(b)}
              </h2>
              <PairChart
                counts={current.results.map((r) => r.count)}
                label={`${titleOf(a)} and ${titleOf(b)}`}
              />
              <span className={styles.muted}>
                Best {current.best} · last {current.results[current.results.length - 1]!.count} ·{' '}
                {current.results.length} {current.results.length === 1 ? 'try' : 'tries'}
              </span>
            </section>
          ) : null}

          {histories.length ? (
            <section className={styles.card} aria-labelledby="omc-history">
              <h2 id="omc-history">All pairs</h2>
              <ul className={styles.pairs}>
                {histories.map((h) => {
                  const label = `${titleOf(h.chordA)} ↔ ${titleOf(h.chordB)}`;
                  return (
                    <li key={h.key} className={styles.pair}>
                      <div className={styles.pairText}>
                        <strong>{label}</strong>
                        <span className={styles.muted}>
                          Best {h.best} · {h.results.length}{' '}
                          {h.results.length === 1 ? 'try' : 'tries'}
                        </span>
                      </div>
                      <PairChart counts={h.results.map((r) => r.count)} label={label} />
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </>
  );
}
