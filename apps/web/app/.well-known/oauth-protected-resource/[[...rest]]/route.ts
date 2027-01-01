import { agentResourceMetadata, loadConfig } from '@peakfiction/server';
import { open, preflight } from '../../../../lib/connect';

export const dynamic = 'force-dynamic';

/** Tells an assistant that the connector needs a sign-in, and which server gives it. */
export const GET = (): Response => open(agentResourceMetadata(loadConfig().publicUrl));
export const OPTIONS = preflight;
