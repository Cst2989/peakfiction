// Web: receives what the Peak Fiction browser extension hands to the page.
// The extension answers a "ready" note from the page; both sides only talk within this window and this origin.

/** Asks the extension for data of one kind and calls back when it arrives. Returns a function that stops listening. */
export function listenForExtension(kind: string, onData: (data: unknown) => void): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const onMessage = (event: MessageEvent) => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const m: unknown = event.data;
    if (typeof m !== 'object' || m === null) return;
    const f = m as Record<string, unknown>;
    if (f.source === 'peakfiction-extension' && f.kind === kind) onData(f.data);
  };
  window.addEventListener('message', onMessage);
  // The extension's script may load after the page: ask a few times.
  const ask = () => window.postMessage({ source: 'peakfiction', kind: 'ready', want: kind }, window.location.origin);
  ask();
  const again = window.setInterval(ask, 700);
  const stop = window.setTimeout(() => window.clearInterval(again), 6000);
  return () => { window.removeEventListener('message', onMessage); window.clearInterval(again); window.clearTimeout(stop); };
}
