import {
  Grid3x3,
  House,
  Library,
  ListMusic,
  Music,
  Settings,
  Timer,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
}

/** Navigation order: Home, then §4: My Chords · Library · Practice · Notes · Songs · Settings. */
export const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Home', shortLabel: 'Home', icon: House },
  { to: '/chords', label: 'My Chords', shortLabel: 'Chords', icon: Music },
  { to: '/library', label: 'Library', shortLabel: 'Library', icon: Library },
  { to: '/practice', label: 'Practice', shortLabel: 'Practice', icon: Timer },
  { to: '/notes', label: 'Notes', shortLabel: 'Notes', icon: Grid3x3 },
  { to: '/songs', label: 'Songs', shortLabel: 'Songs', icon: ListMusic },
  { to: '/settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
];
