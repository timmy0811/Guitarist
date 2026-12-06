import { useState } from 'react';
import { RouterProvider } from 'react-router';
import { ToastRegion } from '@/ui';
import { createAppRouter } from './router';
import { ThemeProvider } from './ThemeProvider';

export function App() {
  const [router] = useState(createAppRouter);
  return (
    <ThemeProvider theme="system">
      <RouterProvider router={router} />
      <ToastRegion />
    </ThemeProvider>
  );
}
