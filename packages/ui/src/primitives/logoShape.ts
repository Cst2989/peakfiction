import { colors } from '@peakfiction/tokens';

/**
 * The Peak Fiction logo: a dark mountain with a yellow cap on the brand purple.
 * The same shape and colours in both themes. apps/web/lib/mark.tsx and the phone app's icon files
 * are drawn from these numbers: change them together.
 */
export const MARK = {
  box: 800,
  corner: 176,
  mountain: 'M135 605 L358 213 L448 368 L512 277 L665 605 Z',
  cap: 'M358 213 L420 320 L390 295 L361 323 L330 295 L298 318 Z',
  ground: colors.dark.summit,
  rock: colors.dark.bg,
  snow: colors.dark.screentone,
} as const;
