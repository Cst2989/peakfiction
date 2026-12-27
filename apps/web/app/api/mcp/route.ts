import { MCP_PER_MINUTE, handleMcp, loadConfig, loadTagCounts } from '@peakfiction/server';
import { HttpError, cached, db, limit } from '../../../lib/server';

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
  const reply = await handleMcp({ db: db(), siteUrl: loadConfig().publicUrl, tagCounts: () => cached('tagcounts', 3600, () => loadTagCounts(db())) }, raw);
  return reply.body === null ? new Response(null, { status: reply.status }) : Response.json(reply.body, { status: reply.status });
}

// This server answers each request by itself and keeps no stream open.
const notHere = (): Response => new Response(null, { status: 405, headers: { allow: 'POST' } });
export const GET = notHere;
export const DELETE = notHere;
