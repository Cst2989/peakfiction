import { useLocalSearchParams, useRouter } from 'expo-router';
import { ReviewScreen } from '@peakfiction/ui';
import { useTopInset } from '../../../useTopInset';

export default function Screen() {
  const { owner, id } = useLocalSearchParams<{ owner: string; id: string }>();
  const router = useRouter();
  const topInset = useTopInset();
  return <ReviewScreen owner={owner ?? ''} id={Number(id)} topInset={topInset} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />;
}
