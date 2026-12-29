import { useLocalSearchParams } from 'expo-router';
import { ProfileScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const topInset = useTopInset();
  return <ProfileScreen handle={handle ?? ''} topInset={topInset} />;
}
