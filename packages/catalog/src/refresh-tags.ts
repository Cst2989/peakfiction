// Rebuilds the ready-ordered tag lists. Run after the daily import.
import { connect } from './db';
import { refreshTagTitles } from './tag-titles';

const { db, close } = connect();
try {
  console.log(JSON.stringify({ tagTitles: await refreshTagTitles(db) }));
} finally {
  await close();
}
