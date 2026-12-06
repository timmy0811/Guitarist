import { PageHeader } from '@/ui';
import { BackupSection } from './BackupSection';
import { DataFileSection } from './DataFileSection';
import styles from './Settings.module.css';

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" />
      <div className={styles.sections}>
        <section className={styles.section} aria-labelledby="settings-data">
          <h2 id="settings-data">Data</h2>
          <DataFileSection />
          <BackupSection />
        </section>
      </div>
    </>
  );
}
