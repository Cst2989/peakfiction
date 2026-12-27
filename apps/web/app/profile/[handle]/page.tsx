import { notFound } from 'next/navigation';
import { ProfileScreen } from '@peakfiction/ui';

// The same for everyone: built once per person on first visit, then served from the cache.
export const dynamicParams = true;
export const revalidate = false;
export function generateStaticParams(): Array<{ handle: string }> {
  return [];
}

export default async function Page({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  let name: string;
  try {
    name = decodeURIComponent(handle);
  } catch {
    notFound();
  }
  // Every page built is kept: anything not shaped like a handle or an account id is turned away before that.
  if (!/^([a-z0-9-]+(\.[a-z0-9-]+)+|did:[a-z]+:[A-Za-z0-9._:%-]{1,200})$/i.test(name) || name.length > 253) notFound();
  return <ProfileScreen handle={name} />;
}
