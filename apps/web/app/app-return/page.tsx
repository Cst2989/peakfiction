import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isAllowedAppRedirect } from '@peakfiction/server';
import { Button, EmptyState, Page } from '@peakfiction/ui';
import { app } from '../../lib/server';
import { AutoReturn } from './AutoReturn';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Back to the app · Peak Fiction', robots: { index: false, follow: false } };

/**
 * The last step of signing in from the phone app. The browser sheet lands here and is handed
 * back to the app, which normally happens by itself. Android's browser can refuse to open an
 * app when no tap led to it, and then the button is what takes the person back.
 */
export default async function AppReturn({ searchParams }: { searchParams: Promise<{ to?: string | string[] }> }) {
  const { to } = await searchParams;
  // Only the app's own addresses: this page must never send anyone anywhere else.
  if (typeof to !== 'string' || !isAllowedAppRedirect(app().config, to)) notFound();
  let failed = false;
  try {
    failed = new URL(to).searchParams.has('error');
  } catch {
    notFound();
  }
  return (
    <Page testID="screen-app-return">
      <AutoReturn to={to} />
      <EmptyState
        testID="app-return"
        title={failed ? 'Sign-in did not finish' : 'You are signed in'}
        body={failed ? 'Nothing was saved. Go back to the app and try again.' : 'Go back to the app to carry on. If it did not open by itself, use the button.'}
        actions={<Button size="sm" href={to} testID="app-return-open">Back to Peak Fiction</Button>}
      />
    </Page>
  );
}
