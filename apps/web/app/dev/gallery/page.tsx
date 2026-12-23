import { notFound } from 'next/navigation';
import { GalleryScreen } from '@peakfiction/ui';

/** Every component on one page, for building them. Not part of the public site. */
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <GalleryScreen />;
}
