import { Page, TitleSkeleton } from '@peakfiction/ui';

/** Shown the instant a title is clicked, while the page itself is on its way. */
export default function Loading() {
  return <Page testID="screen-title"><TitleSkeleton /></Page>;
}
