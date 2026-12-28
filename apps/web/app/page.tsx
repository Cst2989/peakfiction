import { cookies } from 'next/headers';
import { listShowcase } from '@peakfiction/server';
import type { Showcase } from '@peakfiction/server';
import { HomeScreen } from '@peakfiction/ui';
import { SESSION_COOKIE, cached, db } from '../lib/server';

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  // Someone without a session sees the welcome page: its covers come with the page, so they are there on first paint.
  // The page still works without them, so a failure here is not an error.
  const guest = !(await cookies()).has(SESSION_COOKIE);
  const showcase: Showcase | null = guest ? await cached('showcase:v2', 86400, () => listShowcase(db())).catch(() => null) : null;
  // A sign-in that failed comes back here. Shown as text only: it comes from the address bar, so it is never trusted as markup.
  return <HomeScreen error={typeof error === 'string' ? error.slice(0, 200) : undefined} showcase={showcase} />;
}
