import { useLocalSearchParams, useRouter } from 'expo-router';
import { BrowseScreen } from '@peakfiction/ui';
import { useTopInset } from '../../../useTopInset';

export default function Screen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const router = useRouter();
  const topInset = useTopInset();
  return <BrowseScreen by="creator" value={name ?? ''} topInset={topInset} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
}
