// What an AI agent is told about the MCP server, in two forms:
//  - a prompt a person copies into their agent to get it connected;
//  - a skill file the agent keeps, on how to use the tools well.
// The list of tools is written from the tools themselves, so neither can fall behind the server.
import { MCP_BATCH_MAX, MCP_PER_MINUTE, TOOLS } from './mcp';
import type { Json } from './mcp';

type Schema = { properties?: Record<string, { type?: string; enum?: string[]; description?: string }>; required?: string[] };
const schemaOf = (raw: Json): Schema => (typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Schema) : {});

/** One tool as a few lines of Markdown: what it does, then each thing it accepts. */
function toolLines(): string {
  // The report for the people who run the site is not part of what a member's assistant is told.
  return TOOLS.filter((tool) => tool.needs !== 'admin').map((tool) => {
    const schema = schemaOf(tool.inputSchema);
    const needed = new Set(schema.required ?? []);
    const inputs = Object.entries(schema.properties ?? {}).map(([name, p]) => {
      const kind = p.enum ? p.enum.map((v) => `"${v}"`).join(' | ') : p.type ?? 'any';
      return `  - \`${name}\` (${kind}${needed.has(name) ? ', required' : ''})${p.description ? `: ${p.description}` : ''}`;
    });
    return [`- \`${tool.name}\`${tool.needs === 'write' ? ' (changes my account)' : ''}: ${tool.description}`, ...inputs].join('\n');
  }).join('\n');
}

const rules = (site: string): string => `- You act as me and only as me. The tools that change something (\`create_list\`, \`update_list\`, \`delete_list\`) change my account and no other: there is no way to write to someone else's.
- Lists are the only thing you can change. You cannot add a title to my library, score, review or remove one. When I want that, give me the link to the title and I will do it on the site.
- A new list is public at once and shows in the feed of people who follow me. Tell me the name and the titles before you create one, unless I already gave them. Never delete a list I did not name.
- \`update_list\` replaces every title when you send \`titles\`: read the list first with \`get_list\`, then send the whole new order.
- Refer to a title by its numeric \`id\`, and link to it as ${site}/title/ID. A profile is ${site}/profile/HANDLE. A list has a \`shareLink\`: use that one.
- Only name titles a tool returned. Search before you assume a title is or is not in the catalog.
- Scores are out of 10. A missing score means not rated, not a low score.
- \`inProgress\` means watching or reading now. \`progress\` counts episodes for anime and chapters for manga.
- A work that exists as both an anime and a manga has a separate id for each.
- \`cover\` is a link to a full-size cover image kept on another site. A few do not load: check before you build something around one.
- Adult (18+) titles are never returned, except ones I already put on a list of my own. \`ecchi\` marks the ones tagged ecchi, and \`exclude_ecchi\` leaves them out.
- Manga has start and end dates. Anime has only its season and year. There is no date for the next episode and no links to episodes. Do not make them up.
- A title that is not out yet has no score. Do not give it one.
- Numbers from \`get_stats\` are totals: nobody is named. Peak Fiction is small, so say how many people a number is out of.
- Other people's libraries and public lists can be read by their handle, as anyone signed in can on the site. Hidden lists are only returned to their owner.
- At most ${MCP_PER_MINUTE} requests a minute and ${MCP_BATCH_MAX} messages in one batch. If a tool says to try again, wait a moment.`;

const connecting = (site: string): string => `Server address: ${site}/api/mcp (HTTP, one POST per request). It needs a sign-in: I approve you once in my browser, on Peak Fiction's own page, and you get a token that works only for my account. You never see my password.

- Claude Code: run \`claude mcp add --transport http peak-fiction ${site}/api/mcp\`, then \`/mcp\` and choose to sign in.
- Claude app: I add it myself under Settings, Connectors, "Add custom connector", paste the address and press Connect. If it is not connected, tell me to do that.
- Any other agent: add it as a remote HTTP MCP server named \`peak-fiction\`. It announces its sign-in at ${site}/.well-known/oauth-protected-resource (OAuth 2.1 with PKCE).

I can see and remove the connection at ${site}/more, under "Onboard your agent".`;

/** A handle is put into text an agent will read, so only the characters a handle can have are let through. */
export const isPlainHandle = (v: string): boolean => /^[a-z0-9][a-z0-9.-]{1,251}[a-z0-9]$/i.test(v) && v.includes('.');

/** The prompt a person pastes into their agent. */
export function agentPrompt(site: string, handle: string | null): string {
  return `Set yourself up to use Peak Fiction for me.

Peak Fiction (${site}) is where I track the anime and manga I watch and read. It has an MCP server you can connect to, so you can read my library and lists and make lists for me.

## 1. Connect

${connecting(site)}

## 2. Who I am

${handle ? `My handle is ${handle}.` : 'You are connected as whoever approved you.'} Tools that take a handle read my own account when you leave the handle out. Pass a handle only to read someone else's.

## 3. What you can do

${toolLines()}

## 4. Rules

${rules(site)}

## 5. Keep the skill

A skill that explains how to use these tools well is at ${site}/agent/SKILL.md. If you support skills, save it as \`peak-fiction/SKILL.md\` in your skills folder (for Claude Code: \`~/.claude/skills/peak-fiction/SKILL.md\`). If you do not, read it once now.

## 6. Check it works

Call \`get_library\` with \`limit\` 1 and no handle, and tell me how many titles I track in each status. Then ask what I want to do.
`;
}

/** The skill file: when to reach for Peak Fiction and how to answer common requests with it. */
export function agentSkill(site: string): string {
  return `---
name: peak-fiction
description: Use when the person asks about anime or manga they watch or read, what to watch or read next, their scores, reviews or lists, what is airing or popular, or someone else's library on Peak Fiction. Reads the Peak Fiction catalog, libraries, lists and recommendations through its MCP server, and makes and edits the person's own lists.
---

# Peak Fiction

Peak Fiction (${site}) is a tracker for anime and manga on AT Protocol. Each person's library, scores and reviews are records in their own account. This skill is for the \`peak-fiction\` MCP server.

## Connect

${connecting(site)}

If the tools are missing or a call says to sign in, say so and give these steps. Do not answer from memory as if you had read the library.

## Before you start

You are connected as one person. Leave \`handle\` out to read their account; pass one only for somebody else (it looks like \`name.bsky.social\`, and a leading @ is fine).

## Tools

${toolLines()}

## How to answer common requests

**"What should I watch or read next?"** Call \`get_recommendations\` with the \`media\` they mean. Read \`basedOn\` first: if it says "widely loved titles", they have too few scores for personal picks, so say that and suggest scoring more. Give 3 to 5 picks, each with its \`reason\` in your own words and its link. Pass \`genre\` or \`finished_only\` when they ask for a mood or for something complete.

**"What am I watching?" or "Where was I?"** Call \`get_library\` with \`status: "inProgress"\`. Show progress against the length, such as 14 of 24 episodes.

**"What are my favourites?" or statistics.** Call \`get_library\` with \`scored_only: true\` and \`limit: 300\`. Work out the answer from the items: highest scores, average, most common genres. \`byStatus\` and \`total\` give the counts without reading every item. If \`matching\` is larger than what came back, say the answer covers only part of the library.

**"Is there more of this?" or "Where does the manga continue?"** \`search_titles\` to find the id, then \`get_title\` and read \`related\`: \`sequel\` and \`prequel\` give the order, \`source\` and \`adaptation\` link the manga and the anime.

**"Tell me about X."** \`search_titles\`, then \`get_title\` for the version they mean. If a search returns both an anime and a manga and they did not say which, ask.

**"Have I seen X?"** \`search_titles\` for the id, then look for that id in their library. An anime and its manga have different ids, so check the one they mean.

**"Compare me with a friend."** \`get_library\` for me (no handle) and for their handle, both with \`scored_only: true\`. Titles with the same \`id\` are shared. Point out where the scores agree and where they differ by 3 or more.

**"What does my friend recommend?"** Their library with \`scored_only: true\`, highest scores first, leaving out ids already in the asker's library.

**"Make me a list of X."** Find each title with \`search_titles\` or \`browse_titles\` and keep the ids. Say the name and the titles you plan, then \`create_list\` with \`titles\` in the order wanted and a short \`note\` beside a title when there is something worth saying. Give back the \`shareLink\`.

**"Add, remove or reorder on a list."** \`get_lists\` for the list id, \`get_list\` for what is on it now, then \`update_list\` with the whole new \`titles\` in order. Notes you do not resend are kept for titles that stay.

**"What is airing?", "What is coming?", a top ten.** \`browse_titles\`: \`season\` and \`year\` for a season, \`status: "upcoming"\` for what is announced, \`genre\`, \`tag\`, \`studio\` or \`format\` to narrow, \`sort: "score"\` for the best rated. Winter is January to March.

**"What is popular on Peak Fiction?"** \`get_stats\`: this week's most added and best scored, and the all-time lists.

**"Something like my favourites."** Pick nine titles, all anime or all manga, from their library or any nine they name, and call \`suggest_from_3x3\`. Pass earlier answers in \`seen\` for another.

**A post or a picture.** Every title comes with a \`cover\` link. Use \`exclude_ecchi\` when the post is for a general audience.

## Rules

${rules(site)}

## Answering well

- Lead with the answer, then the list. Keep lists short unless they ask for everything.
- Use the title exactly as returned, and add the English title from \`get_title\` when it differs.
- Quote a review only as the person wrote it.
- Do not guess at something a tool can tell you, such as the number of episodes or whether a series has ended.
`;
}
