import { notFound } from 'next/navigation';
import { TitleScreen } from '@peakfiction/ui';

// The page itself is the same for everyone: what differs is fetched by the browser.
// So each title's page is built once on first visit and then served from the cache,
// instead of waiting on the server for every click.
export const dynamicParams = true;
export const revalidate = false;
export function generateStaticParams(): Array<{ id: string }> {
  return [];
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,15}$/.test(id)) notFound();
  return <TitleScreen id={Number(id)} />;
}
