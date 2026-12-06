import { describe, expect, it } from 'vitest';
import { passesStatusFilter, toggleStatus } from './status';

describe('status filter', () => {
  it('toggles in canonical order', () => {
    expect(toggleStatus([], 'mastered')).toEqual(['mastered']);
    expect(toggleStatus(['mastered'], 'learning')).toEqual(['learning', 'mastered']);
    expect(toggleStatus(['learning', 'mastered'], 'learning')).toEqual(['mastered']);
  });

  it('treats an empty filter as all', () => {
    expect(passesStatusFilter([], 'learning')).toBe(true);
    expect(passesStatusFilter(['comfortable'], 'learning')).toBe(false);
    expect(passesStatusFilter(['comfortable'], 'comfortable')).toBe(true);
    expect(passesStatusFilter(['comfortable'], undefined)).toBe(false);
  });
});
