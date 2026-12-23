import { CARD_SIZE, cardImage } from '../../../../lib/card';
import { nameOf, scoreWord, sharedReview } from '../../../../lib/shared';

export const size = CARD_SIZE;
export const contentType = 'image/png';
export const alt = 'A review on Peak Fiction';

export default async function Image({ params }: { params: Promise<{ owner: string; id: string }> }) {
  const { owner, id } = await params;
  const found = await sharedReview(owner, id).catch(() => null);
  if (!found) return cardImage({ kicker: 'Track anime and manga', title: 'Peak Fiction' });
  const { person, title, entry } = found;
  return cardImage({
    kicker: `${nameOf(person)} on`,
    title: title.title,
    score: entry.score ? { value: entry.score, word: scoreWord(entry.score) } : undefined,
    body: entry.review ?? undefined,
    foot: title.media === 'anime' ? 'Anime' : 'Manga',
  });
}
