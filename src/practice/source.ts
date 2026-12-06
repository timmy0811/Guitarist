import type { AppDocument, Chord, OrderMode, PracticeSettings } from '@/model/types';
import {
  itemsFromChordSet,
  itemsFromKnownNotes,
  itemsFromMyChords,
  itemsFromNoteSet,
  type PracticeItem,
} from './items';

export interface ResolvedSource {
  /** 'all-chords', 'all-notes' or the set id (used in the practice log). */
  logId: string;
  title: string;
  kind: 'chords' | 'notes';
  items: PracticeItem[];
  settings: PracticeSettings;
  orderMode: OrderMode;
  durationBars: Array<number | undefined>;
}

/** Resolves `?source=` (all-chords | all-notes | set:<id>) to practice items and settings. */
export function resolveSource(
  source: string,
  doc: AppDocument,
  chordMap: Map<string, Chord>,
): ResolvedSource | null {
  if (source === 'all-chords') {
    const { statusFilter, ...settings } = doc.settings.allChordsPractice;
    return {
      logId: 'all-chords',
      title: 'All chords random',
      kind: 'chords',
      items: itemsFromMyChords(doc, chordMap, statusFilter),
      settings,
      orderMode: 'random',
      durationBars: [],
    };
  }
  if (source === 'all-notes') {
    const { noteType, ...settings } = doc.settings.allNotesPractice;
    return {
      logId: 'all-notes',
      title: 'All notes random',
      kind: 'notes',
      items: itemsFromKnownNotes(doc, noteType),
      settings,
      orderMode: 'random',
      durationBars: [],
    };
  }
  if (source.startsWith('set:')) {
    const set = doc.practiceSets.find((s) => s.id === source.slice(4));
    if (!set) return null;
    if (set.kind === 'chords') {
      const items = itemsFromChordSet(set, chordMap, doc);
      return {
        logId: set.id,
        title: set.title,
        kind: 'chords',
        items,
        settings: set.settings,
        orderMode: set.orderMode,
        durationBars: items.map((i) => i.durationBars),
      };
    }
    return {
      logId: set.id,
      title: set.title,
      kind: 'notes',
      items: itemsFromNoteSet(set, doc),
      settings: set.settings,
      orderMode: set.orderMode,
      durationBars: [],
    };
  }
  return null;
}
