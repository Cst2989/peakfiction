// Runs every five minutes on Netlify and asks the app to catch its index up with
// the network. Netlify cannot keep a process running, so this replaces the
// long-lived indexer (pnpm indexer) there. Scheduled functions get 30 seconds.
export default async (): Promise<Response> => {
  const base = process.env.PUBLIC_URL;
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) return new Response('PUBLIC_URL or CRON_SECRET is not set', { status: 500 });
  const index = fetch(`${base}/api/cron/index`, { method: 'POST', headers: { authorization: `Bearer ${secret}` } });
  // While that copy of the server is busy, a visitor would be handed a fresh one and wait for it to start.
  // Two light requests alongside keep a second copy awake and the welcome page's kept copy filled.
  const awake = new Promise((done) => setTimeout(done, 1000))
    .then(() => Promise.all([fetch(`${base}/api/me`), fetch(`${base}/`)]))
    .catch(() => null);
  const res = await index;
  await awake;
  return new Response(await res.text(), { status: res.status });
};

export const config = { schedule: '*/5 * * * *' };
