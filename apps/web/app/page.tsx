import { HomeScreen } from '@peakfiction/ui';

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  // A sign-in that failed comes back here. Shown as text only: it comes from the address bar, so it is never trusted as markup.
  return <HomeScreen error={typeof error === 'string' ? error.slice(0, 200) : undefined} />;
}
