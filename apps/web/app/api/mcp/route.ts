import { MCP_PER_MINUTE, handleMcp, loadConfig, loadTagCounts } from '@peakfiction/server';
import { HttpError, cached, db, limit, track } from '../../../lib/server';

export const dynamic = 'force-dynamic';

const MAX_BODY = 100_000;

/**
 * The Model Context Protocol endpoint: an AI assistant such as Claude connects here to read the
 * catalog, a person's library and their recommendations. Read-only and public, like the data it reads.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    await limit(request, 'mcp', MCP_PER_MINUTE);
  } catch (error) {
    if (error instanceof HttpError) return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: error.message } }, { status: 429 });
    throw error;
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY) return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large' } }, { status: 413 });
  // Which tool an assistant asked for. Only the tool's name, from a short fixed set of plain words.
  try {
    const first: unknown = [JSON.parse(raw) as unknown].flat()[0];
    const msg = typeof first === 'object' && first !== null ? (first as Record<string, unknown>) : {};
    const args = typeof msg.params === 'object' && msg.params !== null ? (msg.params as Record<string, unknown>) : {};
    if (msg.method === 'tools/call' && typeof args.name === 'string') await track('agent_call', args.name);
  } catch {
    // Not JSON: the answer below says so.
  }
  const reply = await handleMcp({ db: db(), siteUrl: loadConfig().publicUrl, tagCounts: () => cached('tagcounts', 3600, () => loadTagCounts(db())) }, raw);
  return reply.body === null ? new Response(null, { status: reply.status }) : Response.json(reply.body, { status: reply.status });
}

// This server answers each request by itself and keeps no stream open.
const notHere = (): Response => new Response(null, { status: 405, headers: { allow: 'POST' } });
export const GET = notHere;
export const DELETE = notHere;
