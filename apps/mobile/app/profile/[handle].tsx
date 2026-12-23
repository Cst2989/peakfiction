import { useLocalSearchParams, useRouter } from 'expo-router';
import { ProfileScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const router = useRouter();
  const topInset = useTopInset();
  return <ProfileScreen handle={handle ?? ''} topInset={topInset} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
}
