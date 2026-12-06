import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router';
import { LIBRARY_CHORDS } from '@/data/library';
import { startAutosave } from '@/persistence/autosave';
import { hydrateFromIdb } from '@/persistence/bootstrap';
import { syncController } from '@/persistence/sync';
import { useStore } from '@/store';
import { ToastRegion, useToastStore } from '@/ui';
import { createAppRouter } from './router';
import { ThemeProvider } from './ThemeProvider';

let started = false;

/** Runs once per page load (guarded against StrictMode double effects). */
function startPersistence() {
  if (started) return;
  started = true;
  useStore.getState().actions.setLibrary(LIBRARY_CHORDS);
  void hydrateFromIdb().then(({ warning }) => {
    if (warning) useToastStore.getState().show({ message: warning, durationMs: 10000 });
    startAutosave(() =>
      useToastStore.getState().show({ message: "Couldn't save changes on this device." }),
    );
    void syncController.init();
  });
}

export function App() {
  const [router] = useState(createAppRouter);
  const hydrated = useStore((s) => s.hydrated);
  const theme = useStore((s) => s.doc.settings.theme);

  useEffect(startPersistence, []);

  return (
    <ThemeProvider theme={hydrated ? theme : readStoredTheme()}>
      {hydrated ? <RouterProvider router={router} /> : <p className="visually-hidden">Loading</p>}
      <ToastRegion />
    </ThemeProvider>
  );
}

function readStoredTheme(): 'system' | 'light' | 'dark' {
  try {
    const t = localStorage.getItem('guitarist-theme');
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch {
    return 'system';
  }
}
