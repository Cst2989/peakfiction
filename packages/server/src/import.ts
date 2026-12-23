import type { OAuthSession } from '@atproto/oauth-client-node';
import { and, eq, inArray, schema } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';
import { fetchAniListList } from './anilist';
import { fetchKitsuList } from './kitsu';
import type { Media, Status } from './lexicon';
import { saveMany } from './library';
import { parseMalExport } from './mal';

const { title, titleExternalId } = schema;
const MAX_ITEMS = 5000;
/** Titles saved per request. Small enough to finish well inside a serverless time limit. */
export const IMPORT_CHUNK = 200;

/** One line of somebody's list on another site, whatever the site. */
export type ListItem = {
  media: Media;
  /** How that site, and others it names, identify the title. Tried in order. */
  ids: Array<{ site: string; externalId: string }>;
  title: string;
  status: Status;
  progress: number;
  score: number | null;
  review: string | null;
  startedAt: string | null;
  finishedAt: string | null;
};

/** `next` is where the following request should start, or null when the import is done. */
export type ImportResult = { found: number; matched: number; saved: number; failed: number; unmatched: string[]; next: number | null };

/**
 * Matches a list from another site to the catalog by that site's ids, and saves
 * one slice of the matches to the person's repository. The caller asks again
 * from `next` until it is null. Saving twice is harmless: one record per title.
 */
export async function importList(db: Db, session: OAuthSession, list: readonly ListItem[], offset = 0): Promise<ImportResult> {
  const items = list.slice(0, MAX_ITEMS);
  const titleIdOf = new Map<string, number>();
  for (const media of ['anime', 'manga'] as const) {
    const bySite = new Map<string, string[]>();
    for (const item of items) {
      if (item.media !== media) continue;
      for (const id of item.ids) bySite.set(id.site, [...(bySite.get(id.site) ?? []), id.externalId]);
    }
    for (const [site, ids] of bySite) {
      for (let i = 0; i < ids.length; i += 1000) {
        const rows = await db
          .select({ externalId: titleExternalId.externalId, titleId: titleExternalId.titleId })
          .from(titleExternalId)
          .innerJoin(title, eq(title.id, titleExternalId.titleId))
          .where(and(eq(titleExternalId.site, site), eq(title.media, media), inArray(titleExternalId.externalId, ids.slice(i, i + 1000))));
        for (const r of rows) if (!titleIdOf.has(`${media}:${site}:${r.externalId}`)) titleIdOf.set(`${media}:${site}:${r.externalId}`, r.titleId);
      }
    }
  }
  const matched: Parameters<typeof saveMany>[2] = [];
  const unmatched: string[] = [];
  const used = new Set<number>();
  for (const item of items) {
    const titleId = item.ids.map((id) => titleIdOf.get(`${item.media}:${id.site}:${id.externalId}`)).find((id) => id !== undefined);
    if (titleId === undefined || used.has(titleId)) {
      if (titleId === undefined) unmatched.push(item.title);
      continue;
    }
    used.add(titleId);
    matched.push({
      titleId,
      input: { status: item.status, progress: item.progress, score: item.score, review: item.review },
      dates: { ...(item.startedAt ? { startedAt: item.startedAt } : {}), ...(item.finishedAt ? { finishedAt: item.finishedAt } : {}) },
    });
  }
  const { saved, failed } = await saveMany(db, session, matched.slice(offset, offset + IMPORT_CHUNK));
  const next = offset + IMPORT_CHUNK < matched.length ? offset + IMPORT_CHUNK : null;
  return { found: items.length, matched: matched.length, saved, failed, unmatched: unmatched.slice(0, 200), next };
}

/** A MyAnimeList export file. */
export function importMal(db: Db, session: OAuthSession, xml: string, offset = 0): Promise<ImportResult> {
  const list = parseMalExport(xml).map(({ malId, ...item }): ListItem => ({ ...item, ids: [{ site: 'myanimelist', externalId: malId }] }));
  return importList(db, session, list, offset);
}

/** A public AniList list, by username. Read again on every slice, so a list edited in between is still imported whole. */
export async function importAniList(db: Db, session: OAuthSession, username: unknown, offset = 0): Promise<ImportResult> {
  return importList(db, session, await fetchAniListList(username), offset);
}

/** A public Kitsu library, by profile name. */
export async function importKitsu(db: Db, session: OAuthSession, username: unknown, offset = 0): Promise<ImportResult> {
  return importList(db, session, await fetchKitsuList(username), offset);
}
