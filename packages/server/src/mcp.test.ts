import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Db } from '@peakfiction/catalog';
import { handleMcp } from './mcp';

// These tests never reach the database: they cover the protocol and the checks made before any query.
const deps = { db: {} as Db, siteUrl: 'https://example.test' };
const call = async (msg: unknown) => handleMcp(deps, JSON.stringify(msg));
const result = (r: { body: unknown }) => (r.body as { result: Record<string, unknown> }).result;

test('initialize agrees on a version and names the server', async () => {
  const r = await call({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
  assert.equal(r.status, 200);
  assert.equal(result(r).protocolVersion, '2025-03-26');
  assert.deepEqual(result(r).capabilities, { tools: { listChanged: false } });
  const newer = await call({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '2099-01-01' } });
  assert.equal(result(newer).protocolVersion, '2025-06-18');
});

test('a notification gets no body', async () => {
  assert.deepEqual(await call({ jsonrpc: '2.0', method: 'notifications/initialized' }), { status: 202, body: null });
});

test('every tool is listed as read-only with a schema', async () => {
  const tools = result(await call({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).tools as Array<{ name: string; inputSchema: { type: string }; annotations: { readOnlyHint: boolean } }>;
  assert.deepEqual(tools.map((t) => t.name), ['search_titles', 'get_title', 'get_library', 'get_recommendations']);
  for (const t of tools) { assert.equal(t.inputSchema.type, 'object'); assert.equal(t.annotations.readOnlyHint, true); }
});

test('wrong input comes back as words the assistant can act on, not a crash', async () => {
  const r = result(await call({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'search_titles', arguments: { query: 'a' } } }));
  assert.equal(r.isError, true);
  assert.match((r.content as Array<{ text: string }>)[0]!.text, /at least 2 characters/);
  const bad = result(await call({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'get_title', arguments: { id: 'x' } } }));
  assert.equal(bad.isError, true);
});

test('unknown methods, unknown tools and broken JSON are protocol errors', async () => {
  assert.equal(((await call({ jsonrpc: '2.0', id: 1, method: 'nope' })).body as { error: { code: number } }).error.code, -32601);
  assert.equal(((await call({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'nope' } })).body as { error: { code: number } }).error.code, -32602);
  assert.equal((await handleMcp(deps, '{')).status, 400);
});
