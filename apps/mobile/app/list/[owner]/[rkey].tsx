import { useLocalSearchParams } from 'expo-router';
import { ListScreen } from '@peakfiction/ui';
import { useTopInset } from '../../../useTopInset';

export default function Screen() {
  const { owner, rkey } = useLocalSearchParams<{ owner: string; rkey: string }>();
  const topInset = useTopInset();
  return <ListScreen owner={owner ?? ''} rkey={rkey ?? ''} topInset={topInset} />;
}
