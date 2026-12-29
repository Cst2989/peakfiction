import type { NavItem } from '../components/AppNav/AppNav';

/** The five places, the same on every platform and screen size. */
export const TABS = [
  { key: 'home', label: 'Home', icon: 'home', href: '/', title: 'Home', blurb: 'What the people you follow are watching and reading.' },
  { key: 'my-fiction', label: 'My Fiction', icon: 'library', href: '/my-fiction', title: 'My Fiction', blurb: 'Nothing here yet. Add your first title and it shows up here.' },
  { key: 'discover', label: 'Discover', icon: 'discover', href: '/discover', title: 'Discover', blurb: 'Trending, this season and top rated.' },
  { key: 'search', label: 'Search', icon: 'search', href: '/search', title: 'Search', blurb: 'Find anime, manga and people. Every script works.', searchHint: 'Search anime, manga and people' },
  { key: 'more', label: 'Account', icon: 'more', href: '/more', title: 'Account', blurb: 'Profile, import and export, settings.' },
] as const satisfies ReadonlyArray<NavItem & { title: string; blurb: string }>;

export type TabKey = (typeof TABS)[number]['key'];
export const tabByKey = (key: TabKey) => TABS.find((x) => x.key === key)!;

/** Which menu item is lit for an address. A page outside the five lights the one it belongs under. */
export function tabFor(pathname: string): TabKey {
  const exact = TABS.find((tab) => tab.href === pathname);
  if (exact) return exact.key;
  if (pathname.startsWith('/discover/')) return 'discover';
  if (pathname.startsWith('/title/')) return 'search';
  if (pathname.startsWith('/list/')) return 'my-fiction';
  if (pathname === '/about' || pathname === '/admin' || pathname.startsWith('/import/')) return 'more';
  return 'home';
}
