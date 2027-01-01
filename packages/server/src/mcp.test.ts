import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Db } from '@peakfiction/catalog';
import { handleMcp } from './mcp';
import type { McpCaller, McpDeps } from './mcp';

// These tests never reach the database: they cover the protocol and the checks made before any query.
const member: McpCaller = { did: 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa', handle: 'alice.test', scope: ['read', 'write'], admin: false };
const deps: McpDeps = { db: {} as Db, siteUrl: 'https://example.test', caller: member };
const call = async (msg: unknown, caller: McpCaller = member) => handleMcp({ ...deps, caller }, JSON.stringify(msg));
const names = async (caller: McpCaller) => (result(await call({ jsonrpc: '2.0', id: 1, method: 'tools/list' }, caller)).tools as Array<{ name: string }>).map((t) => t.name);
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

test('every tool is listed with a schema, and only the ones that write say so', async () => {
  const tools = result(await call({ jsonrpc: '2.0', id: 1, method: 'tools/list' })).tools as Array<{ name: string; inputSchema: { type: string }; annotations: { readOnlyHint: boolean; destructiveHint: boolean } }>;
  assert.deepEqual(tools.map((t) => t.name), ['search_titles', 'get_title', 'browse_titles', 'get_stats', 'get_library', 'get_recommendations', 'get_lists', 'get_list', 'create_list', 'update_list', 'delete_list', 'suggest_from_3x3']);
  for (const t of tools) assert.equal(t.inputSchema.type, 'object');
  assert.deepEqual(tools.filter((t) => !t.annotations.readOnlyHint).map((t) => t.name), ['create_list', 'update_list', 'delete_list']);
  assert.deepEqual(tools.filter((t) => t.annotations.destructiveHint).map((t) => t.name), ['delete_list']);
});

test('the admin report does not exist for a member, and the writing tools do not exist without the write permission', async () => {
  assert.equal((await names(member)).includes('get_admin_report'), false);
  assert.equal((await names({ ...member, admin: true })).includes('get_admin_report'), true);
  const readOnly = await names({ ...member, scope: ['read'] });
  for (const name of ['create_list', 'update_list', 'delete_list']) assert.equal(readOnly.includes(name), false);
  // Calling them anyway is the same as calling a tool that was never there.
  const asMember = await call({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'get_admin_report', arguments: {} } });
  assert.equal((asMember.body as { error: { code: number } }).error.code, -32602);
  const noWrite = await call({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'delete_list', arguments: { list: '3kabcdefghijk' } } }, { ...member, scope: ['read'] });
  assert.equal((noWrite.body as { error: { code: number } }).error.code, -32602);
});

test('the assistant is told who it is connected as', async () => {
  const r = await call({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} });
  assert.match(String(result(r).instructions), /connected as alice\.test/);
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
