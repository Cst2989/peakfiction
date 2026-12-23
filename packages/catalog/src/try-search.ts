// Usage: pnpm exec tsx --env-file=../../.env src/try-search.ts "chainsaw man"
import { connect } from './db';
import { searchTitles } from './search';

const { db, close } = connect();
for (const q of process.argv.slice(2)) {
  const t = performance.now();
  const groups = await searchTitles(db, q, { limit: 40 });
  console.log(`\n"${q}" ${Math.round(performance.now() - t)}ms, ${groups.length} groups`);
  for (const g of groups.slice(0, 4)) console.log(' ', g.title, g.nativeTitle?.text ?? '', '|', g.entries.map((e) => `${e.media}:${e.format}:${e.year ?? '?'}`).join(', '));
}
await close();
