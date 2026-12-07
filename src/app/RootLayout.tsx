import { AppShell } from './AppShell';
import { BackupReminder } from './BackupReminder';
import { ConflictDialog, SyncBanner, SyncStatusText } from './SyncUi';

export function RootLayout() {
  return (
    <>
      <AppShell
        navFooter={<SyncStatusText />}
        banner={
          <>
            <SyncBanner />
            <BackupReminder />
          </>
        }
      />
      <ConflictDialog />
    </>
  );
}
