/** "Practice again" (FR-PR-09): the last finished session source, stored per device. */
const KEY = 'guitarist.lastPractice';

export function rememberLastPractice(source: string): void {
  try {
    localStorage.setItem(KEY, source);
  } catch {
    // Storage blocked: the button just doesn't appear.
  }
}

export function lastPracticeSource(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
