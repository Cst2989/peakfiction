'use client';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

export type PeekLayerProps = {
  /** Which links get a card: the start of their address, such as "/title/". */
  prefix: string;
  /** Draws the card for the link the pointer rests on. `rest` is the address after the prefix. */
  children: (rest: string) => ReactNode;
};
type At = { rest: string; left: number; top: number | null; bottom: number | null };

const WIDTH = 340;
const GAP = 8;
/** About as tall as a card gets: a two-line name, a second name and seven lines of text. */
const TALLEST = 260;
/** How long the pointer must rest before the card opens, so sweeping across a list opens nothing. */
const REST_MS = 400;

/**
 * Web: watches the whole page for the pointer (or keyboard focus) resting on a link of one kind,
 * and holds a card beside the row that link is in. One layer serves every screen, so no list
 * has to know about it. The card never takes the pointer, so it cannot get in the way of a click.
 */
export function PeekLayer({ prefix, children }: PeekLayerProps) {
  const [at, setAt] = useState<At | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const current = useRef<Element | null>(null);
  const shown = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia('(hover: hover)').matches) return undefined;
    const close = () => {
      if (timer.current) clearTimeout(timer.current);
      current.current = null;
      shown.current = false;
      setAt(null);
    };
    // A scroll moves the row away from an open card, so the card goes. A card still waiting to open is
    // left to open: it measures the row when it opens, and pages often scroll a little while settling.
    const onScroll = () => { if (shown.current) close(); };
    const onOver = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      // The row the pointer is in, and the link of our kind inside it. Outside a row, the link itself.
      const row = target.closest('li, [role="listitem"]');
      const link = (row?.querySelector(`a[href^="${prefix}"]`) ?? target.closest(`a[href^="${prefix}"]`)) as HTMLAnchorElement | null;
      const anchor = link ? row ?? link : null;
      if (anchor === current.current) return;
      close();
      if (!link || !anchor) return;
      current.current = anchor;
      const rest = (link.getAttribute('href') ?? '').slice(prefix.length);
      timer.current = setTimeout(() => {
        if (!anchor.isConnected) return;
        shown.current = true;
        const box = anchor.getBoundingClientRect();
        const roomy = (space: number) => space >= WIDTH + GAP * 2;
        // Beside the row, level with it, so the card covers neither the row nor its neighbours in the list:
        // to the right when there is room, otherwise to the left.
        if (roomy(window.innerWidth - box.right) || roomy(box.left)) {
          const left = roomy(window.innerWidth - box.right) ? box.right + GAP : box.left - GAP - WIDTH;
          // Near the foot of the window the card grows upward from the row's bottom edge instead.
          const low = window.innerHeight - box.top < TALLEST + GAP;
          setAt({ rest, left, top: low ? null : Math.max(GAP, box.top), bottom: low ? Math.max(GAP, window.innerHeight - box.bottom) : null });
          return;
        }
        // No room on either side (a narrow window): below the row, or above it near the foot.
        const left = Math.max(GAP, Math.min(box.left, window.innerWidth - WIDTH - GAP));
        const below = window.innerHeight - box.bottom > TALLEST;
        setAt({ rest, left, top: below ? box.bottom + GAP : null, bottom: below ? null : window.innerHeight - box.top + GAP });
      }, REST_MS);
    };
    document.addEventListener('mouseover', onOver);
    document.addEventListener('focusin', onOver);
    document.addEventListener('focusout', close);
    document.addEventListener('mouseleave', close);
    window.addEventListener('scroll', onScroll, true);
    document.addEventListener('click', close, true);
    return () => {
      close();
      document.removeEventListener('mouseover', onOver);
      document.removeEventListener('focusin', onOver);
      document.removeEventListener('focusout', close);
      document.removeEventListener('mouseleave', close);
      window.removeEventListener('scroll', onScroll, true);
      document.removeEventListener('click', close, true);
    };
  }, [prefix]);

  if (!at) return null;
  return (
    <div role="tooltip" style={{ position: 'fixed', left: at.left, top: at.top ?? undefined, bottom: at.bottom ?? undefined, width: WIDTH, maxWidth: `calc(100vw - ${GAP * 2}px)`, zIndex: 150, pointerEvents: 'none' }}>
      {children(at.rest)}
    </div>
  );
}
