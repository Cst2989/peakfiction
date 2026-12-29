import { useLocalSearchParams } from 'expo-router';
import { BrowseScreen } from '@peakfiction/ui';
import { useTopInset } from '../../../useTopInset';

export default function Screen() {
  const { name } = useLocalSearchParams<{ name: string }>();
  const topInset = useTopInset();
  return <BrowseScreen by="creator" value={name ?? ''} topInset={topInset} />;
}
