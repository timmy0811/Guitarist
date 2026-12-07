import { CURRENT_SCHEMA_VERSION, defaultPracticeSettings, defaultSettings } from './defaults';
import { AppDocumentSchema, formatZodError } from './schema';
import type { AppDocument } from './types';

/** Upgrades a raw document from version `n` to `n + 1`. */
export type Migration = (raw: Record<string, unknown>) => Record<string, unknown>;

/** MIGRATIONS[n] upgrades version n → n + 1. Add an entry and bump CURRENT_SCHEMA_VERSION on every breaking change. */
export const MIGRATIONS: Record<number, Migration> = {};

export class DocumentError extends Error {
  constructor(
    message: string,
    public readonly details: string[] = [],
  ) {
    super(message);
    this.name = 'DocumentError';
  }
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Fills keys that were added without a schema bump (new settings fields, new collections),
 * so older files keep loading. Never overwrites existing values.
 */
function fillDefaults(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...raw };
  for (const key of [
    'ownChords',
    'myChords',
    'groups',
    'practiceSets',
    'songs',
    'practiceLog',
    'oneMinuteResults',
  ]) {
    if (out[key] === undefined) out[key] = [];
  }
  if (out.knownNotes === undefined) out.knownNotes = { positions: [] };
  if (!isObject(out.noteStats)) out.noteStats = {};
  if (typeof out.revision !== 'number') out.revision = 0;
  if (typeof out.updatedAt !== 'string') out.updatedAt = new Date(0).toISOString();

  const defaults = defaultSettings() as unknown as Record<string, unknown>;
  const settings = isObject(out.settings) ? out.settings : {};
  const merged: Record<string, unknown> = { ...defaults, ...settings };
  for (const key of ['defaultPractice', 'allChordsPractice', 'allNotesPractice', 'myChordsView']) {
    const d = defaults[key] as Record<string, unknown>;
    const s = settings[key];
    merged[key] = isObject(s) ? { ...d, ...s } : d;
  }
  out.settings = merged;

  if (Array.isArray(out.practiceSets)) {
    out.practiceSets = out.practiceSets.map((set) =>
      isObject(set) && isObject(set.settings)
        ? { ...set, settings: { ...defaultPracticeSettings(), ...set.settings } }
        : set,
    );
  }
  return out;
}

export function migrateWith(
  raw: unknown,
  migrations: Record<number, Migration>,
  currentVersion: number,
): AppDocument {
  if (!isObject(raw)) throw new DocumentError('The file is not a Guitarist data file.');
  let doc: Record<string, unknown> = { ...raw };
  let version = typeof doc.schemaVersion === 'number' ? doc.schemaVersion : 0;
  if (version > currentVersion) {
    throw new DocumentError(
      'This file was created by a newer version of Guitarist. Update the app to open it.',
    );
  }
  while (version < currentVersion) {
    const step = migrations[version];
    if (!step) throw new DocumentError(`No migration from version ${version}.`);
    doc = step(doc);
    version += 1;
    doc.schemaVersion = version;
  }
  const result = AppDocumentSchema.safeParse(fillDefaults(doc));
  if (!result.success) {
    throw new DocumentError(
      'The data file is damaged or not a Guitarist file.',
      formatZodError(result.error),
    );
  }
  return result.data;
}

/** Every load path (IndexedDB, data file, import) goes through this. */
export function migrate(raw: unknown): AppDocument {
  return migrateWith(raw, MIGRATIONS, CURRENT_SCHEMA_VERSION);
}
