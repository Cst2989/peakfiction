import { CARD_SIZE, cardImage } from '../../../lib/card';
import { sharedTitle, titleCard } from '../../../lib/shared';

export const size = CARD_SIZE;
export const contentType = 'image/png';
export const alt = 'A title on Peak Fiction';

// The picture a link to a title shows. Words only: the cover belongs to its publisher.
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const title = await sharedTitle((await params).id).catch(() => null);
  if (!title) return cardImage({ kicker: 'Track anime and manga', title: 'Peak Fiction' });
  const card = titleCard(title);
  return cardImage({ kicker: card.kicker, title: card.name, score: card.score, body: card.body, foot: card.foot });
}
