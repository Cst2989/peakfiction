// Deletes release news older than 60 days. Run after the daily import.
import { sql } from 'drizzle-orm';
import { connect } from './db';

const { db, close } = connect();
try {
  const gone = await db.execute(sql`delete from release_event where at < now() - interval '60 days' returning id`);
  console.log(JSON.stringify({ prunedNews: gone.length }));
} finally {
  await close();
}
