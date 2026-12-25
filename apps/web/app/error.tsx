'use client';

import { ErrorPanel, Page } from '@peakfiction/ui';

/** Shown when a page itself breaks, rather than one part of it. */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return (
    <Page testID="screen-error">
      <ErrorPanel message="It is on our side, not yours. Try again, and if it keeps happening, come back in a few minutes." onRetry={reset} testID="page-error" />
    </Page>
  );
}
