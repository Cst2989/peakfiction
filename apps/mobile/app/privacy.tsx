import { LegalScreen } from '@peakfiction/ui';
import { useTopInset } from '../useTopInset';

export default function Screen() {
  return <LegalScreen kind="privacy" topInset={useTopInset()} />;
}
