import { LibraryScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  return <LibraryScreen topInset={useTopInset()} />;
}
