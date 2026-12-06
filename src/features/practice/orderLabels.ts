import type { NotePracticeType, OrderMode } from '@/model/types';

export const ORDER_LABEL: Record<OrderMode, string> = {
  inOrder: 'In order',
  random: 'Random',
  shuffle: 'Shuffle',
};

export const ORDER_OPTIONS = [
  { value: 'inOrder', label: 'In order' },
  { value: 'random', label: 'Random' },
  { value: 'shuffle', label: 'Shuffle' },
] as const;

export const NOTE_TYPE_OPTIONS: Array<{ value: NotePracticeType; label: string }> = [
  { value: 'findNote', label: 'Find the note' },
  { value: 'noteOnString', label: 'Note on string' },
  { value: 'namePosition', label: 'Name the position' },
];

export const NOTE_TYPE_LABEL: Record<NotePracticeType, string> = {
  findNote: 'Find the note',
  noteOnString: 'Note on string',
  namePosition: 'Name the position',
};

export function sessionUrl(source: string): string {
  return `/practice/session?source=${encodeURIComponent(source)}`;
}
