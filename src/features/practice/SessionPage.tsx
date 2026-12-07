import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Keyboard,
  Maximize,
  Mic,
  MicOff,
  Minimize,
  Pause,
  Play,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useWakeLock } from '@/app/wakeLock';
import { BeatIndicator } from '@/audio/BeatIndicator';
import { playChord, playNote } from '@/audio/guitarSynth';
import { midiAt } from '@/theory/fretboard';
import { metronome } from '@/audio/metronome';
import { isMicrophoneSupported, micErrorText, usePitchListener } from '@/audio/microphone';
import { HEARD_FRAMES, isHeardCorrect } from '@/practice/listen';
import { currentSlot, parsePattern, slotCounts } from '@/practice/strum';
import { formatPitchClass, toPitchClass } from '@/theory/notes';
import { usePauseWhenHidden } from '@/audio/usePauseWhenHidden';
import { ChordDiagram } from '@/features/chords/ChordDiagram';
import { defaultVoicing } from '@/features/chords/chordUtils';
import { nowIso } from '@/model/ids';
import type { Chord, PracticeSettings } from '@/model/types';
import type { PracticeItem } from '@/practice/items';
import { randomSeed } from '@/practice/rng';
import {
  configFromSettings,
  createSession,
  currentIndex,
  nextIndex,
  onLastBeat,
  upcomingBeatIsLast,
  requiredBeats,
  roundNumber,
  sessionReducer,
  type SessionState,
} from '@/practice/session';
import { resolveSource, type ResolvedSource } from '@/practice/source';
import { useActions, useStore } from '@/store';
import { selectChordMap, selectSubstitutes } from '@/store/selectors';
import { soundingChordName } from '@/theory/capo';
import { chordLongName } from '@/theory/chordName';
import { Button, cx, Dialog, EmptyState, IconButton, PageHeader, SegmentedControl } from '@/ui';
import { rememberLastPractice } from './lastPractice';
import { NoteAnswer } from '@/features/notes/NoteAnswer';
import styles from './Session.module.css';

const icon = { size: 22, strokeWidth: 1.75 };

export function SessionPage() {
  const [params] = useSearchParams();
  const source = params.get('source') ?? '';
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  // Snapshot once: edits elsewhere don't change a running session.
  const [resolved] = useState(() => resolveSource(source, doc, selectChordMap({ doc, library })));

  if (!resolved || resolved.items.length === 0) {
    return (
      <div style={{ padding: 'var(--sp-6) var(--sp-8)' }}>
        <PageHeader title="Practice" back="/practice" />
        <EmptyState
          message={
            resolved
              ? 'Nothing to practice in this set yet.'
              : 'This practice set no longer exists.'
          }
        />
      </div>
    );
  }
  return <SessionScreen source={source} resolved={resolved} />;
}

function formatTime(ms: number) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function itemName(item: PracticeItem): string {
  return item.kind === 'chord' ? item.chord.title : item.prompt || 'Name this note';
}

function SessionScreen({ source, resolved }: { source: string; resolved: ResolvedSource }) {
  const { items, settings } = resolved;
  const actions = useActions();
  const navigate = useNavigate();
  const [state, dispatch] = useReducer(sessionReducer, null, (): SessionState =>
    createSession(
      items.length,
      resolved.orderMode,
      configFromSettings(settings, resolved.durationBars, settings.countIn),
      settings.bpm,
      randomSeed(),
    ),
  );
  const [soundOn, setSoundOn] = useState(settings.metronomeOn);
  const [hideDiagrams, setHideDiagrams] = useState(settings.hideCurrentDiagram);
  /** Note sessions: listen with the microphone for the asked note (FR-NT-11). */
  const [listen, setListen] = useState(false);
  const [heardOkKey, setHeardOkKey] = useState<string | null>(null);
  /** FR-NT-10: the item showing that was already counted as got/missed. */
  const [checkedKey, setCheckedKey] = useState<string | null>(null);
  const selfCheckRef = useRef<((got: boolean) => void) | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const fullscreen = useFullscreen();
  const [summaryRating, setSummaryRating] = useState<'none' | '1' | '2' | '3'>('none');
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  /** Substitution mode (FR-PS-17): other members of the current chord's groups. */
  const substitutesOf = useMemo(() => {
    if (!settings.substitutionMode) return () => [];
    const map = selectChordMap({ doc, library });
    return (chordId: string) =>
      selectSubstitutes({ doc }, chordId)
        .map((id) => map.get(id))
        .filter((c): c is Chord => !!c);
  }, [settings.substitutionMode, doc, library]);
  const startedAt = useRef<string | null>(null);
  const practicedChords = useRef(new Set<string>());
  const stateRef = useRef(state);
  stateRef.current = state;

  const running = state.status === 'running' || state.status === 'countIn';
  useWakeLock(running);

  // Metronome beats drive the session (auto-advance and the beat indicator).
  useEffect(() => metronome.onBeat((b) => dispatch({ type: 'BEAT', beatInBar: b.beatInBar })), []);
  useEffect(() => () => metronome.stop(), []);

  // FR-PS-14: the metronome asks before each beat whether it is the last one before a change.
  useEffect(() => {
    if (!settings.changeWarning) return;
    metronome.setWarnHook(() => upcomingBeatIsLast(stateRef.current));
    return () => metronome.setWarnHook(null);
  }, [settings.changeWarning]);

  // FR-PS-13: the tempo trainer changes the BPM in the reducer; keep the metronome in step.
  useEffect(() => {
    if (metronome.running) metronome.setBpm(state.bpm);
  }, [state.bpm]);

  // Elapsed time and minute limits.
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(
      () => dispatch({ type: 'TICK_TIME', now: performance.now() }),
      250,
    );
    return () => window.clearInterval(id);
  }, [running]);

  const startMetronome = useCallback(
    (bpm: number) =>
      metronome.start({
        bpm,
        beatsPerBar: state.config.beatsPerBar,
        accent: settings.accentFirstBeat,
        sound: settings.sound,
        volume: settings.volume,
        silent: !soundOn,
      }),
    [state.config.beatsPerBar, settings.accentFirstBeat, settings.sound, settings.volume, soundOn],
  );

  const start = () => {
    if (state.status === 'idle') {
      startedAt.current = nowIso();
      dispatch({ type: 'START', now: performance.now() });
      void startMetronome(state.bpm);
    } else if (state.status === 'paused') {
      dispatch({ type: 'RESUME', now: performance.now() });
      void startMetronome(state.bpm);
    }
  };
  const pause = () => {
    metronome.stop();
    dispatch({ type: 'PAUSE', now: performance.now() });
  };
  const stop = () => {
    metronome.stop();
    dispatch({ type: 'STOP', now: performance.now() });
  };
  const setBpm = (bpm: number) => {
    const clamped = Math.min(240, Math.max(30, Math.round(bpm)));
    dispatch({ type: 'SET_BPM', bpm: clamped });
    metronome.setBpm(clamped);
  };
  const toggleSound = () => {
    setSoundOn((on) => {
      metronome.setSilent(on);
      return !on;
    });
  };
  const reveal = () => {
    if (settings.revealOnTap) dispatch({ type: 'REVEAL' });
  };

  usePauseWhenHidden(() => {
    if (stateRef.current.status === 'running' || stateRef.current.status === 'countIn') pause();
  });

  // End of session: a never-started session just leaves; otherwise the summary (FR-PV-08) is shown
  // and "Done" logs it, keeps the tempo for next time and returns to Practice.
  const finished = state.status === 'finished';
  const showSummary = finished && startedAt.current !== null;
  useEffect(() => {
    if (!finished) return;
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    if (startedAt.current === null) navigate('/practice');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);
  const closeSummary = () => {
    const s = stateRef.current;
    if (startedAt.current) {
      actions.addPracticeLog({
        startedAt: startedAt.current,
        durationSec: Math.round(s.elapsedMs / 1000),
        setId: resolved.logId,
        bpm: s.bpm,
        changes: s.changes,
        ...(summaryRating === 'none' ? {} : { rating: Number(summaryRating) as 1 | 2 | 3 }),
        ...(practicedChords.current.size ? { chordIds: [...practicedChords.current] } : {}),
        title: resolved.title,
      });
      rememberLastPractice(source);
    }
    // With the tempo trainer the start tempo is kept; otherwise a tempo change is remembered.
    if (s.bpm !== settings.bpm && !s.config.tempoTrainer) persistBpm(source, s.bpm);
    navigate('/practice');
  };

  // Keyboard (FR-PV-04) incl. page-turner pedals (PageUp/PageDown).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (shortcutsOpen || stateRef.current.status === 'finished') return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;
      const s = stateRef.current;
      const active = s.status === 'running' || s.status === 'countIn';
      let handled = true;
      switch (e.key) {
        case ' ':
          if (s.status === 'idle' || s.status === 'paused') start();
          else if (s.config.advance === 'manual') dispatch({ type: 'NEXT' });
          else if (active) pause();
          break;
        case 'ArrowRight':
        case 'PageDown':
          dispatch({ type: 'NEXT' });
          break;
        case 'ArrowLeft':
        case 'PageUp':
          dispatch({ type: 'PREV' });
          break;
        case 'ArrowUp':
          setBpm(s.bpm + (e.shiftKey ? 5 : 1));
          break;
        case 'ArrowDown':
          setBpm(s.bpm - (e.shiftKey ? 5 : 1));
          break;
        case 'h':
        case 'H':
          setHideDiagrams((h) => !h);
          break;
        case 'm':
        case 'M':
          toggleSound();
          break;
        case 'r':
        case 'R':
          dispatch({ type: 'REVEAL' });
          break;
        case 'y':
        case 'Y':
        case 'n':
        case 'N':
          if (selfCheckRef.current) selfCheckRef.current(e.key.toLowerCase() === 'y');
          else handled = false;
          break;
        case 'Escape':
          stop();
          break;
        case 'f':
        case 'F':
          fullscreen.toggle();
          break;
        default:
          handled = false;
      }
      if (handled) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const cur = items[currentIndex(state) ?? 0]!;
  // Chords actually shown while practicing (FR-ST-02 stats).
  if (state.status === 'running' && cur.kind === 'chord') practicedChords.current.add(cur.chord.id);
  const nxtIndex = nextIndex(state);
  const nxt = nxtIndex === undefined ? undefined : items[nxtIndex];
  const isNotes = resolved.kind === 'notes';
  const pitch = usePitchListener(listen && isNotes && state.status === 'running');
  /** Identifies one showing of one item, so a correct answer counts once. */
  const itemShowKey = `${state.itemsShown}:${cur.key}:${currentIndex(state)}`;
  const heardMidi = pitch.reading && pitch.stableFrames >= HEARD_FRAMES ? pitch.reading.midi : null;
  const heardCorrect = heardMidi !== null && cur.kind === 'note' && isHeardCorrect(cur, heardMidi);
  useEffect(() => {
    if (!heardCorrect || heardOkKey === itemShowKey) return;
    setHeardOkKey(itemShowKey);
    dispatch({ type: 'REVEAL' });
    // A note recognised by the microphone counts as "got it" (FR-NT-10).
    if (cur.kind === 'note' && checkedKey !== itemShowKey) {
      setCheckedKey(itemShowKey);
      actions.recordNoteCheck(cur.pitchClass, true);
    }
  }, [heardCorrect, heardOkKey, itemShowKey, cur, checkedKey, actions]);
  const listenFeedback =
    isNotes && listen ? (
      <p
        className={cx(styles.heard, heardOkKey === itemShowKey && styles.heardOk)}
        aria-live="polite"
        data-testid="heard"
      >
        {pitch.error
          ? micErrorText(pitch.error)
          : heardOkKey === itemShowKey
            ? 'Correct'
            : heardMidi !== null
              ? `Heard ${formatPitchClass(toPitchClass(heardMidi))}`
              : state.status === 'running'
                ? 'Listening…'
                : 'Listening starts with the session'}
      </p>
    ) : null;
  const autoRevealed =
    isNotes &&
    settings.revealAutomatically &&
    state.config.advance === 'auto' &&
    state.beatsOnItem * 2 >= requiredBeats(state);
  const showCurrent = !hideDiagrams || state.revealed || autoRevealed;
  const answerShown = isNotes && showCurrent && state.status !== 'idle';

  // FR-NT-09: play the note when the answer is shown.
  const soundedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!settings.noteSoundOnReveal || !answerShown || cur.kind !== 'note') return;
    if (soundedKey.current === itemShowKey) return;
    soundedKey.current = itemShowKey;
    void playNote(noteMidi(cur));
  }, [settings.noteSoundOnReveal, answerShown, itemShowKey, cur]);

  // FR-NT-10: "Got it" / "Missed" once the answer is visible.
  const canSelfCheck =
    settings.selfCheck && answerShown && cur.kind === 'note' && checkedKey !== itemShowKey;
  const selfCheck = (got: boolean) => {
    if (!canSelfCheck || cur.kind !== 'note') return;
    setCheckedKey(itemShowKey);
    actions.recordNoteCheck(cur.pitchClass, got);
    if (state.config.advance === 'manual') dispatch({ type: 'NEXT' });
  };
  selfCheckRef.current = canSelfCheck ? selfCheck : null;
  const noteFooter =
    isNotes && (listenFeedback || (settings.selfCheck && answerShown)) ? (
      <>
        {listenFeedback}
        {settings.selfCheck && answerShown ? (
          checkedKey === itemShowKey ? (
            <p className={styles.heard} data-testid="self-check-done">
              Counted
            </p>
          ) : (
            <div className={styles.selfCheck} role="group" aria-label="Did you get it?">
              <Button onClick={() => selfCheck(true)}>Got it (Y)</Button>
              <Button onClick={() => selfCheck(false)}>Missed (N)</Button>
            </div>
          )
        ) : null}
      </>
    ) : null;
  const showNext = settings.showNext && nxt !== undefined && items.length > 1;
  const hideNextDiagram = settings.hideNextDiagram || hideDiagrams || isNotes;
  const nextFirst = showNext && !isNotes;
  /** Before the first chord: never started, or counting in. */
  const starting = state.status === 'idle' || state.status === 'countIn';
  const hideLabel = hideDiagrams
    ? isNotes
      ? 'Show answers'
      : 'Show diagrams'
    : isNotes
      ? 'Hide answers'
      : 'Hide diagrams';
  const len = state.config.sessionLength;
  const progress =
    len.kind === 'minutes'
      ? Math.min(1, state.elapsedMs / (len.value * 60_000))
      : len.kind === 'items'
        ? Math.min(1, state.itemsShown / len.value)
        : null;
  const capo = isNotes ? 0 : settings.capo;
  /** FR-PS-14: the beat that just sounded is the last one before the change. */
  const warnNow = settings.changeWarning && onLastBeat(state);

  // FR-PS-15: strum the chord when it becomes the current one (also the first after the count-in).
  const playedKey = useRef<string | null>(null);
  const isRunning = state.status === 'running';
  useEffect(() => {
    if (!settings.chordSoundOnChange || !isRunning || cur.kind !== 'chord') return;
    if (playedKey.current === itemShowKey) return;
    playedKey.current = itemShowKey;
    void playChord(cur.voicing, cur.chord.tuning, capo);
  }, [settings.chordSoundOnChange, isRunning, itemShowKey, cur, capo]);
  const counter =
    state.config.sessionLength.kind === 'items'
      ? `${state.itemsShown} of ${state.config.sessionLength.value}`
      : `${state.itemsShown}`;

  return (
    <div className={styles.screen}>
      <div className={styles.top}>
        <span className={styles.setTitle}>{resolved.title}</span>
        <BeatIndicator beatsPerBar={state.config.beatsPerBar} current={state.beatInBar} large />
        <span className={styles.bpm}>
          <IconButton
            aria-label="Slower"
            size="sm"
            variant="secondary"
            icon={<span aria-hidden="true">−</span>}
            onClick={() => setBpm(state.bpm - 1)}
          />
          <span className={styles.bpmValue} aria-live="polite" data-testid="bpm">
            {state.bpm} BPM
            {state.config.tempoTrainer ? (
              <span className={styles.bpmTarget}> → {state.config.tempoTrainer.target}</span>
            ) : null}
          </span>
          <IconButton
            aria-label="Faster"
            size="sm"
            variant="secondary"
            icon={<span aria-hidden="true">+</span>}
            onClick={() => setBpm(state.bpm + 1)}
          />
        </span>
        <span className={styles.stat}>
          Time <strong>{formatTime(state.elapsedMs)}</strong>
        </span>
        <span className={styles.stat} data-testid="item-counter">
          {isNotes ? 'Note' : 'Chord'} <strong>{counter}</strong> · Round{' '}
          <strong>{roundNumber(state)}</strong>
        </span>
        {fullscreen.supported ? (
          <IconButton
            aria-label={fullscreen.active ? 'Exit full screen' : 'Full screen'}
            icon={
              fullscreen.active ? (
                <Minimize size={18} strokeWidth={1.75} />
              ) : (
                <Maximize size={18} strokeWidth={1.75} />
              )
            }
            onClick={fullscreen.toggle}
          />
        ) : null}
        <IconButton
          aria-label="Keyboard shortcuts"
          icon={<Keyboard size={18} strokeWidth={1.75} />}
          onClick={() => setShortcutsOpen(true)}
        />
      </div>
      {progress !== null ? (
        <div
          className={styles.progress}
          role="progressbar"
          aria-label="Session progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
        >
          <span style={{ width: `${progress * 100}%` }} />
        </div>
      ) : null}

      {nextFirst && nxt ? (
        // Chord sessions with "show next": the next chord is what the hands prepare for, so it gets
        // the centre; the chord being played sits smaller on the left. Before the first chord is
        // played (not started yet / counting in) nothing is "now": the first chord takes the
        // centre and the count-in runs above it so the hands can get ready.
        <div className={`${styles.stage} ${styles.stageNextFirst}`}>
          {starting ? (
            <div aria-hidden="true" />
          ) : (
            <CurrentItem
              item={cur}
              compact
              substitutes={cur.kind === 'chord' ? substitutesOf(cur.chord.id) : []}
              capo={capo}
              showAnswer={showCurrent}
              canReveal={!showCurrent && settings.revealOnTap}
              onReveal={reveal}
            />
          )}
          <BigChord
            label={starting ? 'First' : 'Next'}
            item={starting ? cur : nxt}
            testId={starting ? 'current-name' : 'next-name'}
            header={
              starting && state.config.countInBeats > 0 ? (
                <CountIn
                  small
                  total={state.config.countInBeats}
                  left={state.status === 'countIn' ? state.countInLeft : null}
                />
              ) : null
            }
            showDiagram={starting ? showCurrent : !hideNextDiagram}
            capo={capo}
            warn={!starting && warnNow}
            substitutes={starting && cur.kind === 'chord' ? substitutesOf(cur.chord.id) : []}
          />
        </div>
      ) : (
        <div className={`${styles.stage} ${showNext ? '' : styles.stageSingle}`}>
          {
            <CurrentItem
              header={
                starting && state.config.countInBeats > 0 ? (
                  <CountIn
                    total={state.config.countInBeats}
                    left={state.status === 'countIn' ? state.countInLeft : null}
                    small={!isNotes}
                  />
                ) : null
              }
              item={cur}
              substitutes={cur.kind === 'chord' ? substitutesOf(cur.chord.id) : []}
              capo={capo}
              showAnswer={showCurrent}
              canReveal={!showCurrent && settings.revealOnTap}
              onReveal={reveal}
              footer={noteFooter}
            />
          }
          {showNext && nxt ? (
            <aside
              className={cx(styles.next, warnNow && styles.warn)}
              aria-label="Next"
              data-warn={warnNow || undefined}
            >
              <span className={styles.paneLabel}>Next</span>
              <span className={styles.nextName} data-testid="next-name">
                {itemName(nxt)}
              </span>
            </aside>
          ) : null}
        </div>
      )}

      {!isNotes && settings.strumPattern ? (
        <StrumRow
          pattern={settings.strumPattern}
          beatsPerBar={state.config.beatsPerBar}
          bar={state.barsStarted - 1}
          beatInBar={state.status === 'running' ? state.beatInBar : -1}
          bpm={state.bpm}
        />
      ) : null}
      <div className={styles.bottom}>
        <Button
          size="lg"
          icon={<ChevronLeft {...icon} />}
          onClick={() => dispatch({ type: 'PREV' })}
          aria-label="Previous"
        >
          <span className={styles.btnLabel}>Previous</span>
        </Button>
        {running ? (
          <Button
            size="lg"
            variant="primary"
            icon={<Pause {...icon} />}
            onClick={pause}
            aria-label="Pause"
          >
            <span className={styles.btnLabel}>Pause</span>
          </Button>
        ) : (
          <Button
            size="lg"
            variant="primary"
            icon={<Play {...icon} />}
            onClick={start}
            aria-label={state.status === 'paused' ? 'Resume' : 'Start'}
          >
            <span className={styles.btnLabel}>
              {state.status === 'paused' ? 'Resume' : 'Start'}
            </span>
          </Button>
        )}
        <Button
          size="lg"
          icon={<ChevronRight {...icon} />}
          onClick={() => dispatch({ type: 'NEXT' })}
          aria-label="Next"
        >
          <span className={styles.btnLabel}>Next</span>
        </Button>
        <Button size="lg" icon={<Square {...icon} />} onClick={stop} aria-label="Stop">
          <span className={styles.btnLabel}>Stop</span>
        </Button>
        <Button
          size="lg"
          variant="ghost"
          icon={hideDiagrams ? <Eye {...icon} /> : <EyeOff {...icon} />}
          onClick={() => setHideDiagrams((h) => !h)}
          aria-label={hideLabel}
        >
          <span className={styles.btnLabel}>{hideLabel}</span>
        </Button>
        {isNotes && isMicrophoneSupported() ? (
          <Button
            size="lg"
            variant="ghost"
            icon={listen ? <Mic {...icon} /> : <MicOff {...icon} />}
            onClick={() => setListen((l) => !l)}
            aria-pressed={listen}
            aria-label="Listen"
          >
            <span className={styles.btnLabel}>Listen</span>
          </Button>
        ) : null}
        <Button
          size="lg"
          variant="ghost"
          icon={soundOn ? <Volume2 {...icon} /> : <VolumeX {...icon} />}
          onClick={toggleSound}
          aria-pressed={soundOn}
          aria-label="Metronome"
        >
          <span className={styles.btnLabel}>Metronome</span>
        </Button>
      </div>

      <Dialog
        open={showSummary}
        onClose={closeSummary}
        title="Session finished"
        footer={
          <Button variant="primary" onClick={closeSummary}>
            Done
          </Button>
        }
      >
        <dl className={styles.summary}>
          <dt>Duration</dt>
          <dd>{formatTime(state.elapsedMs)}</dd>
          <dt>{isNotes ? 'Notes' : 'Chord changes'}</dt>
          <dd>{isNotes ? state.itemsShown : state.changes}</dd>
          <dt>Tempo</dt>
          <dd>{state.bpm} BPM</dd>
        </dl>
        <SegmentedControl
          label="How did it go? (optional)"
          value={summaryRating}
          onChange={setSummaryRating}
          options={[
            { value: 'none', label: 'Skip' },
            { value: '1', label: 'Hard' },
            { value: '2', label: 'OK' },
            { value: '3', label: 'Good' },
          ]}
        />
      </Dialog>

      <Dialog
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        title="Keyboard shortcuts"
      >
        <dl className={styles.shortcuts}>
          <dt>
            <kbd>Space</kbd>
          </dt>
          <dd>Start / pause (manual mode: next)</dd>
          <dt>
            <kbd>←</kbd> <kbd>→</kbd>
          </dt>
          <dd>Previous / next (also Page Up / Page Down)</dd>
          <dt>
            <kbd>↑</kbd> <kbd>↓</kbd>
          </dt>
          <dd>Tempo ±1 (with Shift ±5)</dd>
          <dt>
            <kbd>H</kbd>
          </dt>
          <dd>Hide or show diagrams</dd>
          <dt>
            <kbd>M</kbd>
          </dt>
          <dd>Metronome sound on or off</dd>
          <dt>
            <kbd>R</kbd>
          </dt>
          <dd>Reveal the current diagram or answer</dd>
          {isNotes && settings.selfCheck ? (
            <>
              <dt>
                <kbd>Y</kbd> <kbd>N</kbd>
              </dt>
              <dd>Got it / missed (after the answer is shown)</dd>
            </>
          ) : null}
          <dt>
            <kbd>Esc</kbd>
          </dt>
          <dd>Stop</dd>
          <dt>
            <kbd>F</kbd>
          </dt>
          <dd>Full screen on or off</dd>
        </dl>
      </Dialog>
    </div>
  );
}

/**
 * Count-in bar (FR-PS-09): "1 2 3 4" with the current beat emphasised. `left` is null before the
 * session starts (all numbers dimmed, so the layout does not jump when counting begins).
 */
function CountIn({
  total,
  left,
  small = false,
}: {
  total: number;
  left: number | null;
  small?: boolean;
}) {
  const beat = left === null ? 0 : total - left;
  return (
    <div className={styles.countInWrap} data-testid="count-in">
      <span className={styles.paneLabel}>Count-in</span>
      <span className="visually-hidden" aria-live="assertive">
        {beat > 0 ? beat : ''}
      </span>
      <span className={cx(styles.countIn, small && styles.countInSmall)} aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={i + 1 === beat ? styles.countNow : styles.countOther}>
            {i + 1}
          </span>
        ))}
      </span>
    </div>
  );
}

/** Substitution mode (FR-PS-17): "Or: Cmaj7 · Cadd9", with small diagrams when there is room. */
function Substitutes({ chords, withDiagrams }: { chords: Chord[]; withDiagrams: boolean }) {
  if (!chords.length) return null;
  return (
    <div className={styles.substitutes} data-testid="substitutes">
      <span>Or: {chords.map((c) => c.title).join(' · ')}</span>
      {withDiagrams ? (
        <span className={styles.substituteDiagrams}>
          {chords.map((c) => (
            <ChordDiagram
              key={c.id}
              decorative
              voicing={defaultVoicing(c)}
              root={c.root}
              tuning={c.tuning}
              title={c.title}
              size="sm"
            />
          ))}
        </span>
      ) : null}
    </div>
  );
}

/** The large centre chord (the next one, or the first one before the session starts). */
function BigChord({
  label,
  item,
  testId,
  header,
  showDiagram,
  capo,
  substitutes = [],
  warn = false,
}: {
  /** Last beat before the change: the next chord is marked (FR-PS-14). */
  warn?: boolean;
  label: string;
  item: PracticeItem;
  testId: string;
  header?: ReactNode;
  showDiagram: boolean;
  capo: number;
  substitutes?: Chord[];
}) {
  return (
    <section
      className={cx(styles.nextBig, warn && styles.warn)}
      aria-label={label}
      data-warn={warn || undefined}
    >
      {header}
      <span className={styles.paneLabel}>{label}</span>
      <span className={styles.name} data-testid={testId}>
        {itemName(item)}
      </span>
      {capo > 0 && item.kind === 'chord' ? <CapoLine chord={item.chord} capo={capo} /> : null}
      {showDiagram && item.kind === 'chord' ? (
        <ChordDiagram
          className={styles.bigDiagram}
          voicing={item.voicing}
          root={item.chord.root}
          tuning={item.chord.tuning}
          label={chordLongName(item.chord.root, item.chord.type)}
          size="xl"
          fluid
          playable
          capo={capo}
        />
      ) : null}
      <Substitutes chords={substitutes} withDiagrams={showDiagram} />
    </section>
  );
}

/** "Capo 2 · sounds A" (FR-PS-16). */
function CapoLine({ chord, capo }: { chord: Chord; capo: number }) {
  return (
    <span className={styles.capo} data-testid="capo">
      Capo {capo} · sounds {soundingChordName(chord.root, chord.type, capo)}
    </span>
  );
}

function CurrentItem({
  header,
  footer,
  item,
  capo = 0,
  substitutes = [],
  compact = false,
  showAnswer,
  canReveal,
  onReveal,
}: {
  /** Shown above the item, e.g. the count-in. */
  header?: ReactNode;
  /** Shown below the item, e.g. microphone feedback. */
  footer?: ReactNode;
  item: PracticeItem;
  capo?: number;
  /** Allowed alternatives from the chord's groups (substitution mode). */
  substitutes?: Chord[];
  /** Smaller rendering next to a large "next" chord. */
  compact?: boolean;
  showAnswer: boolean;
  canReveal: boolean;
  onReveal: () => void;
}) {
  const content =
    item.kind === 'chord' ? (
      <>
        {compact ? <span className={styles.paneLabel}>Now</span> : null}
        <span className={compact ? styles.nowName : styles.name} data-testid="current-name">
          {item.chord.title}
        </span>
        {capo > 0 ? <CapoLine chord={item.chord} capo={capo} /> : null}
        {showAnswer ? (
          <ChordDiagram
            className={compact ? styles.nowDiagram : styles.bigDiagram}
            voicing={item.voicing}
            root={item.chord.root}
            tuning={item.chord.tuning}
            label={chordLongName(item.chord.root, item.chord.type)}
            size="xl"
            fluid
            playable
            capo={capo}
          />
        ) : canReveal ? (
          <Button variant="ghost" onClick={onReveal}>
            Show diagram (R)
          </Button>
        ) : null}
        <Substitutes chords={substitutes} withDiagrams={showAnswer && !compact} />
      </>
    ) : (
      <>
        <span className={styles.name} data-testid="current-name">
          {item.prompt || 'Name this note'}
        </span>
        <NoteAnswer item={item} showAnswer={showAnswer} />
        {!showAnswer && canReveal ? (
          <Button variant="ghost" onClick={onReveal}>
            Show answer (R)
          </Button>
        ) : null}
      </>
    );
  // Tapping anywhere on the stage reveals (hands are busy); the button is the accessible way.
  return (
    <div
      className={`${styles.current} ${compact ? styles.now : ''} ${canReveal ? styles.tappable : ''}`}
      onClick={(e) => {
        if (canReveal && !(e.target as HTMLElement).closest('button')) onReveal();
      }}
    >
      {header}
      {content}
      {footer}
    </div>
  );
}

/**
 * FR-STR-01: the strumming pattern under the chords. The metronome gives quarter beats; the "&"
 * is lit half a beat later.
 */
function StrumRow({
  pattern,
  beatsPerBar,
  bar,
  beatInBar,
  bpm,
}: {
  pattern: string;
  beatsPerBar: number;
  bar: number;
  beatInBar: number;
  bpm: number;
}) {
  const strokes = useMemo(() => parsePattern(pattern), [pattern]);
  const [half, setHalf] = useState<{ beat: string; on: boolean }>({ beat: '', on: false });
  const beatKey = `${bar}:${beatInBar}`;
  useEffect(() => {
    if (beatInBar < 0) return;
    const id = window.setTimeout(() => setHalf({ beat: beatKey, on: true }), 30_000 / bpm);
    return () => window.clearTimeout(id);
  }, [beatKey, beatInBar, bpm]);
  const active = currentSlot(
    strokes.length,
    beatsPerBar,
    bar,
    beatInBar,
    half.beat === beatKey && half.on,
  );
  const counts = slotCounts(beatsPerBar);
  return (
    <div
      className={styles.strum}
      role="img"
      aria-label={`Strumming pattern: ${strokes
        .map((s) => (s === 'D' ? 'down' : s === 'U' ? 'up' : 'pause'))
        .join(', ')}`}
      data-testid="strum"
    >
      {strokes.map((s, i) => (
        <span
          key={i}
          className={cx(styles.strumSlot, i === active && styles.strumNow)}
          data-active={i === active || undefined}
        >
          <span className={styles.strumStroke}>{s === 'D' ? '↓' : s === 'U' ? '↑' : '·'}</span>
          <span className={styles.strumCount}>{counts[i % counts.length]}</span>
        </span>
      ))}
    </div>
  );
}

/** The pitch to play for a note item: the asked position, else the lowest answer position. */
function noteMidi(item: Extract<PracticeItem, { kind: 'note' }>): number {
  const p =
    item.position ??
    [...item.answerPositions].sort(
      (a, b) => midiAt(a.string, a.fret) - midiAt(b.string, b.fret),
    )[0];
  return p ? midiAt(p.string, p.fret) : 48 + item.pitchClass;
}

/** Keeps a tempo change from the session for the next time this source is practiced. */
function persistBpm(source: string, bpm: number) {
  const { doc, actions } = useStore.getState();
  const patch = (s: PracticeSettings) => ({ ...s, bpm });
  if (source === 'all-chords' || source === 'weak-chords')
    actions.updateSettings({ allChordsPractice: { ...doc.settings.allChordsPractice, bpm } });
  else if (source === 'all-notes')
    actions.updateSettings({ allNotesPractice: { ...doc.settings.allNotesPractice, bpm } });
  else if (source.startsWith('set:')) {
    const set = doc.practiceSets.find((s) => s.id === source.slice(4));
    if (set) actions.updateSet(set.id, { settings: patch(set.settings) });
  }
}

/** Fullscreen API state (FR-PV-06). */
function useFullscreen() {
  const [active, setActive] = useState(() => !!document.fullscreenElement);
  useEffect(() => {
    const onChange = () => setActive(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }, []);
  return { active, toggle, supported: !!document.fullscreenEnabled };
}
