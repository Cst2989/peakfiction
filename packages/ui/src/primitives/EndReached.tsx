'use client';
import { useEffect, useRef } from 'react';
import type { EndReachedProps } from './types';

/** Web: an invisible marker. Calls onReach when it scrolls into view, or close to it. */
export function EndReached({ onReach, testID }: EndReachedProps) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef(onReach);
  latest.current = onReach;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const seen = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) latest.current(); }, { rootMargin: '600px 0px' });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return <div ref={ref} aria-hidden data-testid={testID} style={{ height: 1 }} />;
}
