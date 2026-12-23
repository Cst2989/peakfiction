'use client';
import { classNameOf } from '../engine/useStyles';
import { a11yWeb } from './a11y';
import { useLinkConfig } from './LinkProvider';
import type { PressableProps } from './types';

/** Web: a real <button>, or a real link when given href. Interaction states are CSS pseudo-classes. */
export function Pressable({ style, children, onPress, href, disabled, ...a11y }: PressableProps) {
  const { component: Link } = useLinkConfig();
  const className = classNameOf('pf-box pf-pressable', style);
  if (href !== undefined && !disabled) {
    const props = { href, className, onClick: onPress, ...a11yWeb(a11y, true) };
    return Link ? <Link {...props}>{children}</Link> : <a {...props}>{children}</a>;
  }
  return (
    <button type="button" className={className} onClick={onPress} disabled={disabled} {...a11yWeb(a11y, true)}>
      {children}
    </button>
  );
}
