import type { NotePracticeItem } from '@/practice/items';
import { stringNumber } from '@/theory/tuning';

/** Placeholder answer view until the Fretboard component exists (Phase 15). */
export function NoteAnswer({ item, showAnswer }: { item: NotePracticeItem; showAnswer: boolean }) {
  if (!showAnswer) return null;
  return (
    <p>
      {item.answerText}:{' '}
      {item.answerPositions
        .map((p) => `string ${stringNumber(p.string)} fret ${p.fret}`)
        .join(', ')}
    </p>
  );
}
