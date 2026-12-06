import type { LearningStatus } from '@/model/types';

export const STATUSES: readonly LearningStatus[] = ['learning', 'comfortable', 'mastered'];

export const STATUS_LABEL: Record<LearningStatus, string> = {
  learning: 'Learning',
  comfortable: 'Comfortable',
  mastered: 'Mastered',
};

/** Toggles one status in a filter list, keeping the canonical order. */
export function toggleStatus(
  filter: readonly LearningStatus[],
  s: LearningStatus,
): LearningStatus[] {
  const next = filter.includes(s) ? filter.filter((x) => x !== s) : [...filter, s];
  return STATUSES.filter((x) => next.includes(x));
}

/** Empty filter = everything passes. */
export function passesStatusFilter(
  filter: readonly LearningStatus[],
  status: LearningStatus | undefined,
): boolean {
  return filter.length === 0 || (status !== undefined && filter.includes(status));
}
