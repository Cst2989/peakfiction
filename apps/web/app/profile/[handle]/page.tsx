import { ProfileScreen } from '@peakfiction/ui';

export default async function Page({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  return <ProfileScreen handle={decodeURIComponent(handle)} />;
}
