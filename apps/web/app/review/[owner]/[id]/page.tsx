import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ReviewScreen } from '@peakfiction/ui';
import { nameOf, scoreWord, sharedReview } from '../../../../lib/shared';

type Props = { params: Promise<{ owner: string; id: string }> };

/** What a shared link to this review says on other sites. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { owner, id } = await params;
  const found = await sharedReview(owner, id).catch(() => null);
  if (!found) return { title: 'Review not found · Peak Fiction' };
  const { person, title, entry } = found;
  const heading = entry.score ? `${nameOf(person)} gave ${title.title} ${entry.score}/10, ${scoreWord(entry.score).toLowerCase()}` : `${nameOf(person)} on ${title.title}`;
  const description = entry.review ? entry.review.slice(0, 200) : 'On Peak Fiction, where you track anime and manga and own your library.';
  return { title: `${heading} · Peak Fiction`, description, openGraph: { title: heading, description, type: 'article', siteName: 'Peak Fiction' }, twitter: { card: 'summary_large_image', title: heading, description } };
}

export default async function Page({ params }: Props) {
  const { owner, id } = await params;
  if (!/^\d{1,15}$/.test(id)) notFound();
  return <ReviewScreen owner={decodeURIComponent(owner)} id={Number(id)} />;
}
