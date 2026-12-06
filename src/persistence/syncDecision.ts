export type SyncDecision = 'noop' | 'loadFile' | 'writeFile' | 'conflict';

/**
 * Pure decision for one sync check (§3.4).
 * - file unchanged, no local changes → noop
 * - file unchanged, local changes → writeFile
 * - file changed elsewhere, no local changes → loadFile
 * - both changed → conflict (ask the user, never overwrite silently)
 */
export function decideSync(input: {
  fileModified: number;
  lastFileModified: number | null;
  localDirty: boolean;
}): SyncDecision {
  const fileChanged =
    input.lastFileModified === null || input.fileModified !== input.lastFileModified;
  if (!fileChanged) return input.localDirty ? 'writeFile' : 'noop';
  return input.localDirty ? 'conflict' : 'loadFile';
}
