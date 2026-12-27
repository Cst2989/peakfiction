import type { Metadata } from 'next';
import { AboutScreen } from '@peakfiction/ui';

const title = 'About · Peak Fiction';
const description = 'What Peak Fiction is, what happens to your data, and where the code lives.';
export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/about' },
  openGraph: { type: 'website', siteName: 'Peak Fiction', title, description, url: '/about', images: ['/opengraph-image'] },
  twitter: { card: 'summary_large_image', title, description, images: ['/opengraph-image'] },
};

export default function Page() {
  return <AboutScreen />;
}
