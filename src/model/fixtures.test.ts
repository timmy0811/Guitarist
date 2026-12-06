import { describe, expect, it } from 'vitest';
import large from '../../tests/fixtures/large.json';
import small from '../../tests/fixtures/small.json';
import { migrate } from './migrations';

describe('fixtures', () => {
  it('are valid documents', () => {
    expect(migrate(small).songs).toHaveLength(3);
    const l = migrate(large);
    expect(l.ownChords.length + 50).toBeGreaterThanOrEqual(200);
    expect(l.practiceSets).toHaveLength(50);
    expect(l.songs).toHaveLength(100);
  });
});
