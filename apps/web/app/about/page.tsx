import type { Metadata } from 'next';
import { AboutScreen } from '@peakfiction/ui';

export const metadata: Metadata = { title: 'About · Peak Fiction', description: 'What Peak Fiction is, what happens to your data, and where the code lives.' };

export default function Page() {
  return <AboutScreen />;
}
