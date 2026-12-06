import { Search } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { SearchDialog } from '@/features/search/SearchDialog';
import { cx } from '@/ui';
import styles from './AppShell.module.css';
import { NAV_ITEMS } from './navItems';

export function AppShell({ navFooter, banner }: { navFooter?: ReactNode; banner?: ReactNode }) {
  const location = useLocation();
  const fullWidth = location.pathname.startsWith('/practice/session');
  const [searchOpen, setSearchOpen] = useState(false);

  // "/" opens the chord search (FR-GEN-07), except while typing or in a session.
  useEffect(() => {
    if (fullWidth) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (['INPUT', 'SELECT', 'TEXTAREA'].includes(t.tagName) || t.isContentEditable)) return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      setSearchOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullWidth]);

  return (
    <div className={styles.shell}>
      <nav className={styles.nav} aria-label="Main">
        <div className={styles.brand}>Guitarist</div>
        <button
          type="button"
          className={cx(styles.link, styles.search)}
          onClick={() => setSearchOpen(true)}
          aria-keyshortcuts="/"
        >
          <Search size={20} strokeWidth={1.75} aria-hidden="true" />
          <span>Search</span>
          <kbd className={styles.kbd} aria-hidden="true">
            /
          </kbd>
        </button>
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
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
