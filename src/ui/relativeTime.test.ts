import { describe, expect, it } from 'vitest';
import { formatRelative } from './relativeTime';

describe('formatRelative', () => {
  const now = Date.parse('2026-06-10T12:00:00Z');
  it.each([
    ['2026-06-10T11:59:50Z', 'just now'],
    ['2026-06-10T11:58:00Z', '2 min ago'],
    ['2026-06-10T09:00:00Z', '3 h ago'],
    ['2026-06-09T10:00:00Z', 'yesterday'],
    ['2026-06-05T12:00:00Z', '5 days ago'],
  ])('%s → %s', (iso, text) => {
    expect(formatRelative(iso, now)).toBe(text);
  });
  it('handles invalid and old dates', () => {
    expect(formatRelative('x', now)).toBe('');
    expect(formatRelative('2025-01-01T00:00:00Z', now)).not.toBe('');
  });
});
