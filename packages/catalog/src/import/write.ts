import { and, eq, inArray, isNull, lt, sql } from 'drizzle-orm';
import type { Db } from '../db';
import { dataSource, importRun, releaseEvent, title, titleCredit, titleExternalId, titleName, titleTag } from '../schema';

export type SourceDef = typeof dataSource.$inferInsert;
export type TitleRow = Omit<typeof title.$inferInsert, 'id' | 'firstSeenAt' | 'lastSeenAt' | 'removedAt'>;
export type NameRow = Omit<typeof titleName.$inferInsert, 'titleId' | 'source'>;
export type ExternalIdRow = { site: string; externalId: string };
export type TagRow = { tag: string; isGenre: boolean };
export type CreditRow = Omit<typeof titleCredit.$inferInsert, 'titleId' | 'source'>;

/** One catalog record, as an importer hands it over. */
export type Incoming = { title: TitleRow; names: NameRow[]; externalIds: ExternalIdRow[]; tags: TagRow[]; credits: CreditRow[] };

type Known = { id: number; chapters: number | null; status: string };
type Fresh = { chapters?: number | null; status: string };
export type News = { titleId: number; kind: 'chapters' | 'airing'; fromCount: number | null; toCount: number | null };

/**
 * What changed about a title that its followers would want to hear.
 * A chapter count that grew by a huge step is a correction of the data, not a release, so it is left out.
 */
export function newsOf(before: Known, after: Fresh): News[] {
  const out: News[] = [];
  const was = before.chapters;
  const now = after.chapters ?? null;
  if (was !== null && now !== null && now > was && now - was <= 30) out.push({ titleId: before.id, kind: 'chapters', fromCount: was, toCount: now });
  if (before.status === 'upcoming' && after.status === 'ongoing') out.push({ titleId: before.id, kind: 'airing', fromCount: null, toCount: null });
  return out;
}

export function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export async function ensureSource(db: Db, def: SourceDef): Promise<void> {
  await db.insert(dataSource).values(def).onConflictDoUpdate({ target: dataSource.id, set: { ...def } });
}

export async function startRun(db: Db, source: string, version: string): Promise<{ id: number; startedAt: Date }> {
  const [row] = await db.insert(importRun).values({ source, version }).returning({ id: importRun.id, startedAt: importRun.startedAt });
  if (!row) throw new Error('could not start import run');
  return row;
}

/**
 * Writes one batch. Titles are matched on (source, key), so running an import
 * twice changes nothing. The source's names, ids, tags and credits for these
 * titles are replaced as a whole. Rows from other sources are left alone.
 */
export async function writeBatch(db: Db, source: string, batch: readonly Incoming[]): Promise<void> {
  if (batch.length === 0) return;
  await db.transaction(async (tx) => {
    // What the catalog said before this batch, to notice new chapters and anime that started airing.
    const before = await tx.select({ id: title.id, sourceKey: title.sourceKey, chapters: title.chapters, status: title.status }).from(title)
      .where(and(eq(title.primarySource, source), inArray(title.sourceKey, batch.map((b) => b.title.sourceKey))));
    const known = new Map(before.map((r) => [r.sourceKey, r]));
    const news = batch.flatMap((b) => {
      const was = known.get(b.title.sourceKey);
      return was ? newsOf(was, { chapters: b.title.chapters, status: b.title.status }) : [];
    });
    if (news.length > 0) await tx.insert(releaseEvent).values(news);
    const saved = await tx
      .insert(title)
      .values(batch.map((b) => b.title))
      .onConflictDoUpdate({
        target: [title.primarySource, title.sourceKey],
        set: {
          sourceUrl: sql`excluded.source_url`,
          format: sql`excluded.format`,
          titleMain: sql`excluded.title_main`,
          originalLanguage: sql`excluded.original_language`,
          status: sql`excluded.status`,
          year: sql`excluded.year`,
          season: sql`excluded.season`,
          startDate: sql`excluded.start_date`,
          endDate: sql`excluded.end_date`,
          episodes: sql`excluded.episodes`,
          chapters: sql`excluded.chapters`,
          volumes: sql`excluded.volumes`,
          contentRating: sql`excluded.content_rating`,
          nsfw: sql`excluded.nsfw`,
          coverUrl: sql`excluded.cover_url`,
          // A source with no description must not wipe one that was looked up elsewhere.
          synopsis: sql`coalesce(excluded.synopsis, ${title.synopsis})`,
          synopsisRights: sql`case when excluded.synopsis is null then ${title.synopsisRights} else excluded.synopsis_rights end`,
          lastSeenAt: sql`now()`,
          removedAt: sql`null`,
        },
      })
      .returning({ id: title.id, sourceKey: title.sourceKey });
    const idByKey = new Map(saved.map((r) => [r.sourceKey, r.id]));
    const ids = [...idByKey.values()];
    for (const table of [titleName, titleExternalId, titleTag, titleCredit]) {
      await tx.delete(table).where(and(eq(table.source, source), inArray(table.titleId, ids)));
    }
    const names: (typeof titleName.$inferInsert)[] = [];
    const externalIds: (typeof titleExternalId.$inferInsert)[] = [];
    const tags: (typeof titleTag.$inferInsert)[] = [];
    const credits: (typeof titleCredit.$inferInsert)[] = [];
    for (const b of batch) {
      const titleId = idByKey.get(b.title.sourceKey);
      if (titleId === undefined) throw new Error(`no id returned for ${b.title.sourceKey}`);
      for (const n of b.names) names.push({ ...n, titleId, source });
      for (const e of b.externalIds) externalIds.push({ ...e, titleId, source });
      for (const t of b.tags) tags.push({ ...t, titleId, source });
      for (const c of b.credits) credits.push({ ...c, titleId, source });
    }
    for (const part of chunk(names, 5000)) await tx.insert(titleName).values(part);
    for (const part of chunk(externalIds, 5000)) await tx.insert(titleExternalId).values(part).onConflictDoNothing();
    for (const part of chunk(tags, 5000)) await tx.insert(titleTag).values(part).onConflictDoNothing();
    for (const part of chunk(credits, 5000)) await tx.insert(titleCredit).values(part);
  });
}

/** Marks what the source stopped listing, and closes the run. Nothing is deleted. */
export async function finishRun(db: Db, run: { id: number; startedAt: Date }, source: string, counts: { seen: number; skipped: number }, opts: { /** The run read only part of the source, so a title it did not see is not gone. */ partial?: boolean } = {}): Promise<number> {
  const gone = opts.partial ? [] : await db
    .update(title)
    .set({ removedAt: sql`now()` })
    .where(and(eq(title.primarySource, source), lt(title.lastSeenAt, run.startedAt), isNull(title.removedAt)))
    .returning({ id: title.id });
  await db.update(importRun).set({ finishedAt: sql`now()`, seen: counts.seen, skipped: counts.skipped, removed: gone.length }).where(eq(importRun.id, run.id));
  return gone.length;
}

export async function failRun(db: Db, runId: number, error: unknown): Promise<void> {
  await db.update(importRun).set({ finishedAt: sql`now()`, error: String(error).slice(0, 2000) }).where(eq(importRun.id, runId));
}

/** External ids this source already wrote, as "site:id" to that title's source key. Keeps keys stable between runs. */
export async function knownKeys(db: Db, source: string): Promise<Map<string, string>> {
  const rows = await db
    .select({ site: titleExternalId.site, externalId: titleExternalId.externalId, sourceKey: title.sourceKey })
    .from(titleExternalId)
    .innerJoin(title, eq(title.id, titleExternalId.titleId))
    .where(and(eq(titleExternalId.source, source), eq(title.primarySource, source)));
  return new Map(rows.map((r) => [`${r.site}:${r.externalId}`, r.sourceKey]));
}
