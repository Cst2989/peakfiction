import type { NavItem } from '../components/AppNav/AppNav';

/** The places, the same on every platform and screen size. The last two are icons at the end of the bar on wide screens. */
export const TABS = [
  { key: 'home', label: 'Home', icon: 'home', href: '/', title: 'Home', blurb: 'What the people you follow are watching and reading.' },
  { key: 'my-fiction', label: 'My Fiction', icon: 'library', href: '/my-fiction', title: 'My Fiction', blurb: 'Nothing here yet. Add your first title and it shows up here.' },
  { key: 'discover', label: 'Discover', icon: 'discover', href: '/discover', title: 'Discover', blurb: 'Trending, this season and top rated.' },
  { key: 'search', label: 'Search', icon: 'search', href: '/search', title: 'Search', blurb: 'Find anime, manga and people. Every script works.', searchHint: 'Search anime, manga and people' },
  { key: 'notifications', label: 'Alerts', icon: 'bell', href: '/notifications', title: 'Notifications', blurb: 'News about the titles you follow.', iconOnly: true },
  { key: 'more', label: 'Account', icon: 'account', href: '/more', title: 'Account', blurb: 'Profile, import and export, settings.', iconOnly: true },
] as const satisfies ReadonlyArray<NavItem & { title: string; blurb: string }>;

export type TabKey = (typeof TABS)[number]['key'];
export const tabByKey = (key: TabKey) => TABS.find((x) => x.key === key)!;
