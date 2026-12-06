import { useEffect, type ReactNode } from 'react';
import { applyTheme, type ThemeSetting } from './theme';

interface Props {
  theme: ThemeSetting;
  children: ReactNode;
}

/** Sets data-theme on <html> and follows prefers-color-scheme when the setting is "system". */
export function ThemeProvider({ theme, children }: Props) {
  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  return <>{children}</>;
}
