import { agentPrompt, isPlainHandle, loadConfig } from '@peakfiction/server';

/** GET ?handle= -> { prompt, skillUrl }: the text a person copies into their AI agent to connect it, and where its skill file is. */
export function GET(request: Request): Response {
  const site = loadConfig().publicUrl;
  const asked = new URL(request.url).searchParams.get('handle') ?? '';
  return Response.json(
    { prompt: agentPrompt(site, isPlainHandle(asked) ? asked.toLowerCase() : null), skillUrl: `${site}/agent/SKILL.md` },
    { headers: { 'cache-control': 'public, max-age=300' } },
  );
}
