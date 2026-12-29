import type { Metadata } from 'next';
import { AdminScreen } from '@peakfiction/ui';

// Not for search engines, and nothing is drawn on the server: the numbers come from an endpoint that checks who is asking.
export const metadata: Metadata = { title: 'Admin · Peak Fiction', robots: { index: false, follow: false } };

export default function Page() {
  return <AdminScreen />;
}
