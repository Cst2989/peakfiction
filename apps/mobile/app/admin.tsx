import { AdminScreen } from '@peakfiction/ui';
import { useTopInset } from '../useTopInset';

export default function Screen() {
  return <AdminScreen topInset={useTopInset()} />;
}
