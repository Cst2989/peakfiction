import { MCP_PER_MINUTE, TOOLS, agentCaller, aiSettings, claudeReranker, findPerson, handleMcp, isAdmin, isBlocked, loadConfig, loadTagCounts, recommendFromGrid, takeAiTurn, usageReport } from '@peakfiction/server';
import { HttpError, cached, db, limit, repoSession, track } from '../../../lib/server';
import { OPEN, preflight } from '../../../lib/connect';

export const dynamic = 'force-dynamic';

const MAX_BODY = 100_000;
const rpc = (body: unknown, status: number, extra: Record<string, string> = {}): Response => Response.json(body, { status, headers: { ...OPEN, ...extra } });

/**
 * The Model Context Protocol endpoint: an AI assistant such as Claude connects here to read the catalog,
 * libraries and lists, and to change the lists of the person who approved it. Every request needs the
 * token that person's approval gave the assistant; without one it is told where to sign in.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    await limit(request, 'mcp', MCP_PER_MINUTE);
  } catch (error) {
    if (error instanceof HttpError) return rpc({ jsonrpc: '2.0', id: null, error: { code: -32000, message: error.message } }, 429);
    throw error;
  }
  const config = loadConfig();
  const auth = request.headers.get('authorization');
  const found = auth?.startsWith('Bearer ') ? await agentCaller(db(), auth.slice(7).trim()) : null;
  // Someone kept out of the site is kept out here too.
  if (!found || (await isBlocked(db(), found.did))) {
    return rpc({ jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Sign in to Peak Fiction to use this connector.' } }, 401, { 'www-authenticate': `Bearer resource_metadata="${config.publicUrl}/.well-known/oauth-protected-resource"` });
  }
  const raw = await request.text();
  if (raw.length > MAX_BODY) return rpc({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large' } }, 413);
  // Which tool an assistant asked for. Only the tool's name, from a short fixed set of plain words.
  try {
    const first: unknown = [JSON.parse(raw) as unknown].flat()[0];
    const msg = typeof first === 'object' && first !== null ? (first as Record<string, unknown>) : {};
    const args = typeof msg.params === 'object' && msg.params !== null ? (msg.params as Record<string, unknown>) : {};
    // Only a real tool's name is counted, so nothing a caller makes up ends in the totals.
    if (msg.method === 'tools/call' && TOOLS.some((t) => t.name === args.name)) await track('agent_call', String(args.name), 1, found.did);
  } catch {
    // Not JSON: the answer below says so.
  }
  const did = found.did;
  const person = await cached(`mcp:person:${did}`, 300, () => findPerson(db(), did));
  const tagCounts = () => cached('tagcounts', 3600, () => loadTagCounts(db()));
  const reply = await handleMcp({
    db: db(),
    siteUrl: config.publicUrl,
    caller: { did, handle: person?.handle ?? null, scope: found.scope, admin: isAdmin(config, did) },
    tagCounts,
    repo: () => repoSession(did),
    // The same 3x3 the site gives, with the same daily allowance for the paid model.
    gridPick: async (media, titleIds, seen) => {
      const ai = aiSettings(process.env);
      const turn = ai.apiKey ? await takeAiTurn(db(), did, ai.limit) : { allowed: false, used: 0 };
      const rerank = ai.apiKey && turn.allowed ? claudeReranker({ apiKey: ai.apiKey, model: ai.model }) : undefined;
      const answer = await recommendFromGrid(db(), did, media, titleIds, await tagCounts(), { seen, rerank, anyNine: true });
      await track('grid_pick', `${seen.length > 0 ? 'another pick' : 'first pick'}, ${rerank ? 'ai model' : 'own ranking'}`, 1, did);
      return answer;
    },
    usage: (by) => cached(`usage:${by}`, 30, () => usageReport(db(), by)),
  }, raw);
  return reply.body === null ? new Response(null, { status: reply.status, headers: OPEN }) : rpc(reply.body, reply.status);
}
export const OPTIONS = preflight;

// This server answers each request by itself and keeps no stream open.
const notHere = (): Response => new Response(null, { status: 405, headers: { allow: 'POST' } });
export const GET = notHere;
export const DELETE = notHere;
