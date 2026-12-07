import { PracticeSettingsPanel } from '@/features/practice/PracticeSettingsPanel';
import { useActions, useStore } from '@/store';
import { NumberStepper, PageHeader, SegmentedControl, Toggle } from '@/ui';
import { BackupSection } from './BackupSection';
import { DataFileSection } from './DataFileSection';
import { DiagramSettingsSection } from './DiagramSettingsSection';
import styles from './Settings.module.css';

export function SettingsPage() {
  const settings = useStore((s) => s.doc.settings);
  const actions = useActions();
  return (
    <>
      <PageHeader title="Settings" />
      <div className={styles.sections}>
        <section className={styles.section} aria-labelledby="settings-appearance">
          <h2 id="settings-appearance">Appearance</h2>
          <SegmentedControl
            label="Theme"
            value={settings.theme}
            onChange={(theme) => actions.updateSettings({ theme })}
            options={[
              { value: 'system', label: 'System' },
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
            ]}
          />
        </section>

        <section className={styles.section} aria-labelledby="settings-diagrams">
          <h2 id="settings-diagrams">Chord diagrams</h2>
          <DiagramSettingsSection />
        </section>

        <section className={styles.section} aria-labelledby="settings-practice">
          <h2 id="settings-practice">Practice defaults</h2>
          <p className={styles.notice}>Used for new practice sets.</p>
          <PracticeSettingsPanel
            kind="chords"
            settings={settings.defaultPractice}
            onChange={(patch) =>
              actions.updateSettings({ defaultPractice: { ...settings.defaultPractice, ...patch } })
            }
          />
        </section>

        <section className={styles.section} aria-labelledby="settings-goals">
          <h2 id="settings-goals">Goals and reminders</h2>
          <div className={styles.row}>
            <Toggle
              label="Daily practice goal"
              checked={settings.dailyGoalMinutes > 0}
              onChange={(on) => actions.updateSettings({ dailyGoalMinutes: on ? 15 : 0 })}
            />
            {settings.dailyGoalMinutes > 0 ? (
              <NumberStepper
                label="Minutes per day"
                value={settings.dailyGoalMinutes}
                min={1}
                max={600}
                bigStep={5}
                onChange={(dailyGoalMinutes) => actions.updateSettings({ dailyGoalMinutes })}
              />
            ) : null}
          </div>
          <div className={styles.row}>
            <Toggle
              label="Backup reminder"
              checked={settings.backupReminderDays > 0}
              onChange={(on) => actions.updateSettings({ backupReminderDays: on ? 30 : 0 })}
            />
            {settings.backupReminderDays > 0 ? (
              <NumberStepper
                label="Remind after days"
                value={settings.backupReminderDays}
                min={1}
                max={365}
                bigStep={7}
                onChange={(backupReminderDays) => actions.updateSettings({ backupReminderDays })}
              />
            ) : null}
          </div>
        </section>

        <section className={styles.section} aria-labelledby="settings-data">
          <h2 id="settings-data">Data</h2>
          <DataFileSection />
          <BackupSection />
        </section>

        <section className={styles.section} aria-labelledby="settings-about">
          <h2 id="settings-about">About</h2>
          <p className={styles.notice}>Version {__APP_VERSION__}</p>
        </section>
      </div>
    </>
  );
}
