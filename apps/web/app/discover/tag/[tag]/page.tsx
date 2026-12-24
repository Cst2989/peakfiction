import type { Metadata } from 'next';
import { BrowseScreen } from '@peakfiction/ui';

type Props = { params: Promise<{ tag: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const value = decodeURIComponent((await params).tag);
  return { title: `${value} · Peak Fiction`, description: `Anime and manga tagged ${value}, the best known first.` };
}

export default async function Page({ params }: Props) {
  return <BrowseScreen by="tag" value={decodeURIComponent((await params).tag)} />;
}
