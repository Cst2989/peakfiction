import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isUsageEvent, isUsageSpan, sourceWord, usageDetail } from './usage';
import { isAdmin, loadConfig } from './config';

test('a usage detail can only be short plain words', () => {
  assert.equal(usageDetail('AniList'), 'anilist');
  assert.equal(usageDetail('someone@example.com'), 'someoneexamplecom');
  assert.equal(usageDetail('did:plc:abc <script>'), 'did:plc:abc script');
  assert.equal(usageDetail('x'.repeat(100)).length, 40);
  assert.equal(usageDetail(42), '');
});

test('only named events and spans are accepted', () => {
  assert.equal(isUsageEvent('share'), true);
  assert.equal(isUsageEvent('drop table'), false);
  assert.equal(isUsageSpan('quarter'), true);
  assert.equal(isUsageSpan('year'), false);
});

test('nobody is an admin unless named, and a signed-out reader never is', () => {
  const none = loadConfig({ PUBLIC_URL: 'https://example.test' });
  assert.equal(isAdmin(none, 'did:plc:abc'), false);
  assert.equal(isAdmin(none, null), false);
  const one = loadConfig({ PUBLIC_URL: 'https://example.test', ADMIN_DIDS: ' did:plc:abc , not-a-did' });
  assert.deepEqual(one.adminDids, ['did:plc:abc']);
  assert.equal(isAdmin(one, 'did:plc:abc'), true);
  assert.equal(isAdmin(one, 'did:plc:other'), false);
});

test('where someone came from is kept as one short plain word, never an address', () => {
  assert.equal(sourceWord('Reddit'), 'reddit');
  assert.equal(sourceWord('www.bsky.app'), 'bsky.app');
  assert.equal(sourceWord('https://example.com/a?b=someone@mail.com'), 'httpsexample.comabsomeonemail.com');
  assert.equal(sourceWord(''), null);
  assert.equal(sourceWord(null), null);
  assert.equal((sourceWord('x'.repeat(90)) ?? '').length, 40);
});
