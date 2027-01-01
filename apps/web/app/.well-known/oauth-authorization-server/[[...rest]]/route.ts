import { agentServerMetadata, loadConfig } from '@peakfiction/server';
import { open, preflight } from '../../../../lib/connect';

export const dynamic = 'force-dynamic';

/** How an assistant signs in here: where to register, where to send the person, where to get its token. */
export const GET = (): Response => open(agentServerMetadata(loadConfig().publicUrl));
export const OPTIONS = preflight;
