'use client';
import { useEffect, useState } from 'react';
import { ConnectScreen } from '@peakfiction/ui';

/** Where an assistant sends a person to approve it. The request is in the address; nothing is granted by opening it. */
export default function Page() {
  // The address is only known in the browser.
  const [query, setQuery] = useState<string | null>(null);
  useEffect(() => setQuery(window.location.search.slice(1)), []);
  if (query === null) return null;
  return (
    <ConnectScreen
      query={query}
      onSignIn={(handle) => window.location.assign(`/api/oauth/login?handle=${encodeURIComponent(handle)}&next=${encodeURIComponent(`/connect?${query}`)}`)}
      onDone={(redirect) => window.location.assign(redirect)}
    />
  );
}
