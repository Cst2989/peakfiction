/** Widths MangaBaka's image server accepts. Others return "not found". */
const WIDTHS = [120, 180, 240, 360, 480, 720] as const;

/**
 * Turns a stored cover link into one a browser can load. MangaBaka links are
 * templates with {width} and {format}; other links are used as they are.
 * 240 wide is sharp for every cover size the app draws (up to 120 wide at 2x).
 */
export function coverSrc(stored: string | null | undefined, width: (typeof WIDTHS)[number] = 240): string | null {
  if (!stored || !stored.startsWith('https://')) return null;
  return stored.replace('{width}', String(width)).replace('{format}', 'webp');
}

/**
 * A cover link large enough for the title page (280 wide at 2x). MangaBaka serves any listed width.
 * MyAnimeList keeps a larger copy beside each picture, named with an "l" before the extension; not every
 * picture has one, so the caller must fall back to the normal link when this one does not load.
 */
export function coverSrcLarge(stored: string | null | undefined): string | null {
  if (!stored || !stored.startsWith('https://')) return null;
  if (stored.includes('{width}')) return coverSrc(stored, 720);
  if (/^https:\/\/cdn\.myanimelist\.net\/images\/anime\/\d+\/\d+\.(jpg|webp)$/.test(stored)) return stored.replace(/\.(jpg|webp)$/, 'l.$1');
  return stored;
}
