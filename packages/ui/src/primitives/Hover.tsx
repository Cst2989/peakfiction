import type { ReactNode } from 'react';
import { classNameOf } from '../engine/useStyles';
import type { BoxProps } from './types';

export type HoverProps = { style?: BoxProps['style']; as?: 'div' | 'li'; /** Called with true when the pointer or keyboard focus arrives, false when it leaves. */ onChange: (inside: boolean) => void; children: ReactNode; testID?: string };

/** Web: a box that says when the pointer or the keyboard focus is inside it. */
export function Hover({ style, as: Tag = 'div', onChange, children, testID }: HoverProps) {
  return (
    <Tag
      className={classNameOf('pf-box', style)}
      data-testid={testID}
      onMouseEnter={() => onChange(true)}
      onMouseLeave={() => onChange(false)}
      onFocus={() => onChange(true)}
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onChange(false); }}
    >
      {children}
    </Tag>
  );
}
