import { notFound } from 'next/navigation';
import { TitleScreen } from '@peakfiction/ui';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d{1,15}$/.test(id)) notFound();
  return <TitleScreen id={Number(id)} />;
}
