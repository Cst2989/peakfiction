import type { Metadata } from 'next';
import { NotificationsScreen } from '@peakfiction/ui';

export const metadata: Metadata = { title: 'Notifications · Peak Fiction', robots: { index: false } };

export default function Page() {
  return <NotificationsScreen />;
}
