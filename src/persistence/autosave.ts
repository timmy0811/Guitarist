import { useStore } from '@/store';
import { debounce } from './debounce';
import { saveDocument } from './idb';

export const AUTOSAVE_DELAY_MS = 300;

/**
 * Saves the document to IndexedDB 300 ms after the last change, and immediately when the page is hidden.
 * Returns an unsubscribe function.
 */
export function startAutosave(onError?: (e: unknown) => void): () => void {
  const save = debounce(() => {
    saveDocument(useStore.getState().doc).catch((e) => onError?.(e));
  }, AUTOSAVE_DELAY_MS);

  const unsub = useStore.subscribe((state, prev) => {
    if (state.hydrated && state.doc !== prev.doc) save();
  });

  const onHide = () => {
    if (document.visibilityState === 'hidden') save.flush();
  };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', save.flush);

  return () => {
    save.flush();
    unsub();
    document.removeEventListener('visibilitychange', onHide);
    window.removeEventListener('pagehide', save.flush);
  };
}
