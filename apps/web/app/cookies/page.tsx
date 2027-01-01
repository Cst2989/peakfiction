import type { Metadata } from 'next';
import { LEGAL, LegalScreen } from '@peakfiction/ui';

const doc = LEGAL.cookies;
const title = `${doc.title} · Peak Fiction`;
export const metadata: Metadata = {
  title,
  description: doc.lead,
  alternates: { canonical: '/cookies' },
  openGraph: { type: 'website', siteName: 'Peak Fiction', title, description: doc.lead, url: '/cookies', images: ['/opengraph-image'] },
};

export default function Page() {
  return <LegalScreen kind="cookies" />;
}
