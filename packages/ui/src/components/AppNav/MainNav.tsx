'use client';
import { useUnread } from '../../data/useUnread';
import { TABS } from '../../screens/tabs';
import { AppNav } from './AppNav';
import type { AppNavProps } from './AppNav';

/** The app's navigation with its live parts filled in: the number of unread notifications on the bell. */
export function MainNav(props: Omit<AppNavProps, 'items' | 'badges'>) {
  const { unread } = useUnread();
  return <AppNav {...props} items={TABS} badges={{ notifications: unread }} />;
}
