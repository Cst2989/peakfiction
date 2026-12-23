// Imports the anime-offline-database. Usage: pnpm import:aod [path-to-jsonl]
// Download: https://github.com/cedya77/anime-offline-database/releases/download/latest/anime-offline-database.jsonl
import { createReadStream } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { connect } from '../db';
import { AOD, aodToIncoming, meta, parseAodLine } from './aod-parse';
import { ensureSource, failRun, finishRun, knownKeys, startRun, writeBatch } from './write';
import type { Incoming } from './write';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const file = process.argv[2] ?? join(root, 'data/dumps/aod/anime-offline-database.jsonl');

const { db, close } = connect();
await ensureSource(db, {
  id: AOD,
  name: 'anime-offline-database',
  url: 'https://github.com/cedya77/anime-offline-database',
  licence: 'ODbL 1.0 (database) + DbCL 1.0 (contents)',
  licenceUrl: 'https://github.com/cedya77/anime-offline-database/blob/master/LICENSE',
  attribution: 'Anime data from anime-offline-database by cedya77 and manami-project.',
  notes: 'Share-alike: a database derived from it must be offered under ODbL. Kept in its own rows for that reason. Pictures are linked, not copied: the browser loads them from the site the record names.',
});

let version = 'unknown';
let run: { id: number; startedAt: Date } | null = null;
let seen = 0;
let skipped = 0;
const usedKeys = new Set<string>();
try {
  const known = await knownKeys(db, AOD);
  // Opened only now: a line reader starts reading at once, and lines that arrive during an earlier await are lost.
  const lines = createInterface({ input: createReadStream(file, 'utf8'), crlfDelay: Infinity });
  let batch: Incoming[] = [];
  let first = true;
  for await (const line of lines) {
    if (first) {
      first = false;
      const m = meta(line);
      if (m) {
        version = m.lastUpdate;
        continue;
      }
    }
    const record = parseAodLine(line);
    const incoming = record ? aodToIncoming(record, known) : null;
    // Two records can claim the same id; the first one wins.
    if (!incoming || usedKeys.has(incoming.title.sourceKey)) {
      skipped++;
      continue;
    }
    usedKeys.add(incoming.title.sourceKey);
    batch.push(incoming);
    seen++;
    if (batch.length === 500) {
      lines.pause();
      run ??= await startRun(db, AOD, version);
      await writeBatch(db, AOD, batch);
      batch = [];
      lines.resume();
    }
  }
  run ??= await startRun(db, AOD, version);
  await writeBatch(db, AOD, batch);
  if (seen === 0) throw new Error(`no records found in ${file}`);
  const removed = await finishRun(db, run, AOD, { seen, skipped });
  console.log(JSON.stringify({ source: AOD, version, seen, skipped, removed }));
} catch (error) {
  if (run) await failRun(db, run.id, error);
  throw error;
} finally {
  await close();
}
