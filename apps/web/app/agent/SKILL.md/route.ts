import { agentSkill, loadConfig } from '@peakfiction/server';

/** The skill file an AI agent keeps on how to use Peak Fiction. Plain Markdown, for agents and people alike. */
export function GET(): Response {
  return new Response(agentSkill(loadConfig().publicUrl), {
    headers: { 'content-type': 'text/markdown; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-robots-tag': 'noindex' },
  });
}
