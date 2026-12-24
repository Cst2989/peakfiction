import { LibraryScreen } from '@peakfiction/ui';

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <LibraryScreen status={status} />;
}
