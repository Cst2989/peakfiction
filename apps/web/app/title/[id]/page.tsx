import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import { TitleScreen } from '@peakfiction/ui';
import { idOf, sharedTitle, titleCard } from '../../../lib/shared';

// The page itself is the same for everyone: what differs is fetched by the browser.
// So each title's page is built once on first visit and then served from the cache,
// instead of waiting on the server for every click.
export const dynamicParams = true;
export const revalidate = false;
export function generateStaticParams(): Array<{ id: string }> {
  return [];
}

type Props = { params: Promise<{ id: string }> };

// What a link to this page shows when it is pasted somewhere: name, what it is, and a picture.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const title = await sharedTitle((await params).id).catch(() => null);
  if (!title) return { title: 'Title not found · Peak Fiction' };
  const card = titleCard(title);
  return {
    title: `${card.heading} · Peak Fiction`,
    description: card.description,
    alternates: { canonical: title.path },
    openGraph: { title: card.heading, description: card.description, type: title.media === 'anime' ? 'video.tv_show' : 'book', siteName: 'Peak Fiction', url: title.path },
    twitter: { card: 'summary_large_image', title: card.heading, description: card.description },
    robots: title.adult ? { index: false } : undefined,
  };
}

export default async function Page({ params }: Props) {
  // The address is the title's number, then its name for people: /title/4242-chainsaw-man. Only the number is read.
  const segment = (await params).id;
  const id = idOf(segment);
  if (id === null) notFound();
  // Every page built is kept, so a title has two addresses and no more: its number, and its number with its name.
  if (segment !== String(id)) {
    const title = await sharedTitle(segment).catch(() => null);
    if (!title) notFound();
    if (title.path !== `/title/${segment}`) permanentRedirect(title.path);
  }
  return <TitleScreen id={id} />;
}
