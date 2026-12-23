import { useLocalSearchParams, useRouter } from 'expo-router';
import { ListScreen } from '@peakfiction/ui';
import { useTopInset } from '../../../useTopInset';

export default function Screen() {
  const { owner, rkey } = useLocalSearchParams<{ owner: string; rkey: string }>();
  const router = useRouter();
  const topInset = useTopInset();
  return <ListScreen owner={owner ?? ''} rkey={rkey ?? ''} topInset={topInset} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
}
