import { GridScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  const topInset = useTopInset();
  return <GridScreen topInset={topInset} />;
}
