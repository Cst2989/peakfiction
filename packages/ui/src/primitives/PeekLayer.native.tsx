import type { ReactNode } from 'react';

export type PeekLayerProps = { prefix: string; children: (rest: string) => ReactNode };

/** Native: there is no pointer to rest on a row, so there is no card. */
export function PeekLayer(_props: PeekLayerProps) {
  return null;
}
