'use client';
import type { FloatingProps } from './types';

/** Web: holds its children over the page near the bottom, clear of the phone tab bar. Presses pass through around them. */
export function Floating({ children }: FloatingProps) {
  return (
    <div style={{ position: 'fixed', left: 0, right: 0, bottom: 'calc(env(safe-area-inset-bottom, 0px) + 88px)', zIndex: 200, display: 'flex', justifyContent: 'center', padding: '0 16px', pointerEvents: 'none' }}>
      {children}
    </div>
  );
}
