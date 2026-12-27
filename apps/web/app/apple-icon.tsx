import { markImage } from '../lib/mark';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

// iPhones round the corners themselves, so the colour runs to the edge.
export default function Icon() {
  return markImage(180, { bleed: true });
}
