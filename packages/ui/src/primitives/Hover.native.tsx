import type { ReactNode } from 'react';
import { Box } from './Box';
import type { BoxProps } from './types';

export type HoverProps = { style?: BoxProps['style']; as?: 'div' | 'li'; onChange: (inside: boolean) => void; children: ReactNode; testID?: string };

/** Native: there is no pointer to hover with, so this is a plain box. Offer a button for the same thing. */
export function Hover({ style, as, children, testID }: HoverProps) {
  return <Box style={style} as={as} testID={testID}>{children}</Box>;
}
