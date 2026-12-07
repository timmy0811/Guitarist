import { DEVICE_KEYS, getDeviceValue, setDeviceValue } from './idb';

/** Per device: when reminding started (if never exported) and until when "Later" snoozes. */
export interface ReminderState {
  since: string;
  snoozedUntil: string | null;
}

export const SNOOZE_DAYS = 7;
const DAY = 86_400_000;

/**
 * FR-GEN-09: remind when the last export (or, if none, the first time this device checked) is
 * at least `days` days ago. Never when switched off, snoozed, or there is nothing to back up.
 */
export function shouldRemind(input: {
  days: number;
  lastExport: string | null;
  state: ReminderState;
  hasData: boolean;
  now: number;
}): boolean {
  const { days, lastExport, state, hasData, now } = input;
  if (days <= 0 || !hasData) return false;
  if (state.snoozedUntil && Date.parse(state.snoozedUntil) > now) return false;
  const from = Date.parse(lastExport ?? state.since);
  return Number.isFinite(from) && now - from >= days * DAY;
}

/** Days since the last export, or null if never exported. */
export function daysSince(iso: string | null, now: number): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? Math.floor((now - t) / DAY) : null;
}

export async function loadReminderState(now = Date.now()): Promise<ReminderState> {
  const stored = await getDeviceValue<ReminderState>(DEVICE_KEYS.backupReminder);
  if (stored) return stored;
  const fresh = { since: new Date(now).toISOString(), snoozedUntil: null };
  await setDeviceValue(DEVICE_KEYS.backupReminder, fresh);
  return fresh;
}

export async function snoozeReminder(state: ReminderState, now = Date.now()): Promise<void> {
  await setDeviceValue(DEVICE_KEYS.backupReminder, {
    ...state,
    snoozedUntil: new Date(now + SNOOZE_DAYS * DAY).toISOString(),
  });
}

export async function loadLastExport(): Promise<string | null> {
  return (await getDeviceValue<string>(DEVICE_KEYS.lastExport)) ?? null;
}
