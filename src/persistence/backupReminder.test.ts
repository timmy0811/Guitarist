import { describe, expect, it } from 'vitest';
import { daysSince, shouldRemind } from './backupReminder';

const NOW = Date.parse('2026-12-07T12:00:00Z');
const ago = (days: number) => new Date(NOW - days * 86_400_000).toISOString();
const base = {
  days: 30,
  lastExport: null as string | null,
  state: { since: ago(40), snoozedUntil: null as string | null },
  hasData: true,
  now: NOW,
};

describe('shouldRemind', () => {
  it('reminds after N days without export', () => {
    expect(shouldRemind({ ...base, lastExport: ago(31) })).toBe(true);
    expect(shouldRemind({ ...base, lastExport: ago(5) })).toBe(false);
  });
  it('counts from the first check when never exported', () => {
    expect(shouldRemind(base)).toBe(true);
    expect(shouldRemind({ ...base, state: { since: ago(2), snoozedUntil: null } })).toBe(false);
  });
  it('can be switched off, snoozed, and ignores empty data', () => {
    expect(shouldRemind({ ...base, days: 0 })).toBe(false);
    expect(shouldRemind({ ...base, hasData: false })).toBe(false);
    expect(shouldRemind({ ...base, state: { since: ago(40), snoozedUntil: ago(-3) } })).toBe(false);
    expect(shouldRemind({ ...base, state: { since: ago(40), snoozedUntil: ago(1) } })).toBe(true);
  });
  it('days since', () => {
    expect(daysSince(ago(3.5), NOW)).toBe(3);
    expect(daysSince(null, NOW)).toBeNull();
  });
});
