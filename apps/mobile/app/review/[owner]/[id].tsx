import { useLocalSearchParams } from 'expo-router';
import { ReviewScreen } from '@peakfiction/ui';
import { useTopInset } from '../../../useTopInset';

export default function Screen() {
  const { owner, id } = useLocalSearchParams<{ owner: string; id: string }>();
  const topInset = useTopInset();
  return <ReviewScreen owner={owner ?? ''} id={Number(id)} topInset={topInset} />;
}
