import { registerSW } from 'virtual:pwa-register';
import { useToastStore } from '@/ui';

/** Registers the service worker; when a new version is waiting, offers a reload (registerType: 'prompt'). */
export function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || import.meta.env.DEV) return;
  const update = registerSW({
    onNeedRefresh() {
      useToastStore.getState().show({
        message: 'Update available.',
        durationMs: 60 * 60 * 1000,
        action: { label: 'Reload', onClick: () => void update(true) },
      });
    },
  });
}
