import { CrunchyrollScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  return <CrunchyrollScreen topInset={useTopInset()} />;
}
