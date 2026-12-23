import { Page, Skeleton } from '@peakfiction/ui';

/** Shown the instant the link is clicked, while the page itself is on its way. */
export default function Loading() {
  return <Page><Skeleton kind="rows" count={8} cover="sm" /></Page>;
}
