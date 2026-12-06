import { describe, expect, it } from 'vitest';

describe('test setup', () => {
  it('provides IndexedDB via fake-indexeddb', () => {
    expect(globalThis.indexedDB).toBeDefined();
  });
});
