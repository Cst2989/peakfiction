import { CARD_SIZE, cardImage, titleCardImage } from '../../../lib/card';
import { sharedTitle, titleCard } from '../../../lib/shared';

export const size = CARD_SIZE;
export const contentType = 'image/png';
export const alt = 'A title on Peak Fiction';

// The picture a link to a title shows: its cover, its name, what it is rated and its genres.
export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const title = await sharedTitle((await params).id).catch(() => null);
  if (!title) return cardImage({ kicker: 'Track anime and manga', title: 'Peak Fiction' });
  const card = titleCard(title);
  return titleCardImage({ kicker: card.kicker, title: card.name, score: card.score, genres: card.genres, length: card.length, cover: title.coverLarge ?? title.cover });
}
