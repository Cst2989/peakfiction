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
  return TOOLS.map((tool) => {
    const schema = schemaOf(tool.inputSchema);
    const needed = new Set(schema.required ?? []);
    const inputs = Object.entries(schema.properties ?? {}).map(([name, p]) => {
      const kind = p.enum ? p.enum.map((v) => `"${v}"`).join(' | ') : p.type ?? 'any';
      return `  - \`${name}\` (${kind}${needed.has(name) ? ', required' : ''})${p.description ? `: ${p.description}` : ''}`;
    });
    return [`- \`${tool.name}\`: ${tool.description}`, ...inputs].join('\n');
  }).join('\n');
}

const rules = (site: string): string => `- It is read-only. You cannot add, score, review or remove anything. When I want a change, give me the link to the title and I will do it on the site.
- Refer to a title by its numeric \`id\`, and link to it as ${site}/title/ID. A profile is ${site}/profile/HANDLE.
- Only name titles a tool returned. Search before you assume a title is or is not in the catalog.
- Scores are out of 10. A missing score means not rated, not a low score.
- \`inProgress\` means watching or reading now. \`progress\` counts episodes for anime and chapters for manga.
- A work that exists as both an anime and a manga has a separate id for each.
- Libraries are public, as everything on AT Protocol is, so you can read anyone's by their handle. Hidden lists and adult titles are never returned.
- At most ${MCP_PER_MINUTE} requests a minute and ${MCP_BATCH_MAX} messages in one batch. If a tool says to try again, wait a moment.`;

/** A handle is put into text an agent will read, so only the characters a handle can have are let through. */
export const isPlainHandle = (v: string): boolean => /^[a-z0-9][a-z0-9.-]{1,251}[a-z0-9]$/i.test(v) && v.includes('.');

/** The prompt a person pastes into their agent. */
export function agentPrompt(site: string, handle: string | null): string {
  return `Set yourself up to use Peak Fiction for me.

Peak Fiction (${site}) is where I track the anime and manga I watch and read. It has an MCP server you can connect to. It needs no password or key.

## 1. Connect

Server address: ${site}/api/mcp (HTTP, one POST per request).

- Claude Code: run \`claude mcp add --transport http peak-fiction ${site}/api/mcp\`
- Claude app: I add it myself under Settings, Connectors, "Add custom connector". If it is not connected, tell me to do that.
- Any other agent: add it as a remote HTTP MCP server named \`peak-fiction\`.

## 2. Who I am

${handle ? `My handle is ${handle}. Use it whenever a tool asks for a handle.` : 'Ask me for my handle (it looks like name.bsky.social) before you read a library or get recommendations.'}

## 3. What you can do

${toolLines()}

## 4. Rules

${rules(site)}

## 5. Keep the skill

A skill that explains how to use these tools well is at ${site}/agent/SKILL.md. If you support skills, save it as \`peak-fiction/SKILL.md\` in your skills folder (for Claude Code: \`~/.claude/skills/peak-fiction/SKILL.md\`). If you do not, read it once now.

## 6. Check it works

${handle ? `Call \`get_library\` for ${handle} with \`limit\` 1` : 'Once you have my handle, call `get_library` for it with `limit` 1'} and tell me how many titles I track in each status. Then ask what I want to do.
`;
}

/** The skill file: when to reach for Peak Fiction and how to answer common requests with it. */
export function agentSkill(site: string): string {
  return `---
name: peak-fiction
description: Use when the person asks about anime or manga they watch or read, what to watch or read next, their scores or reviews, or someone else's library on Peak Fiction. Reads the Peak Fiction catalog, libraries and recommendations through its MCP server.
---

# Peak Fiction

Peak Fiction (${site}) is a tracker for anime and manga on AT Protocol. Each person's library, scores and reviews are records in their own account. This skill is for the \`peak-fiction\` MCP server.

## Connect

Server address: ${site}/api/mcp. No password or key.

- Claude Code: \`claude mcp add --transport http peak-fiction ${site}/api/mcp\`
- Claude app: Settings, Connectors, "Add custom connector", paste the address.

If the tools are missing, say so and give these steps. Do not answer from memory as if you had read the library.

## Before you start

Know the person's handle (it looks like \`name.bsky.social\`). Ask once and remember it for the conversation. A leading @ is fine.

## Tools

${toolLines()}

## How to answer common requests

**"What should I watch or read next?"** Call \`get_recommendations\` with their handle and the \`media\` they mean. Read \`basedOn\` first: if it says "widely loved titles", they have too few scores for personal picks, so say that and suggest scoring more. Give 3 to 5 picks, each with its \`reason\` in your own words and its link. Pass \`genre\` or \`finished_only\` when they ask for a mood or for something complete.

**"What am I watching?" or "Where was I?"** Call \`get_library\` with \`status: "inProgress"\`. Show progress against the length, such as 14 of 24 episodes.

**"What are my favourites?" or statistics.** Call \`get_library\` with \`scored_only: true\` and \`limit: 300\`. Work out the answer from the items: highest scores, average, most common genres. \`byStatus\` and \`total\` give the counts without reading every item. If \`matching\` is larger than what came back, say the answer covers only part of the library.

**"Is there more of this?" or "Where does the manga continue?"** \`search_titles\` to find the id, then \`get_title\` and read \`related\`: \`sequel\` and \`prequel\` give the order, \`source\` and \`adaptation\` link the manga and the anime.

**"Tell me about X."** \`search_titles\`, then \`get_title\` for the version they mean. If a search returns both an anime and a manga and they did not say which, ask.

**"Have I seen X?"** \`search_titles\` for the id, then look for that id in their library. An anime and its manga have different ids, so check the one they mean.

**"Compare me with a friend."** \`get_library\` for both handles with \`scored_only: true\`. Titles with the same \`id\` are shared. Point out where the scores agree and where they differ by 3 or more.

**"What does my friend recommend?"** Their library with \`scored_only: true\`, highest scores first, leaving out ids already in the asker's library.

## Rules

${rules(site)}

## Answering well

- Lead with the answer, then the list. Keep lists short unless they ask for everything.
- Use the title exactly as returned, and add the English title from \`get_title\` when it differs.
- Quote a review only as the person wrote it.
- Do not guess at something a tool can tell you, such as the number of episodes or whether a series has ended.
`;
}
