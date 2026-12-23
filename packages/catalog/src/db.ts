import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.');
  // Serverless hosts run many short-lived copies, each with its own pool, and
  // usually sit behind a connection pooler that cannot keep prepared statements.
  // DATABASE_POOLED=1 keeps each copy to one connection and turns those off. It also
  // sends one query at a time: Supabase's pooler hangs when two are sent back to back
  // on one connection, which Promise.all over two queries would otherwise do.
  const pooled = process.env.DATABASE_POOLED === '1';
  const client = postgres(url, { max: pooled ? 1 : 4, prepare: !pooled, idle_timeout: pooled ? 20 : undefined, max_pipeline: pooled ? 1 : undefined, onnotice: () => {} });
  return { db: drizzle(client, { schema }), close: () => client.end() };
}
export type Db = ReturnType<typeof connect>['db'];
