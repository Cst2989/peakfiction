import { SearchScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  return <SearchScreen topInset={useTopInset()} />;
}
