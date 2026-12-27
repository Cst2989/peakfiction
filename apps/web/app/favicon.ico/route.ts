import { markImage } from '../../lib/mark';

// Some sites and older browsers ask for this address without reading the page. Browsers accept a PNG here.
export const dynamic = 'force-static';

export function GET(): Response {
  return markImage(48);
}
