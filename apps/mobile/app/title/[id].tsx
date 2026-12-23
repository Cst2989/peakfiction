import { useLocalSearchParams, useRouter } from 'expo-router';
import { PlaceholderScreen, TitleScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const topInset = useTopInset();
  if (!/^\d{1,15}$/.test(id ?? '')) return <PlaceholderScreen id="missing" title="Title not found" blurb="That link does not lead to a title." topInset={topInset} />;
  return <TitleScreen id={Number(id)} topInset={topInset} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
}
