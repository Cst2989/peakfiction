import { GalleryScreen } from '@peakfiction/ui';
import { useTopInset } from '../useTopInset';

export default function Screen() {
  return <GalleryScreen topInset={useTopInset()} />;
}
