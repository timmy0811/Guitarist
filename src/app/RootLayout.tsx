import { AppShell } from './AppShell';
import { ConflictDialog, SyncBanner, SyncStatusText } from './SyncUi';

export function RootLayout() {
  return (
    <>
      <AppShell navFooter={<SyncStatusText />} banner={<SyncBanner />} />
      <ConflictDialog />
    </>
  );
}
