import type { Metadata } from 'next';
import { LEGAL, LegalScreen } from '@peakfiction/ui';

const doc = LEGAL.privacy;
const title = `${doc.title} · Peak Fiction`;
export const metadata: Metadata = {
  title,
  description: doc.lead,
  alternates: { canonical: '/privacy' },
  openGraph: { type: 'website', siteName: 'Peak Fiction', title, description: doc.lead, url: '/privacy', images: ['/opengraph-image'] },
};

export default function Page() {
  return <LegalScreen kind="privacy" />;
}
