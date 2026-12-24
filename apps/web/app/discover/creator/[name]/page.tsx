import type { Metadata } from 'next';
import { BrowseScreen } from '@peakfiction/ui';

type Props = { params: Promise<{ name: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const value = decodeURIComponent((await params).name);
  return { title: `${value} · Peak Fiction`, description: `Anime and manga by ${value}, the best known first.` };
}

export default async function Page({ params }: Props) {
  return <BrowseScreen by="creator" value={decodeURIComponent((await params).name)} />;
}
