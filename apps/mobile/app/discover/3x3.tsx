import { useRouter } from 'expo-router';
import { GridScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  const router = useRouter();
  const topInset = useTopInset();
  return <GridScreen topInset={topInset} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
}
