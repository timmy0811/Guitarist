import { createEmptyDocument } from '@/model/defaults';
import { useStore } from '@/store';
import { loadDocument, saveDocument } from './idb';

export interface HydrateResult {
  /** Message for the user if stored data couldn't be read. */
  warning?: string;
}

/** Load → migrate → hydrate the store. Starts with an empty document if nothing is stored. */
export async function hydrateFromIdb(): Promise<HydrateResult> {
  const { actions } = useStore.getState();
  try {
    const result = await loadDocument();
    if (result.kind === 'loaded') {
      actions.replaceDocument(result.doc);
      return {};
    }
    const empty = createEmptyDocument();
    actions.replaceDocument(empty);
    if (result.kind === 'corrupt') {
      return {
        warning: "Couldn't read the saved data. A copy was kept and the app started empty.",
      };
    }
    await saveDocument(empty);
    return {};
  } catch {
    actions.replaceDocument(createEmptyDocument());
    return { warning: "Couldn't open the local database. Changes may not be saved." };
  }
}
