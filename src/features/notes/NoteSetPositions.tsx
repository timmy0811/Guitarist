import type { NotePracticeSet } from '@/model/types';
import { EmptyState } from '@/ui';

/** Placeholder until the fretboard picker exists (Phase 15). */
export function NoteSetPositions({ set }: { set: NotePracticeSet }) {
  return set.items.length === 0 ? (
    <EmptyState message="No positions yet." />
  ) : (
    <p>{set.items.length} positions</p>
  );
}
