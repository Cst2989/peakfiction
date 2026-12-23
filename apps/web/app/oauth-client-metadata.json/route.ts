import { clientMetadata } from '@peakfiction/server';
import { app } from '../../lib/server';

/** Read by a person's server at sign-in to learn who is asking for access. */
export function GET(): Response {
  return Response.json(clientMetadata(app().config));
}
