import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/tokens.css';
import './ui/reset.css';
import { ThemeProvider } from './app/ThemeProvider';
import { ToastRegion } from './ui';

const UiGallery = import.meta.env.DEV ? lazy(() => import('./dev/UiGallery')) : null;

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Root element missing');

const showGallery = UiGallery && window.location.hash.startsWith('#/dev/ui');

createRoot(rootEl).render(
  <StrictMode>
    <ThemeProvider theme="system">
      {showGallery ? (
        <Suspense fallback={null}>
          <UiGallery />
        </Suspense>
      ) : (
        <div />
      )}
      <ToastRegion />
    </ThemeProvider>
  </StrictMode>,
);
