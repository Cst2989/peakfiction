import { MoreScreen } from '@peakfiction/ui';

export default async function Page({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  // Shown as text only. It comes from the address bar, so it is never trusted as markup.
  return <MoreScreen error={typeof error === 'string' ? error.slice(0, 200) : undefined} />;
}
