import type { SuggestedGroup } from '@/data/library';
import type { ChordGroup } from '@/model/types';

export interface GroupSuggestion extends SuggestedGroup {
  /** Members that are in My Chords, in suggestion order. */
  mineIds: string[];
}

/**
 * Built-in substitution groups worth offering (FR-LIB-06, D5): at least two members are in
 * My Chords, and no existing group already has the same name or contains all those members.
 */
export function groupSuggestions(
  suggested: readonly SuggestedGroup[],
  myChordIds: ReadonlySet<string>,
  groups: readonly ChordGroup[],
): GroupSuggestion[] {
  const names = new Set(groups.map((g) => g.name.trim().toLowerCase()));
  return suggested
    .map((s) => ({ ...s, mineIds: s.chordIds.filter((id) => myChordIds.has(id)) }))
    .filter(
      (s) =>
        s.mineIds.length >= 2 &&
        !names.has(s.name.toLowerCase()) &&
        !groups.some((g) => s.mineIds.every((id) => g.chordIds.includes(id))),
    );
}
