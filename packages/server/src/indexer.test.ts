import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseJetstreamEvent } from './indexer';

const record = {
  $type: 'app.peakfiction.entry',
  subject: { key: 'aod:myanimelist:52991', media: 'anime', title: 'Sousou no Frieren' },
  status: 'completed', progress: 28, score: 10,
  createdAt: '2026-12-21T10:00:00.000Z', updatedAt: '2026-12-21T10:00:00.000Z',
};
const event = (commit: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ did: 'did:plc:abc123', time_us: 1766311200000000, kind: 'commit', commit: { rev: '3l', collection: 'app.peakfiction.entry', rkey: 'aod:myanimelist:52991', ...commit }, ...extra });

test('creates, updates and deletes of entries are read', () => {
  const put = parseJetstreamEvent(event({ operation: 'create', record, cid: 'bafy123' }));
  assert.equal(put?.kind, 'put');
  assert.equal(put?.did, 'did:plc:abc123');
  assert.equal(put?.kind === 'put' ? put.record.score : null, 10);
  assert.equal(parseJetstreamEvent(event({ operation: 'update', record }))?.kind, 'put');
  assert.deepEqual(parseJetstreamEvent(event({ operation: 'delete' })), { kind: 'delete', did: 'did:plc:abc123', rkey: 'aod:myanimelist:52991', timeUs: 1766311200000000 });
});

test('everything else on the stream is ignored, including records that fail the lexicon', () => {
  const ignored = [
    'not json',
    '{"kind":"identity","did":"did:plc:abc123","time_us":1}',
    event({ operation: 'create', record, collection: 'app.bsky.feed.post' }),
    event({ operation: 'create', record: { ...record, score: 99 } }),
    event({ operation: 'create', record: { ...record, status: 'obsessed' } }),
    event({ operation: 'create', record: 'hello' }),
    event({ operation: 'create', record, rkey: '3kabcxyz' }),
    event({ operation: 'explode', record }),
    event({ operation: 'create', record }, { did: 'not-a-did' }),
    event({ operation: 'create', record }, { time_us: 'soon' }),
  ];
  for (const raw of ignored) assert.equal(parseJetstreamEvent(raw), null);
});
