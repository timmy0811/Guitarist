import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { NotePosition, StringIndex } from '@/model/types';
import { pitchClassAt, positionKey } from '@/theory/fretboard';
import { formatPitchClass } from '@/theory/notes';
import { stringNumber } from '@/theory/tuning';
import { useStore } from '@/store';
import { cx } from '@/ui';
import styles from './Fretboard.module.css';
import { fretboardGeometry } from './fretboardLayout';

export interface FretboardProps {
  marked?: NotePosition[];
  /** Accent dots (answers). */
  highlight?: NotePosition[];
  /** Accent rings (the position asked about). */
  prompt?: NotePosition[];
  /** Note names on marked/highlighted dots; in edit mode also faint on empty positions. */
  showNoteNames?: boolean;
  /** Makes every position a toggle button (edit mode). */
  onPositionClick?: (p: NotePosition) => void;
  minFret?: number;
  maxFret?: number;
  mirror?: boolean;
  orientation?: 'horizontal' | 'vertical';
  label: string;
  className?: string;
}

const DOT_R = 10;

function posLabel(p: NotePosition) {
  return `String ${stringNumber(p.string)}, fret ${p.fret}, ${formatPitchClass(pitchClassAt(p.string, p.fret))}`;
}

export function Fretboard(props: FretboardProps) {
  const leftHanded = useStore((s) => s.doc.settings.leftHanded);
  const {
    marked = [],
    highlight = [],
    prompt = [],
    showNoteNames = false,
    onPositionClick,
    minFret = 0,
    maxFret = 15,
    mirror = leftHanded,
    orientation = 'horizontal',
  } = props;
  const g = useMemo(
    () => fretboardGeometry({ minFret, maxFret, mirror, orientation }),
    [minFret, maxFret, mirror, orientation],
  );
  const markedSet = useMemo(() => new Set(marked.map(positionKey)), [marked]);
  const highlightSet = useMemo(() => new Set(highlight.map(positionKey)), [highlight]);
  const editable = !!onPositionClick;
  const [focusKey, setFocusKey] = useState(() => positionKey({ string: 5, fret: minFret }));
  const refs = useRef(new Map<string, SVGGElement | null>());

  const move = (p: NotePosition, dString: number, dFret: number) => {
    const string = Math.min(5, Math.max(0, p.string + dString)) as StringIndex;
    const fret = Math.min(maxFret, Math.max(minFret, p.fret + dFret));
    const key = positionKey({ string, fret });
    setFocusKey(key);
    refs.current.get(key)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent, p: NotePosition) => {
    const fretDir = mirror && orientation === 'horizontal' ? -1 : 1;
    const horizontal = orientation === 'horizontal';
    const keys: Record<string, [number, number]> = horizontal
      ? { ArrowRight: [0, fretDir], ArrowLeft: [0, -fretDir], ArrowUp: [1, 0], ArrowDown: [-1, 0] }
      : {
          ArrowDown: [0, 1],
          ArrowUp: [0, -1],
          ArrowRight: [mirror ? -1 : 1, 0],
          ArrowLeft: [mirror ? 1 : -1, 0],
        };
    const d = keys[e.key];
    if (d) {
      e.preventDefault();
      move(p, d[0], d[1]);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onPositionClick?.(p);
    }
  };

  const hitW = orientation === 'horizontal' ? 40 : 22;
  const hitH = orientation === 'horizontal' ? 22 : 40;

  return (
    <div className={cx(styles.wrap, props.className)}>
      <svg
        className={cx(styles.svg, orientation === 'vertical' && styles.vertical)}
        viewBox={`0 0 ${g.width} ${g.height}`}
        role={editable ? 'group' : 'img'}
        aria-label={props.label}
      >
        {g.inlays.map((i, k) => (
          <circle key={k} className={styles.inlay} cx={i.cx} cy={i.cy} r={5} />
        ))}
        {g.frets.map((f) => (
          <line
            key={f.fret}
            className={f.nut ? styles.nut : styles.fret}
            x1={f.x1}
            y1={f.y1}
            x2={f.x2}
            y2={f.y2}
          />
        ))}
        {g.strings.map((s) => (
          <line key={s.string} className={styles.string} x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} />
        ))}
        {g.fretLabels.map((l) => (
          <text key={l.fret} className={styles.fretLabel} x={l.x} y={l.y}>
            {l.fret}
          </text>
        ))}
        {g.positions.map((p) => {
          const key = positionKey(p);
          const [px, py] = g.point(p);
          const isMarked = markedSet.has(key);
          const isHighlight = highlightSet.has(key);
          const name = formatPitchClass(pitchClassAt(p.string, p.fret));
          const dot = isHighlight ? (
            <circle className={styles.highlight} cx={px} cy={py} r={DOT_R} />
          ) : isMarked ? (
            <circle className={styles.marked} cx={px} cy={py} r={DOT_R} />
          ) : null;
          const text =
            showNoteNames && (isHighlight || isMarked || editable) ? (
              <text
                className={cx(
                  styles.label,
                  isHighlight
                    ? styles.labelOnAccent
                    : isMarked
                      ? styles.labelOnDot
                      : styles.labelFaint,
                )}
                x={px}
                y={py}
              >
                {name}
              </text>
            ) : null;
          if (!editable) {
            return dot || text ? (
              <g key={key}>
                {dot}
                {text}
              </g>
            ) : null;
          }
          return (
            <g
              key={key}
              ref={(el) => {
                refs.current.set(key, el);
              }}
              className={styles.position}
              role="button"
              tabIndex={focusKey === key ? 0 : -1}
              aria-pressed={isMarked}
              aria-label={posLabel(p)}
              data-testid={`pos-${p.string}-${p.fret}`}
              onClick={() => {
                setFocusKey(key);
                onPositionClick(p);
              }}
              onKeyDown={(e) => onKeyDown(e, p)}
            >
              <rect
                className={styles.hit}
                x={px - hitW / 2}
                y={py - hitH / 2}
                width={hitW}
                height={hitH}
                rx={4}
              />
              <circle className={styles.focusRing} cx={px} cy={py} r={DOT_R + 3} />
              {dot}
              {text}
            </g>
          );
        })}
        {prompt.map((p) => {
          const [px, py] = g.point(p);
          return (
            <circle
              key={`prompt-${positionKey(p)}`}
              className={styles.prompt}
              cx={px}
              cy={py}
              r={DOT_R + 2}
            />
          );
        })}
      </svg>
    </div>
  );
}
