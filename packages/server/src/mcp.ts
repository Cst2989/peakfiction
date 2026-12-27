// A Model Context Protocol server: lets an AI assistant such as Claude read the catalog,
// a person's library and their recommendations.
//
// Read-only, and it needs no sign-in: a library on AT Protocol is public, so everything here
// can already be read by anyone who knows the handle. Hidden lists are not exposed.
// The protocol part is small enough to write out (JSON-RPC over one POST), so there is no SDK.
import { MAX_QUERY, MIN_QUERY, searchTitles } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import { findPerson, listLibrary } from './entries';
import { STATUSES, isStatus } from './lexicon';
import { PICK_GENRES, loadTagCounts, picksAt, recommendOrder } from './recommend';
import type { TagCounts } from './recommend';
import { getTitleDetail } from './titles';
import type { TitleSummary } from './titles';

/** The most messages one request may hold. */
export const MCP_BATCH_MAX = 5;
/** How many requests one caller may make a minute. */
export const MCP_PER_MINUTE = 30;
const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const INSTRUCTIONS = 'Peak Fiction tracks anime and manga. Ask the person for their handle (such as name.bsky.social) before reading a library or recommendations. Titles are referred to by their numeric id; link to one as SITE/title/ID. Scores are out of 10.';

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Args = Record<string, unknown>;
export type McpDeps = {
  db: Db;
  /** The site's address, for links in answers. */
  siteUrl: string;
  /** Tag counts change rarely: the caller may keep them. */
  tagCounts?: () => Promise<TagCounts>;
};
/** Something the caller got wrong, said in words the assistant can act on. */
class ToolError extends Error {}

const text = (v: unknown, name: string, max = 200): string => {
  if (typeof v !== 'string' || v.trim() === '') throw new ToolError(`"${name}" is required.`);
  return v.trim().slice(0, max);
};
const mediaOf = (v: unknown): 'anime' | 'manga' | null => (v === 'anime' || v === 'manga' ? v : null);
const short = (t: TitleSummary, site: string) => ({ id: t.id, title: t.title, media: t.media, format: t.format, year: t.year, [t.media === 'anime' ? 'episodes' : 'chapters']: t.total, link: `${site}/title/${t.id}` });

async function personOf(db: Db, raw: unknown) {
  const handle = text(raw, 'handle').replace(/^@/, '');
  const person = await findPerson(db, handle);
  if (!person) throw new ToolError(`Nobody with the handle "${handle}" has used Peak Fiction. Check the spelling: it looks like name.bsky.social.`);
  return person;
}

export type Tool = { name: string; title: string; description: string; inputSchema: Json; run: (deps: McpDeps, args: Args) => Promise<Json> };
export const TOOLS: Tool[] = [
  {
    name: 'search_titles',
    title: 'Search anime and manga',
    description: 'Finds anime and manga by name, in any language, forgiving typos. Returns ids to use with the other tools. A work that exists as both an anime and a manga comes back as one result with both.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'A name or part of one.' }, media: { type: 'string', enum: ['anime', 'manga'], description: 'Only this kind.' } }, required: ['query'] },
    async run({ db, siteUrl }, args) {
      const query = text(args.query, 'query', MAX_QUERY);
      if (query.length < MIN_QUERY) throw new ToolError(`"query" needs at least ${MIN_QUERY} characters.`);
      const only = mediaOf(args.media);
      const groups = await searchTitles(db, query, { limit: 12 });
      return groups
        .map((g) => ({ work: g.title, versions: g.entries.filter((e) => !only || e.media === only).map((e) => ({ id: e.id, media: e.media, format: e.format, title: e.title, year: e.year, link: `${siteUrl}/title/${e.id}` })) }))
        .filter((g) => g.versions.length > 0);
    },
  },
  {
    name: 'get_title',
    title: 'Details of one title',
    description: 'Everything the catalog knows about one anime or manga: names, what it is about, length, status, genres, ratings on other sites, and related titles such as sequels and the manga or anime version.',
    inputSchema: { type: 'object', properties: { id: { type: 'integer', description: 'The title id, from search_titles or a library.' } }, required: ['id'] },
    async run({ db, siteUrl }, args) {
      if (typeof args.id !== 'number' || !Number.isSafeInteger(args.id) || args.id < 1) throw new ToolError('"id" must be a title id, a whole number.');
      const t = await getTitleDetail(db, args.id);
      if (!t || t.adult) throw new ToolError(`There is no title with the id ${args.id}.`);
      return {
        ...short(t, siteUrl), englishTitle: t.englishTitle, otherTitles: t.otherTitles.slice(0, 8), status: t.status, description: t.description, genres: t.genres, tags: t.tags.slice(0, 20),
        credits: t.credits.slice(0, 8), ratings: t.ratings, related: t.related.slice(0, 15).map((r) => ({ id: r.title.id, title: r.title.title, media: r.title.media, relation: r.relation })),
      };
    },
  },
  {
    name: 'get_library',
    title: "A person's library",
    description: "What someone tracks on Peak Fiction: each title with its status, progress (episodes watched or chapters read), their score out of 10 and their review. Most recently updated first. Also returns how many titles they have in each status.",
    inputSchema: {
      type: 'object',
      properties: {
        handle: { type: 'string', description: 'Their handle, such as name.bsky.social.' },
        status: { type: 'string', enum: [...STATUSES], description: 'Only titles in this status. inProgress means watching or reading now.' },
        media: { type: 'string', enum: ['anime', 'manga'] },
        scored_only: { type: 'boolean', description: 'Only titles they gave a score.' },
        limit: { type: 'integer', description: 'How many to return, up to 300. Default 100.' },
      },
      required: ['handle'],
    },
    async run({ db, siteUrl }, args) {
      const person = await personOf(db, args.handle);
      const all = await listLibrary(db, person.did, { publicView: true });
      const only = mediaOf(args.media);
      const status = isStatus(args.status) ? args.status : null;
      const limit = typeof args.limit === 'number' && Number.isSafeInteger(args.limit) ? Math.min(Math.max(args.limit, 1), 300) : 100;
      const picked = all.filter((i) => (!only || i.title.media === only) && (!status || i.entry.status === status) && (args.scored_only !== true || i.entry.score !== null));
      const counts: Record<string, number> = {};
      for (const i of all) counts[i.entry.status] = (counts[i.entry.status] ?? 0) + 1;
      return {
        handle: person.handle, total: all.length, byStatus: counts, matching: picked.length,
        items: picked.slice(0, limit).map((i) => ({ ...short(i.title, siteUrl), status: i.entry.status, progress: i.entry.progress, score: i.entry.score, review: i.entry.review, updatedAt: i.entry.updatedAt })),
      };
    },
  },
  {
    name: 'get_recommendations',
    title: 'What to watch or read next',
    description: "Peak Fiction's own picks for a person, worked out from the scores in their library: titles they do not have yet, each with the reason it was picked. With too few scores it returns widely loved titles instead, and says so. Without a handle it returns the widely loved titles.",
    inputSchema: {
      type: 'object',
      properties: {
        handle: { type: 'string', description: 'Their handle. Leave out for picks that are not personal.' },
        media: { type: 'string', enum: ['anime', 'manga'], description: 'Default anime.' },
        genre: { type: 'string', enum: [...PICK_GENRES] },
        finished_only: { type: 'boolean', description: 'Only titles that have ended.' },
        limit: { type: 'integer', description: 'How many, up to 30. Default 10.' },
      },
    },
    async run({ db, siteUrl, tagCounts }, args) {
      const person = args.handle === undefined || args.handle === null || args.handle === '' ? null : await personOf(db, args.handle);
      const media = mediaOf(args.media) ?? 'anime';
      const genre = PICK_GENRES.find((g) => g === args.genre) ?? null;
      const limit = typeof args.limit === 'number' && Number.isSafeInteger(args.limit) ? Math.min(Math.max(args.limit, 1), 30) : 10;
      const counts = await (tagCounts ? tagCounts() : loadTagCounts(db));
      const { order, stage, signals, needed } = await recommendOrder(db, person?.did ?? null, { media, genre, finished: args.finished_only === true }, counts);
      const picks = await picksAt(db, order, 0, limit);
      return {
        basedOn: stage === 'tuned' ? `their ${signals} scored or finished titles` : person ? `widely loved titles: they have ${signals} of the ${needed} scores needed for personal picks` : 'widely loved titles',
        picks: picks.map((p) => ({ ...short(p.title, siteUrl), reason: p.reason, description: p.description, sharedWithTheirTaste: p.shared, ratedElsewhere: p.outside })),
      };
    },
  },
];

type Reply = { status: number; body: Json | null };
const fail = (id: Json, code: number, message: string): Json => ({ jsonrpc: '2.0', id, error: { code, message } });

async function answer(deps: McpDeps, msg: unknown): Promise<Json | null> {
  if (typeof msg !== 'object' || msg === null || Array.isArray(msg)) return fail(null, -32600, 'Not a JSON-RPC message');
  const m = msg as Record<string, unknown>;
  const id = (typeof m.id === 'string' || typeof m.id === 'number' ? m.id : null) as Json;
  if (m.jsonrpc !== '2.0' || typeof m.method !== 'string') return m.method === undefined ? null : fail(id, -32600, 'Not a JSON-RPC 2.0 request');
  // A message without an id is a notification: nothing is sent back.
  if (m.id === undefined) return null;
  const params = (typeof m.params === 'object' && m.params !== null ? m.params : {}) as Record<string, unknown>;
  const ok = (result: Json): Json => ({ jsonrpc: '2.0', id, result });
  switch (m.method) {
    case 'initialize': {
      const asked = typeof params.protocolVersion === 'string' ? params.protocolVersion : '';
      return ok({ protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0]!, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'peak-fiction', title: 'Peak Fiction', version: '1.0.0' }, instructions: INSTRUCTIONS.replace('SITE', deps.siteUrl) });
    }
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({ tools: TOOLS.map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, annotations: { readOnlyHint: true, openWorldHint: false } })) });
    case 'tools/call': {
      const tool = TOOLS.find((t) => t.name === params.name);
      if (!tool) return fail(id, -32602, `Unknown tool: ${String(params.name)}`);
      const args = (typeof params.arguments === 'object' && params.arguments !== null ? params.arguments : {}) as Args;
      try {
        return ok({ content: [{ type: 'text', text: JSON.stringify(await tool.run(deps, args)) }] });
      } catch (error) {
        // A tool that fails answers in words, so the assistant can correct itself. Ours are said plainly; others are not leaked.
        if (!(error instanceof ToolError)) console.error('mcp tool failed', tool.name, error);
        return ok({ content: [{ type: 'text', text: error instanceof ToolError ? error.message : 'Peak Fiction could not answer that just now. Try again in a moment.' }], isError: true });
      }
    }
    default:
      return fail(id, -32601, `Method not found: ${m.method}`);
  }
}

/** Answers one POST to the MCP endpoint. `raw` is the request body as text. */
export async function handleMcp(deps: McpDeps, raw: string): Promise<Reply> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: 400, body: fail(null, -32700, 'Parse error') };
  }
  if (Array.isArray(parsed)) {
    if (parsed.length === 0 || parsed.length > MCP_BATCH_MAX) return { status: 400, body: fail(null, -32600, 'A batch holds 1 to 5 messages') };
    // One after another: a batch must not take the database's whole attention.
    const out: Json[] = [];
    for (const m of parsed) {
      const r = await answer(deps, m);
      if (r !== null) out.push(r);
    }
    return out.length === 0 ? { status: 202, body: null } : { status: 200, body: out };
  }
  const one = await answer(deps, parsed);
  return one === null ? { status: 202, body: null } : { status: 200, body: one };
}
