import { Moon, Sun } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { useActions, useStore } from '@/store';
import { IconButton } from '@/ui';
import { resolveTheme, systemPrefersDark } from './theme';

function subscribeSystem(onChange: () => void) {
  const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
  mq?.addEventListener('change', onChange);
  return () => mq?.removeEventListener('change', onChange);
}

/** Sun in dark mode (switch to light), moon in light mode (switch to dark). */
export function ThemeToggle({ className }: { className?: string }) {
  const setting = useStore((s) => s.doc.settings.theme);
  const actions = useActions();
  const systemDark = useSyncExternalStore(subscribeSystem, systemPrefersDark, () => false);
  const dark = resolveTheme(setting, systemDark) === 'dark';
  return (
    <IconButton
      className={className}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      icon={dark ? <Sun size={20} strokeWidth={1.75} /> : <Moon size={20} strokeWidth={1.75} />}
      variant="ghost"
      onClick={() => actions.updateSettings({ theme: dark ? 'light' : 'dark' })}
    />
  );
}
