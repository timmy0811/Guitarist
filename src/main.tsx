import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/tokens.css';
import './ui/reset.css';
import { ThemeProvider } from './app/ThemeProvider';

const rootEl = document.getElementById('root');
if (!rootEl) throw new Error('Root element missing');

createRoot(rootEl).render(
  <StrictMode>
    <ThemeProvider theme="system">
      <div />
    </ThemeProvider>
  </StrictMode>,
);
