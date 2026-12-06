import { describe, expect, it } from 'vitest';
import { createEmptyDocument, defaultPracticeSettings } from './defaults';
import { DocumentError, migrate, migrateWith } from './migrations';
import { AppDocumentSchema, ChordSchema, formatZodError } from './schema';
import { newId, newOwnChordId } from './ids';

describe('schema', () => {
  it('accepts the empty document', () => {
    expect(() => AppDocumentSchema.parse(createEmptyDocument())).not.toThrow();
  });

  it('rejects invalid documents with readable errors', () => {
    const bad = { ...createEmptyDocument(), ownChords: [{ id: 'own:1', title: 3 }] };
    const r = AppDocumentSchema.safeParse(bad);
    expect(r.success).toBe(false);
    if (!r.success) {
      const msgs = formatZodError(r.error);
      expect(msgs.some((m) => m.startsWith('ownChords.0.'))).toBe(true);
    }
  });

  it('requires the default voicing to exist', () => {
    const chord = {
      id: 'own:1',
      source: 'own',
      title: 'X',
      root: 0,
      type: 'maj',
      tuning: [40, 45, 50, 55, 59, 64],
      voicings: [{ id: 'v1', strings: Array(6).fill({ kind: 'open' }), barres: [], baseFret: 1 }],
      defaultVoicingId: 'nope',
      createdAt: '2026-01-01',
    };
    expect(ChordSchema.safeParse(chord).success).toBe(false);
    expect(ChordSchema.safeParse({ ...chord, defaultVoicingId: 'v1' }).success).toBe(true);
  });

  it('validates practice settings ranges', () => {
    const doc = createEmptyDocument();
    doc.settings.defaultPractice = { ...defaultPracticeSettings(), bpm: 999 };
    expect(AppDocumentSchema.safeParse(doc).success).toBe(false);
  });
});

describe('migrations', () => {
  it('passes a current document through', () => {
    const doc = createEmptyDocument();
    expect(migrate(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
  });

  it('runs version-by-version upgrades (fake v0 → v1)', () => {
    const v0 = {
      songsList: [
        { id: 's1', name: 'Wonderwall', link: 'https://x.y', chordIds: [], createdAt: 'd' },
      ],
    };
    const doc = migrateWith(
      v0,
      {
        0: (raw) => {
          const list = raw.songsList as Array<Record<string, unknown>>;
          return {
            songs: list.map((s) => ({
              id: s.id,
              title: s.name,
              url: s.link,
              chordIds: s.chordIds,
              createdAt: s.createdAt,
            })),
          };
        },
      },
      1,
    );
    expect(doc.schemaVersion).toBe(1);
    expect(doc.songs[0]?.title).toBe('Wonderwall');
    expect(doc.settings.theme).toBe('system');
  });

  it('fills settings keys missing in older files', () => {
    const doc = createEmptyDocument() as unknown as Record<string, unknown>;
    const settings = { ...(doc.settings as Record<string, unknown>) };
    delete settings.myChordsView;
    const dp = { ...(settings.defaultPractice as Record<string, unknown>) };
    delete dp.revealAutomatically;
    settings.defaultPractice = dp;
    const out = migrate({ ...doc, settings });
    expect(out.settings.myChordsView.mode).toBe('grid');
    expect(out.settings.defaultPractice.revealAutomatically).toBe(false);
  });

  it('rejects files from newer versions, non-objects and missing migrations', () => {
    expect(() => migrate({ ...createEmptyDocument(), schemaVersion: 99 })).toThrow(/newer version/);
    expect(() => migrate('hello')).toThrow(DocumentError);
    expect(() => migrateWith({}, {}, 1)).toThrow(/No migration/);
  });

  it('reports details for damaged files', () => {
    try {
      migrate({ ...createEmptyDocument(), songs: [{ id: 1 }] });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(DocumentError);
      expect((e as DocumentError).details.length).toBeGreaterThan(0);
    }
  });
});

describe('ids', () => {
  it('creates unique ids', () => {
    expect(newId()).not.toBe(newId());
    expect(newOwnChordId()).toMatch(/^own:/);
  });
});
