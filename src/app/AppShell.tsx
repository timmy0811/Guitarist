import type { ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { cx } from '@/ui';
import styles from './AppShell.module.css';
import { NAV_ITEMS } from './navItems';

export function AppShell({ navFooter, banner }: { navFooter?: ReactNode; banner?: ReactNode }) {
  const location = useLocation();
  const fullWidth = location.pathname.startsWith('/practice/session');
  return (
    <div className={styles.shell}>
      <nav className={styles.nav} aria-label="Main">
        <div className={styles.brand}>Guitarist</div>
        <ul className={styles.list}>
          {NAV_ITEMS.map(({ to, label, shortLabel, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) => cx(styles.link, isActive && styles.active)}
              >
                <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
                <span className={styles.longLabel}>{label}</span>
                <span className={styles.shortLabel}>{shortLabel}</span>
              </NavLink>
            </li>
          ))}
        </ul>
        {navFooter ? <div className={styles.footer}>{navFooter}</div> : null}
      </nav>
      <div className={styles.main}>
        {banner}
        <main className={cx(styles.content, fullWidth && styles.fullWidth)}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
