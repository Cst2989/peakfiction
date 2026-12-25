'use client';
import { useEffect, useRef } from 'react';
import { classNameOf } from '../engine/useStyles';
import type { OverlayProps } from './types';

/**
 * Web: covers the whole window, above everything. Escape or a press outside the content closes it,
 * the page behind stops scrolling, and focus goes in on opening and back where it was on closing.
 */
export function Overlay({ open, onClose, style, children, label, testID }: OverlayProps) {
  const root = useRef<HTMLDivElement>(null);
  // Kept in a ref: the caller hands a new function on every render, and re-running the effect for it
  // would pull focus out of whatever is being typed into.
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const scroll = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    root.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
      // Keep Tab inside while it is open.
      if (event.key !== 'Tab' || !root.current) return;
      const stops = [...root.current.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input, textarea, [tabindex]:not([tabindex="-1"])')];
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || document.activeElement === root.current)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = scroll;
      before?.focus();
    };
  }, [open]);
  if (!open) return null;
  return (
    <div
      ref={root}
      className={classNameOf('pf-box', style)}
      style={{ position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto' }}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      data-testid={testID}
      onMouseDown={(event) => { if (event.target === event.currentTarget) close.current(); }}
    >
      {children}
    </div>
  );
}
