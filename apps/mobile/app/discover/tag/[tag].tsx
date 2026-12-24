import { useLocalSearchParams, useRouter } from 'expo-router';
import { BrowseScreen } from '@peakfiction/ui';
import { useTopInset } from '../../../useTopInset';

export default function Screen() {
  const { tag } = useLocalSearchParams<{ tag: string }>();
  const router = useRouter();
  const topInset = useTopInset();
  return <BrowseScreen by="tag" value={tag ?? ''} topInset={topInset} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
}
