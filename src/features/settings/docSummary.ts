import type { AppDocument } from '@/model/types';

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export function describe(doc: AppDocument): string {
  return `The file contains ${plural(doc.myChords.length, 'chord')} in My Chords, ${plural(
    doc.practiceSets.length,
    'practice set',
  )} and ${plural(doc.songs.length, 'song')}.`;
}
