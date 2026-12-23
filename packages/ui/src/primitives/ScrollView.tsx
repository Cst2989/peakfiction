import { classNameOf } from '../engine/useStyles';
import type { ScrollViewProps } from './types';

/** Web: a box that scrolls. `style` applies to the content. */
export function ScrollView({ style, dynamic, children, testID, horizontal }: ScrollViewProps) {
  return (
    <div className={horizontal ? 'pf-box pf-scroll-x' : 'pf-box pf-scroll'} data-testid={testID}>
      <div className={classNameOf('pf-box', style)} style={dynamic}>{children}</div>
    </div>
  );
}
