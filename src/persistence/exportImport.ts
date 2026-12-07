import { DocumentError, migrate } from '@/model/migrations';
import type { AppDocument, MyChordEntry, NotePosition } from '@/model/types';
import { positionKey } from '@/theory/fretboard';
import { serializeDocument } from './dataFile';
import { DEVICE_KEYS, setDeviceValue } from './idb';

export function backupFileName(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `guitarist-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}

/** Downloads the document as a JSON backup and remembers the date on this device. */
export async function exportDocument(doc: AppDocument): Promise<void> {
  const blob = new Blob([serializeDocument(doc)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = backupFileName();
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  await setDeviceValue(DEVICE_KEYS.lastExport, new Date().toISOString()).catch(() => undefined);
}

/** Parses and validates an imported file (JSON → migrate). Throws DocumentError with a readable message. */
export function parseImport(text: string): AppDocument {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new DocumentError("This file isn't valid JSON.");
  }
  return migrate(raw);
}

function stamp(x: {
  updatedAt?: string;
  createdAt?: string;
  startedAt?: string;
  date?: string;
}): string {
  return x.updatedAt ?? x.createdAt ?? x.startedAt ?? x.date ?? '';
}

/** Merge by id; on collision keep the entry with the newer updatedAt/createdAt (local wins ties). */
export function mergeById<T extends { id: string }>(
  local: T[],
  incoming: T[],
  ts: (x: T) => string,
): T[] {
  const result = new Map<string, T>();
  for (const item of local) result.set(item.id, item);
  for (const item of incoming) {
    const existing = result.get(item.id);
    if (!existing || ts(item) > ts(existing)) result.set(item.id, item);
  }
  return [...result.values()];
}

function mergeMyChords(local: MyChordEntry[], incoming: MyChordEntry[]): MyChordEntry[] {
  const seen = new Set(local.map((e) => e.chordId));
  return [...local, ...incoming.filter((e) => !seen.has(e.chordId))];
}

function mergePositions(a: NotePosition[], b: NotePosition[]): NotePosition[] {
  const map = new Map<string, NotePosition>();
  for (const p of [...a, ...b]) map.set(positionKey(p), p);
  return [...map.values()];
}

/** Combines an imported document into the local one. Settings stay local. */
export function mergeDocuments(local: AppDocument, incoming: AppDocument): AppDocument {
  return {
    ...local,
    ownChords: mergeById(local.ownChords, incoming.ownChords, stamp),
    myChords: mergeMyChords(local.myChords, incoming.myChords),
    groups: mergeById(local.groups, incoming.groups, stamp),
    knownNotes: {
      positions: mergePositions(local.knownNotes.positions, incoming.knownNotes.positions),
    },
    practiceSets: mergeById(local.practiceSets, incoming.practiceSets, stamp),
    songs: mergeById(local.songs, incoming.songs, stamp),
    practiceLog: mergeById(local.practiceLog, incoming.practiceLog, stamp),
    oneMinuteResults: mergeById(local.oneMinuteResults, incoming.oneMinuteResults, stamp),
    noteStats: mergeNoteStats(local.noteStats, incoming.noteStats),
  };
}

/** Per note, the side that was updated last wins (counts can't be added without double counting). */
function mergeNoteStats(
  local: AppDocument['noteStats'],
  incoming: AppDocument['noteStats'],
): AppDocument['noteStats'] {
  const out = { ...local };
  for (const [key, stat] of Object.entries(incoming)) {
    const mine = out[key];
    if (!mine || stat.lastAt > mine.lastAt) out[key] = stat;
  }
  return out;
}
