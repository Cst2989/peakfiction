import { classNameOf } from '../engine/useStyles';
import type { PulseProps } from './types';

/** Web: a region that is still loading. Its children fade in and out; screen readers hear the label once. */
export function Pulse({ style, children, label = 'Loading', testID }: PulseProps) {
  return (
    <div className={classNameOf('pf-box pf-pulse', style)} role="status" aria-busy aria-label={label} data-testid={testID}>
      {children}
    </div>
  );
}
