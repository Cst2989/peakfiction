import { CARD_SIZE, cardImage } from '../lib/card';

export const size = CARD_SIZE;
export const contentType = 'image/png';
export const alt = 'Peak Fiction: track your anime and manga. The list stays yours.';

// The picture a link to the site shows, on every page that does not draw its own.
export default function Image() {
  return cardImage({
    kicker: 'Track your anime and manga',
    title: 'The list stays yours.',
    body: 'Progress, scores and reviews, saved in your own Bluesky account. Free, with no ads.',
    foot: 'Open source',
  });
}
