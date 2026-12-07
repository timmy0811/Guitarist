import { Search } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { SearchDialog } from '@/features/search/SearchDialog';
import { cx } from '@/ui';
import styles from './AppShell.module.css';
import { NAV_ITEMS } from './navItems';
import { ThemeToggle } from './ThemeToggle';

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
        <div className={styles.brandRow}>
          <Link to="/" className={styles.brand}>
            <BrandMark />
            Guitarist
          </Link>
          <ThemeToggle />
        </div>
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
                end={to === '/'}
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
        {fullWidth ? null : (
          <header className={styles.topBar}>
            <Link to="/" className={styles.brand}>
              <BrandMark />
              Guitarist
            </Link>
            <ThemeToggle />
          </header>
        )}
        {banner}
        <main className={cx(styles.content, fullWidth && styles.fullWidth)}>
          <Outlet />
        </main>
      </div>
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

/** Small chord box, same drawing as the app icon. */
function BrandMark() {
  return (
    <svg className={styles.mark} viewBox="0 0 24 24" aria-hidden="true">
      <rect width="24" height="24" rx="5" fill="var(--accent)" />
      <g stroke="var(--accent-contrast)" fill="none" strokeLinecap="square">
        <line x1="6" y1="6.5" x2="18" y2="6.5" strokeWidth="1.8" />
        <g strokeWidth="1">
          <line x1="6" y1="11" x2="18" y2="11" />
          <line x1="6" y1="15" x2="18" y2="15" />
          <line x1="6" y1="19" x2="18" y2="19" />
          <line x1="6" y1="6.5" x2="6" y2="19" />
          <line x1="10" y1="6.5" x2="10" y2="19" />
          <line x1="14" y1="6.5" x2="14" y2="19" />
          <line x1="18" y1="6.5" x2="18" y2="19" />
        </g>
      </g>
      <g fill="var(--accent-contrast)">
        <circle cx="10" cy="13" r="1.6" />
        <circle cx="14" cy="9" r="1.6" />
      </g>
    </svg>
  );
}
