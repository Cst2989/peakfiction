import { CARD_SIZE, cardImage } from '../../../../lib/card';
import { nameOf, sharedList } from '../../../../lib/shared';

export const size = CARD_SIZE;
export const contentType = 'image/png';
export const alt = 'A list on Peak Fiction';

export default async function Image({ params }: { params: Promise<{ owner: string; rkey: string }> }) {
  const { owner, rkey } = await params;
  const list = await sharedList(owner, rkey).catch(() => null);
  if (!list) return cardImage({ kicker: 'Track anime and manga', title: 'Peak Fiction' });
  return cardImage({
    kicker: `A list by ${nameOf(list.owner)}`,
    title: list.name,
    body: list.description ?? list.items.slice(0, 8).map((i) => i.title).join(' · '),
    foot: `${list.items.length} ${list.items.length === 1 ? 'title' : 'titles'}`,
  });
}
