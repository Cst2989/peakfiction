import { MoreScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  return <MoreScreen topInset={useTopInset()} />;
}
