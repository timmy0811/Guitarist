import { memo, useMemo } from 'react';
import type { NotePosition, PitchClass, StringIndex, Voicing } from '@/model/types';
import { playChord } from '@/audio/guitarSynth';
import { STANDARD_TUNING } from '@/theory/tuning';
import { rootStringIndices, stringNoteNames, voicingToText } from '@/theory/voicing';
import { useStore } from '@/store';
import { cx } from '@/ui';
import styles from './ChordDiagram.module.css';
import { diagramLayout, fretsNeeded, type Shape } from './diagramLayout';

export type DiagramSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

/** Width in CSS px of a vertical 5-fret diagram per size. */
const SIZE_PX: Record<DiagramSize, number> = { xs: 44, sm: 80, md: 112, lg: 180, xl: 300 };

export interface ChordDiagramProps {
  voicing: Voicing;
  /** Drawn above the diagram. */
  title?: string;
  /** Accessible name prefix, e.g. "C major". Defaults to the title. */
  label?: string;
  size?: DiagramSize | number;
  frets?: number;
  showFingers?: boolean;
  mirror?: boolean;
  orientation?: 'vertical' | 'horizontal';
  onFretClick?: (string: StringIndex, fret: number) => void;
  onStringHeaderClick?: (string: StringIndex) => void;
  highlight?: NotePosition[];
  stringLabels?: Array<string | null>;
  rootStrings?: StringIndex[];
  /** Keyboard cursor (editor, FR-ED-16). */
  cursor?: { string: StringIndex; fret: number };
  className?: string;
  /** Fill the container width instead of a fixed size. */
  fluid?: boolean;
  /** Hide from assistive tech (inside a link/button that already names the chord and fingering). */
  decorative?: boolean;
}

export interface ChordDiagramSettingsProps {
  /** Chord root; with the "highlight root" setting, root-note dots are drawn as squares. */
  root?: PitchClass;
  /** Open-string MIDI notes; defaults to standard tuning. */
  tuning?: readonly number[];
  /** Per-usage override of the "note names under strings" setting. */
  noteNames?: boolean;
  /** Clicking plays the chord when the "play chords" setting is on (FR-DIA-08). */
  playable?: boolean;
  /** Capo used when playing (diagram stays a shape). */
  capo?: number;
}

function renderShape(s: Shape, i: number, props: ChordDiagramProps) {
  switch (s.type) {
    case 'line':
      return <line key={i} className={styles[s.role]} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} />;
    case 'dot':
      return (
        <g key={i}>
          {s.root ? (
            <rect
              className={styles.rootDot}
              x={s.cx - s.r}
              y={s.cy - s.r}
              width={s.r * 2}
              height={s.r * 2}
              rx={1}
            />
          ) : (
            <circle className={styles.dot} cx={s.cx} cy={s.cy} r={s.r} />
          )}
          {s.root && s.label === null ? null : s.label ? (
            <text className={styles.finger} x={s.cx} y={s.cy + 0.2}>
              {s.label}
            </text>
          ) : null}
        </g>
      );
    case 'barre':
      return (
        <g key={i}>
          <rect
            className={styles.barre}
            x={s.x}
            y={s.y}
            width={s.width}
            height={s.height}
            rx={s.rx}
          />
          {s.label ? (
            <text className={styles.finger} x={s.labelX} y={s.labelY + 0.2}>
              {s.label}
            </text>
          ) : null}
        </g>
      );
    case 'marker':
      if (s.kind === 'open' && s.root)
        return (
          <rect
            key={i}
            className={cx(styles.open, styles.openRoot)}
            x={s.cx - s.size}
            y={s.cy - s.size}
            width={s.size * 2}
            height={s.size * 2}
          />
        );
      if (s.kind === 'open')
        return (
          <circle
            key={i}
            className={cx(styles.open, s.root && styles.openRoot)}
            cx={s.cx}
            cy={s.cy}
            r={s.size}
          />
        );
      return (
        <path
          key={i}
          className={styles.muted}
          d={`M${s.cx - s.size} ${s.cy - s.size}L${s.cx + s.size} ${s.cy + s.size}M${s.cx + s.size} ${s.cy - s.size}L${s.cx - s.size} ${s.cy + s.size}`}
        />
      );
    case 'text':
      return (
        <text key={i} className={styles[s.role]} x={s.x} y={s.y} textAnchor={s.anchor}>
          {s.text}
        </text>
      );
    case 'ring':
      return <circle key={i} className={styles.ring} cx={s.cx} cy={s.cy} r={s.r} />;
    case 'cursor':
      return (
        <rect
          key={i}
          className={styles.cursor}
          x={s.x}
          y={s.y}
          width={s.width}
          height={s.height}
          rx={1.5}
        />
      );
    case 'hit':
      return (
        <rect
          key={i}
          className={styles.hit}
          x={s.x}
          y={s.y}
          width={s.width}
          height={s.height}
          data-string={s.string}
          data-fret={s.kind === 'fret' ? s.fret : undefined}
          data-testid={s.kind === 'fret' ? `fret-${s.string}-${s.fret}` : `header-${s.string}`}
          onClick={() =>
            s.kind === 'fret'
              ? props.onFretClick?.(s.string, s.fret)
              : props.onStringHeaderClick?.(s.string)
          }
        />
      );
  }
}

/** Pure SVG chord diagram. Settings-dependent defaults come from the store (see ChordDiagram). */
export const ChordDiagramView = memo(function ChordDiagramView(props: ChordDiagramProps) {
  const {
    voicing,
    title,
    label,
    size = 'md',
    frets = 5,
    showFingers = true,
    mirror = false,
    orientation = 'vertical',
  } = props;
  const interactive = !!(props.onFretClick || props.onStringHeaderClick);
  const fingers = showFingers && size !== 'xs';
  const layout = useMemo(
    () =>
      diagramLayout(voicing, {
        frets,
        showFingers: fingers,
        mirror,
        orientation,
        title,
        interactive,
        highlight: props.highlight,
        stringLabels: props.stringLabels,
        rootStrings: props.rootStrings,
        cursor: props.cursor,
      }),
    [
      voicing,
      frets,
      fingers,
      mirror,
      orientation,
      title,
      interactive,
      props.highlight,
      props.stringLabels,
      props.rootStrings,
      props.cursor,
    ],
  );
  const basePx = typeof size === 'number' ? size : SIZE_PX[size];
  // Scale so that the string spacing matches the vertical reference width.
  const scale = basePx / 67;
  const ariaName = `${label ?? title ?? 'Chord'}: ${voicingToText(voicing)}`;
  return (
    <svg
      className={cx(styles.svg, props.className)}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      width={props.fluid ? '100%' : layout.width * scale}
      height={props.fluid ? undefined : layout.height * scale}
      role={props.decorative ? undefined : 'img'}
      aria-label={props.decorative ? undefined : ariaName}
      aria-hidden={props.decorative ? true : undefined}
    >
      {layout.shapes.map((s, i) => renderShape(s, i, props))}
    </svg>
  );
});

/** Sizes large enough for readable note names under the strings. */
const NOTE_NAME_SIZES: ReadonlySet<DiagramSize> = new Set(['md', 'lg', 'xl']);

/**
 * Chord diagram with defaults from the user's settings (finger numbers, handedness, orientation,
 * note names, root highlight). Explicit props win over settings.
 */
export function ChordDiagram({
  root,
  tuning = STANDARD_TUNING,
  noteNames,
  playable,
  capo = 0,
  ...props
}: ChordDiagramProps & ChordDiagramSettingsProps) {
  const settings = useStore((s) => s.doc.settings);
  const size = props.size ?? 'md';
  const namesWanted =
    noteNames ??
    (settings.showNoteNames &&
      (typeof size === 'number' ? size >= 100 : NOTE_NAME_SIZES.has(size)));
  const stringLabels = useMemo(
    () => (namesWanted ? stringNoteNames(props.voicing, tuning) : undefined),
    [namesWanted, props.voicing, tuning],
  );
  const rootStrings = useMemo(
    () =>
      settings.highlightRoot && root !== undefined
        ? rootStringIndices(props.voicing, tuning, root)
        : undefined,
    [settings.highlightRoot, root, props.voicing, tuning],
  );
  // FR-ED-09: the setting is a minimum; a chord that spans more frets still shows all its notes.
  const frets = props.frets ?? Math.max(settings.visibleFrets, fretsNeeded(props.voicing));
  const view = (
    <ChordDiagramView
      frets={frets}
      showFingers={settings.showFingerNumbers}
      mirror={settings.leftHanded}
      orientation={settings.diagramOrientation}
      stringLabels={stringLabels}
      rootStrings={rootStrings}
      {...props}
    />
  );
  if (!playable || !settings.chordSound) return view;
  return (
    <button
      type="button"
      className={cx(styles.playButton, props.fluid && styles.playFluid)}
      title="Play"
      onClick={(e) => {
        e.stopPropagation();
        void playChord(props.voicing, tuning, capo);
      }}
    >
      <span className="visually-hidden">Play </span>
      {view}
    </button>
  );
}
