import { ProfileScreen } from '@peakfiction/ui';

// The same for everyone: built once per person on first visit, then served from the cache.
export const dynamicParams = true;
export const revalidate = false;
export function generateStaticParams(): Array<{ handle: string }> {
  return [];
}

export default async function Page({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  return <ProfileScreen handle={decodeURIComponent(handle)} />;
}
