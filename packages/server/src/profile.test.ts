import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchProfile, parseProfile } from './profile';

test('reads a profile and refuses anything that is not a plain https picture link', () => {
  assert.deepEqual(parseProfile({ handle: 'frieren.example', displayName: ' Frieren ', avatar: 'https://cdn.example/a.jpg' }), { handle: 'frieren.example', displayName: 'Frieren', avatarUrl: 'https://cdn.example/a.jpg' });
  assert.equal(parseProfile({ avatar: 'javascript:alert(1)' })?.avatarUrl, null);
  assert.equal(parseProfile({ avatar: 'http://plain.example/a.jpg' })?.avatarUrl, null);
  assert.equal(parseProfile({ avatar: 'https://x.example/a.jpg" onerror="x' })?.avatarUrl, null);
  assert.equal(parseProfile('nope'), null);
});

test('a failed or slow lookup is null, not an error', async () => {
  assert.equal(await fetchProfile('did:plc:abc', () => Promise.reject(new Error('offline'))), null);
  assert.equal(await fetchProfile('did:plc:abc', () => Promise.resolve(new Response('no', { status: 400 }))), null);
});
