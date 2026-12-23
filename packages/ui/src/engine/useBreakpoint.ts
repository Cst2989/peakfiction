'use client';
import { useEffect, useState } from 'react';
import { BREAKPOINTS } from './types';
import type { ActiveBreakpoint } from './types';

const read = (): ActiveBreakpoint =>
  window.matchMedia(`(min-width: ${BREAKPOINTS.lg}px)`).matches ? 'lg'
    : window.matchMedia(`(min-width: ${BREAKPOINTS.md}px)`).matches ? 'md' : 'base';

/**
 * Web: returns null on the server and on first render, then the real breakpoint.
 * Use `media` styles for anything visual; use this only when structure differs.
 */
export function useBreakpoint(): ActiveBreakpoint | null {
  const [bp, setBp] = useState<ActiveBreakpoint | null>(null);
  useEffect(() => {
    const update = () => setBp(read());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return bp;
}
