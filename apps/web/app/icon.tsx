import { markImage } from '../lib/mark';

// The browser tab, and the two sizes a phone asks for when the site is added to its home screen.
const SIZES = [{ id: 'tab', px: 48 }, { id: 'home', px: 192 }, { id: 'large', px: 512 }] as const;

export function generateImageMetadata() {
  return SIZES.map(({ id, px }) => ({ id, contentType: 'image/png', size: { width: px, height: px } }));
}

export default async function Icon({ id }: { id: Promise<string> | string }) {
  const which = await id;
  return markImage(SIZES.find((s) => s.id === which)?.px ?? 48);
}
