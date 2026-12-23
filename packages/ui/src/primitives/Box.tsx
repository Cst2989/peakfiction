import { classNameOf } from '../engine/useStyles';
import { a11yWeb } from './a11y';
import type { BoxProps } from './types';

export function Box({ style, dynamic, children, as: Tag = 'div', ...a11y }: BoxProps) {
  return (
    <Tag className={classNameOf('pf-box', style)} style={dynamic} {...a11yWeb(a11y, Tag === 'nav' || Tag === 'main')}>
      {children}
    </Tag>
  );
}
