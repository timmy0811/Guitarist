import type { NotePracticeItem } from '@/practice/items';
import { stringNumber } from '@/theory/tuning';
import { Fretboard } from './Fretboard';
import styles from './Notes.module.css';

/** Session view for a note item: the fretboard with the answer (hidden until revealed). */
export function NoteAnswer({ item, showAnswer }: { item: NotePracticeItem; showAnswer: boolean }) {
  const isName = item.type === 'namePosition';
  const answerLabel = item.answerPositions
    .map((p) => `string ${stringNumber(p.string)} fret ${p.fret}`)
    .join(', ');
  return (
    <div className={styles.answer}>
      {isName && showAnswer ? <p className={styles.answerText}>{item.answerText}</p> : null}
      <Fretboard
        label={
          showAnswer
            ? `Answer: ${item.answerText} – ${answerLabel}`
            : isName && item.position
              ? `Which note is string ${stringNumber(item.position.string)}, fret ${item.position.fret}?`
              : 'Fretboard, answer hidden'
        }
        prompt={isName && item.position ? [item.position] : []}
        highlight={showAnswer && !isName ? item.answerPositions : []}
        showNoteNames={showAnswer}
      />
    </div>
  );
}
