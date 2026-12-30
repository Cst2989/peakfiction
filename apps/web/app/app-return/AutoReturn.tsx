'use client';
import { useEffect } from 'react';

/** Tries to hand the browser sheet back to the app without a tap. Where the browser blocks that, the page's button does it. */
export function AutoReturn({ to }: { to: string }) {
  useEffect(() => {
    window.location.replace(to);
  }, [to]);
  return null;
}
