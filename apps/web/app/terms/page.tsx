import type { Metadata } from 'next';
import { LEGAL, LegalScreen } from '@peakfiction/ui';

const doc = LEGAL.terms;
const title = `${doc.title} · Peak Fiction`;
export const metadata: Metadata = {
  title,
  description: doc.lead,
  alternates: { canonical: '/terms' },
  openGraph: { type: 'website', siteName: 'Peak Fiction', title, description: doc.lead, url: '/terms', images: ['/opengraph-image'] },
};

export default function Page() {
  return <LegalScreen kind="terms" />;
}
