import { AboutScreen } from '@peakfiction/ui';
import { useTopInset } from '../useTopInset';

export default function Screen() {
  return <AboutScreen topInset={useTopInset()} />;
}
