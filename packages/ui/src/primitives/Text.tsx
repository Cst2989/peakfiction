import { classNameOf } from '../engine/useStyles';
import { a11yWeb } from './a11y';
import type { TextProps } from './types';

export function Text({ style, children, as: Tag = 'span', lang, numberOfLines, ...a11y }: TextProps) {
  const clamp = numberOfLines
    ? ({ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: numberOfLines, overflow: 'hidden' } as const)
    : undefined;
  return (
    <Tag className={classNameOf('pf-text', style)} lang={lang} style={clamp} {...a11yWeb(a11y)}>
      {children}
    </Tag>
  );
}
