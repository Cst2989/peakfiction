'use client';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { VirtualItem } from '@tanstack/react-virtual';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

export type FeedListProps<T> = {
  items: readonly T[];
  keyOf: (item: T) => string;
  render: (item: T, index: number) => ReactNode;
  /** A fair guess at one row's height in px, used until the row has been measured. */
  estimate: number;
  /** Called when the reader nears the end of what is loaded. */
  onEnd: () => void;
  /** Called when the reader leaves or returns to the top of the page. */
  onAtTop?: (atTop: boolean) => void;
  /** Names this feed. Where the reader was in it is remembered under this name while they are elsewhere. */
  restoreKey: string;
  label: string;
  testID?: string;
};

type Kept = { offset: number; sizes: VirtualItem[] };
const kept = new Map<string, Kept>();

/**
 * Web: a long list that only draws the rows on screen, inside the page's own scrolling
 * frame. However far the reader scrolls, the page holds a couple of dozen rows. Leaving
 * and coming back puts the reader where they were, with the row heights already known.
 */
export function FeedList<T>({ items, keyOf, render, estimate, onEnd, onAtTop, restoreKey, label, testID }: FeedListProps<T>) {
  const listRef = useRef<HTMLDivElement>(null);
  const [scroller, setScroller] = useState<HTMLElement | null>(null);
  // How far down the scrolling frame the list starts.
  const [margin, setMargin] = useState(0);
  const saved = useRef(kept.get(restoreKey));
  const offset = useRef(0);

  useLayoutEffect(() => {
    const list = listRef.current;
    const frame = list?.closest<HTMLElement>('.pf-scroll') ?? null;
    if (frame !== scroller) setScroller(frame);
    if (!list || !frame) return;
    const top = Math.round(list.getBoundingClientRect().top - frame.getBoundingClientRect().top + frame.scrollTop);
    if (top !== margin) setMargin(top);
  });

  const rows = useVirtualizer({
    count: items.length,
    getScrollElement: () => scroller,
    estimateSize: () => estimate,
    overscan: 6,
    scrollMargin: margin,
    getItemKey: (index) => {
      const item = items[index];
      return item === undefined ? index : keyOf(item);
    },
    initialMeasurementsCache: saved.current?.sizes,
  });

  // Back where the reader was, once the rows are there to scroll to.
  const restored = useRef(false);
  const ready = scroller !== null && items.length > 0;
  useLayoutEffect(() => {
    if (!ready || restored.current || !scroller) return;
    restored.current = true;
    if (saved.current && saved.current.offset > 0) scroller.scrollTop = saved.current.offset;
  }, [ready, scroller]);

  const latest = useRef({ onAtTop, rows });
  latest.current = { onAtTop, rows };
  useEffect(() => {
    if (!scroller) return;
    let atTop: boolean | null = null;
    const read = () => {
      offset.current = scroller.scrollTop;
      const now = scroller.scrollTop < 40;
      if (now !== atTop) {
        atTop = now;
        latest.current.onAtTop?.(now);
      }
    };
    read();
    scroller.addEventListener('scroll', read, { passive: true });
    return () => {
      scroller.removeEventListener('scroll', read);
      kept.set(restoreKey, { offset: offset.current, sizes: latest.current.rows.measurementsCache });
    };
  }, [scroller, restoreKey]);

  const shown = rows.getVirtualItems();
  const lastShown = shown[shown.length - 1]?.index ?? -1;
  const reachedEnd = items.length > 0 && lastShown >= items.length - 5;
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    if (reachedEnd) end.current();
  }, [reachedEnd, items.length]);

  return (
    <div ref={listRef} role="list" aria-label={label} data-testid={testID} style={{ position: 'relative', height: rows.getTotalSize() }}>
      {shown.map((row) => {
        const item = items[row.index];
        return item === undefined ? null : (
          <div key={row.key} data-index={row.index} ref={rows.measureElement} role="presentation" style={{ position: 'absolute', top: 0, left: 0, width: '100%', transform: `translateY(${row.start - margin}px)` }}>
            {render(item, row.index)}
          </div>
        );
      })}
    </div>
  );
}
