// The network indexer. Run it next to the web app: pnpm --filter @peakfiction/server indexer
// It listens for app.peakfiction.entry records from anyone and keeps the index in step.
import { connect } from '@peakfiction/catalog';
import { applyIndexEvent, parseJetstreamEvent, readCursor, writeCursor } from '../src/indexer';
import { goneAccountOf, removeAccount } from '../src/moderation';

const ENDPOINT = process.env.JETSTREAM_URL || 'wss://jetstream2.us-east.bsky.network/subscribe';
const { db, close } = connect();
let lastSeen = await readCursor(db);
let lastSaved = lastSeen;
let stopping = false;
let attempt = 0;

function open(): void {
  const url = new URL(ENDPOINT);
  url.searchParams.set('wantedCollections', 'app.peakfiction.entry');
  url.searchParams.append('wantedCollections', 'app.peakfiction.list');
  url.searchParams.append('wantedCollections', 'app.peakfiction.goal');
  // Start a little before where we stopped: applying an event twice is harmless, missing one is not.
  if (lastSeen) url.searchParams.set('cursor', String(lastSeen - 5_000_000));
  const socket = new WebSocket(url);
  socket.addEventListener('open', () => {
    attempt = 0;
    console.log(`listening on ${url.host}${lastSeen ? ` from ${new Date(lastSeen / 1000).toISOString()}` : ''}`);
  });
  socket.addEventListener('message', (message) => {
    if (typeof message.data !== 'string') return;
    const gone = goneAccountOf(message.data);
    if (gone) {
      removeAccount(db, gone).catch((error: unknown) => console.error('could not remove account', error));
      return;
    }
    const event = parseJetstreamEvent(message.data);
    if (!event) return;
    applyIndexEvent(db, event).then(
      (indexed) => {
        lastSeen = Math.max(lastSeen ?? 0, event.timeUs);
        console.log(`${event.kind} ${event.did} ${event.rkey}${indexed ? '' : ' (not in catalog, skipped)'}`);
      },
      (error: unknown) => console.error('could not index event', error),
    );
  });
  socket.addEventListener('close', () => {
    if (stopping) return;
    const wait = Math.min(30_000, 1000 * 2 ** attempt++);
    console.log(`connection closed, trying again in ${Math.round(wait / 1000)}s`);
    setTimeout(open, wait);
  });
  socket.addEventListener('error', () => socket.close());
}

const saver = setInterval(() => {
  if (lastSeen && lastSeen !== lastSaved) {
    lastSaved = lastSeen;
    void writeCursor(db, lastSeen);
  }
}, 5000);

async function stop(): Promise<void> {
  stopping = true;
  clearInterval(saver);
  if (lastSeen) await writeCursor(db, lastSeen);
  await close();
  process.exit(0);
}
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());
open();
