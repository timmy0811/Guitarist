import { useEffect, useState } from 'react';
import {
  daysSince,
  loadLastExport,
  loadReminderState,
  shouldRemind,
  snoozeReminder,
  type ReminderState,
} from '@/persistence/backupReminder';
import { exportDocument } from '@/persistence/exportImport';
import { useStore } from '@/store';
import { Button } from '@/ui';
import styles from './SyncUi.module.css';

/** FR-GEN-09: a quiet bar after N days without an export. "Later" hides it for a week. */
export function BackupReminder() {
  const days = useStore((s) => s.doc.settings.backupReminderDays);
  const hasData = useStore((s) => {
    const d = s.doc;
    return (
      d.myChords.length + d.ownChords.length + d.practiceSets.length + d.songs.length > 0 ||
      d.practiceLog.length > 0
    );
  });
  const [info, setInfo] = useState<{ state: ReminderState; lastExport: string | null } | null>(
    null,
  );
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadReminderState(), loadLastExport()])
      .then(([state, lastExport]) => {
        if (!cancelled) setInfo({ state, lastExport });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!info || hidden) return null;
  const now = Date.now();
  if (!shouldRemind({ days, hasData, now, ...info })) return null;
  const since = daysSince(info.lastExport, now);
  return (
    <div className={styles.banner} role="status" data-testid="backup-reminder">
      <span>
        {since === null ? 'No backup exported yet.' : `Last backup exported ${since} days ago.`}
      </span>
      <Button
        size="sm"
        onClick={() => {
          void exportDocument(useStore.getState().doc);
          setHidden(true);
        }}
      >
        Export
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          void snoozeReminder(info.state);
          setHidden(true);
        }}
      >
        Later
      </Button>
    </div>
  );
}
