import { useLocalSearchParams } from 'expo-router';
import { LibraryScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  const { status } = useLocalSearchParams<{ status?: string }>();
  return <LibraryScreen topInset={useTopInset()} status={status} />;
}
