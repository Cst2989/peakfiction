import type { Metadata } from 'next';
import { ListScreen } from '@peakfiction/ui';
import { nameOf, sharedList } from '../../../../lib/shared';

type Props = { params: Promise<{ owner: string; rkey: string }> };

/** What a shared link to this list says on other sites. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { owner, rkey } = await params;
  const list = await sharedList(owner, rkey).catch(() => null);
  if (!list) return { title: 'List not found · Peak Fiction' };
  const title = `${list.name}, a list by ${nameOf(list.owner)}`;
  const description = list.description ?? `${list.items.length} ${list.items.length === 1 ? 'title' : 'titles'}: ${list.items.slice(0, 6).map((i) => i.title).join(', ')}`;
  return { title: `${title} · Peak Fiction`, description, openGraph: { title, description, type: 'article', siteName: 'Peak Fiction' }, twitter: { card: 'summary_large_image', title, description } };
}

export default async function Page({ params }: Props) {
  const { owner, rkey } = await params;
  return <ListScreen owner={decodeURIComponent(owner)} rkey={rkey} />;
}
