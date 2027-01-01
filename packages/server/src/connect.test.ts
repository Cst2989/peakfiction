import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agentServerMetadata, isKnownReturn, isRedirectUri, parseScope, redirectAllowed } from './connect';

test('an approval may only return to https, or to the person\'s own machine', () => {
  assert.equal(isRedirectUri('https://claude.ai/api/mcp/auth_callback'), true);
  assert.equal(isRedirectUri('http://localhost:53122/callback'), true);
  assert.equal(isRedirectUri('http://127.0.0.1:8000/cb'), true);
  for (const bad of ['http://evil.example/cb', 'javascript:alert(1)', 'https://user:pw@site.example/', 'https://site.example/cb#frag', 'myapp://cb', '', 5, null]) assert.equal(isRedirectUri(bad), false);
});

test('the return address must be one the assistant registered, exactly', () => {
  const registered = ['https://claude.ai/api/mcp/auth_callback', 'http://localhost:1234/callback'];
  assert.equal(redirectAllowed(registered, 'https://claude.ai/api/mcp/auth_callback'), true);
  assert.equal(redirectAllowed(registered, 'https://claude.ai/api/mcp/auth_callback?x=1'), false);
  assert.equal(redirectAllowed(registered, 'https://claude.ai.evil.example/api/mcp/auth_callback'), false);
  assert.equal(redirectAllowed(registered, 'https://evil.example/api/mcp/auth_callback'), false);
  // On the person's own machine the port changes from run to run; nothing else may.
  assert.equal(redirectAllowed(registered, 'http://localhost:9999/callback'), true);
  assert.equal(redirectAllowed(registered, 'http://localhost:9999/other'), false);
  assert.equal(redirectAllowed(registered, 'http://127.0.0.1:9999/callback'), false);
  assert.equal(redirectAllowed(['https://claude.ai/cb'], 'http://localhost:9999/cb'), false);
});

test('unknown scopes are dropped, and asking for nothing we know means everything', () => {
  assert.deepEqual(parseScope('read'), ['read']);
  assert.deepEqual(parseScope('write read admin'), ['read', 'write']);
  assert.deepEqual(parseScope(''), ['read', 'write']);
  assert.deepEqual(parseScope('openid profile'), ['read', 'write']);
});

test('the sign-in description requires PKCE and hands out no client secrets', () => {
  const m = agentServerMetadata('https://example.test');
  assert.deepEqual(m.code_challenge_methods_supported, ['S256']);
  assert.deepEqual(m.token_endpoint_auth_methods_supported, ['none']);
  assert.equal(m.authorization_endpoint, 'https://example.test/connect');
});

test('only Claude\'s own site and the person\'s own machine count as known places to return to', () => {
  assert.equal(isKnownReturn('https://claude.ai/api/mcp/auth_callback'), true);
  assert.equal(isKnownReturn('http://localhost:4000/callback'), true);
  for (const other of ['https://claude.ai.evil.example/cb', 'https://evil.example/claude.ai', 'http://claude.ai/cb', 'https://xn--claude-x.ai/cb', 'https://claude.ai.co/cb', 'not a link']) assert.equal(isKnownReturn(other), false, other);
});
