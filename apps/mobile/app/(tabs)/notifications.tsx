import { NotificationsScreen } from '@peakfiction/ui';
import { useTopInset } from '../../useTopInset';

export default function Screen() {
  return <NotificationsScreen topInset={useTopInset()} />;
}
