import { HomeScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  return <HomeScreen topInset={useTopInset()} />;
}
