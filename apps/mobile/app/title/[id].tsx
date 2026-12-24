import { useLocalSearchParams, useRouter } from 'expo-router';
import { PlaceholderScreen, TitleScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const topInset = useTopInset();
  // A shared link carries the name after the number: /title/4242-chainsaw-man.
  const num = /^(\d{1,15})(?:-.*)?$/.exec(id ?? '')?.[1];
  if (!num) return <PlaceholderScreen id="missing" title="Title not found" blurb="That link does not lead to a title." topInset={topInset} />;
  return <TitleScreen id={Number(num)} topInset={topInset} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
}
