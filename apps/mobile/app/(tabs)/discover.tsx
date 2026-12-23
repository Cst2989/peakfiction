import { DiscoverScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  return <DiscoverScreen topInset={useTopInset()} />;
}
