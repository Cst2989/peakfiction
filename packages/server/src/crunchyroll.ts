// Bringing a Crunchyroll watch history into a library.
//
// Crunchyroll has no export and no public API, and our catalog holds no Crunchyroll ids. So the
// reader's own browser collects their history (see apps/extension), and what arrives here is
// matched to the catalog by name. Only an exact name is accepted: a wrong guess would write a
// title the reader never watched into their account. Nothing is saved until they confirm.
import type { OAuthSession } from '@atproto/oauth-client-node';
import { sql } from '@peakfiction/catalog';
import type { Db } from '@peakfiction/catalog';

import type { Status } from './lexicon';
import { InputError, saveMany } from './library';
import { summarize } from './titles';
import type { TitleSummary } from './titles';

/** One season of one show, as watched on Crunchyroll. */
export type CrunchyGroup = {
  series: string;
  /** The season's own name there, such as "SPY x FAMILY Season 2". Often just the show's name. */
  season: string | null;
  seasonNumber: number | null;
  /** How many different episodes were watched to the end. */
  watched: number;
  /** The highest episode number watched to the end. */
  highest: number;
  /** When the last one was watched, as an ISO time. */
  lastWatched: string | null;
};
export type CrunchyMatch = { from: string; title: TitleSummary; status: Status; progress: number; /** Already in the library: left as it is. */ have: boolean };
export type CrunchyPreview = { found: number; matches: CrunchyMatch[]; unmatched: string[] };

const MAX_GROUPS = 3000;
const text = (v: unknown, max = 300): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim().slice(0, max) : null);
const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(Math.trunc(v), 100_000) : 0);

/** Checks what the extension sent. Anything malformed is dropped rather than trusted. */
export function parseCrunchyGroups(raw: unknown): CrunchyGroup[] {
  if (!Array.isArray(raw)) throw new InputError('That is not a Crunchyroll history from the Peak Fiction extension.');
  const out: CrunchyGroup[] = [];
  for (const item of raw.slice(0, MAX_GROUPS)) {
    if (typeof item !== 'object' || item === null) continue;
    const f = item as Record<string, unknown>;
    const series = text(f.series);
    if (!series) continue;
    const when = text(f.lastWatched, 40);
    out.push({
      series,
      season: text(f.season),
      seasonNumber: typeof f.seasonNumber === 'number' && Number.isSafeInteger(f.seasonNumber) && f.seasonNumber > 0 && f.seasonNumber < 200 ? f.seasonNumber : null,
      watched: count(f.watched),
      highest: count(f.highest),
      lastWatched: when && !Number.isNaN(Date.parse(when)) ? new Date(when).toISOString() : null,
    });
  }
  return out.filter((g) => g.watched > 0 || g.highest > 0);
}

/** Crunchyroll marks dubs and versions in brackets: "(English Dub)", "[Uncut]". The catalog does not. */
const plain = (name: string): string => name.replace(/\s*[([][^)\]]*[)\]]/g, '').replace(/\s+/g, ' ').trim();
const ordinal = (n: number): string => `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`;

/** The names a season may go by in the catalog, most exact first, in lower case. */
export function namesFor(group: CrunchyGroup): string[] {
  const series = plain(group.series);
  const season = group.season ? plain(group.season) : null;
  const n = group.seasonNumber;
  const names: string[] = [];
  // The season's own name, when it is more than "Season 2".
  if (season && !/^(season|part|cour)\s*\d+$/i.test(season)) names.push(season);
  if (n !== null && n > 1) names.push(`${series} Season ${n}`, `${series} ${ordinal(n)} Season`, `${series} ${n}`, `${series} Part ${n}`);
  // The bare name of the show stands for its first season only.
  if (n === null || n === 1) names.push(series);
  return [...new Set(names.map((name) => name.toLowerCase()).filter((name) => name.length >= 2))];
}

const RECENT_DAYS = 120;

/** What a season's history says about where the reader is with it. */
export function crunchyStatus(group: CrunchyGroup, total: number | null, totalFinal: boolean, now = new Date()): { status: Status; progress: number } {
  // Some shows number episodes across seasons (season 2 starts at 13): then the count is the truth.
  const reached = total !== null && group.highest > total ? group.watched : Math.max(group.highest, group.watched);
  const progress = total !== null ? Math.min(reached, total) : reached;
  if (total !== null && totalFinal && progress >= total) return { status: 'completed', progress: total };
  const recent = group.lastWatched !== null && now.getTime() - Date.parse(group.lastWatched) < RECENT_DAYS * 86_400_000;
  return { status: recent ? 'inProgress' : 'onHold', progress };
}

type Row = { id: number | string; name: string; popularity: number; format: string } & Record<string, unknown>;

/** Matches a history to the catalog and says what would be saved. Saves nothing. */
export async function previewCrunchyroll(db: Db, did: string, groups: CrunchyGroup[], now = new Date()): Promise<CrunchyPreview> {
  const wanted = [...new Set(groups.flatMap(namesFor))];
  const byName = new Map<string, Row[]>();
  for (let i = 0; i < wanted.length; i += 400) {
    const part = wanted.slice(i, i + 400);
    const rows = (await db.execute(sql`
      select t.*, lower(n.text) as name from title_name n join title t on t.id = n.title_id
      where lower(n.text) in (${sql.join(part.map((p) => sql`${p}`), sql`, `)}) and t.media = 'anime' and not t.nsfw and t.removed_at is null`)) as unknown as Row[];
    for (const r of rows) byName.set(r.name, [...(byName.get(r.name) ?? []), r]);
  }
  const mine = new Set(((await db.execute(sql`select title_id as id from entry where did = ${did}`)) as unknown as Array<{ id: number | string }>).map((r) => Number(r.id)));
  const matches: CrunchyMatch[] = [];
  const unmatched: string[] = [];
  const used = new Set<number>();
  for (const group of groups) {
    const label = group.seasonNumber && group.seasonNumber > 1 ? `${group.series}, season ${group.seasonNumber}` : group.series;
    const found = namesFor(group).map((name) => byName.get(name)).find((rows) => rows && rows.length > 0);
    // Several titles can share a name (a series and its film): the series first, then the best known.
    const row = found?.slice().sort((a, b) => Number(b.format === 'tv') - Number(a.format === 'tv') || b.popularity - a.popularity)[0];
    if (!row || used.has(Number(row.id))) {
      if (!row) unmatched.push(label);
      continue;
    }
    used.add(Number(row.id));
    const title = summarize(titleRowOf(row), []);
    matches.push({ from: label, title, ...crunchyStatus(group, title.total, title.totalFinal, now), have: mine.has(title.id) });
  }
  return { found: groups.length, matches, unmatched: unmatched.slice(0, 300) };
}

/** A raw row from `select t.*` in the shape `summarize` reads. */
function titleRowOf(r: Row): Parameters<typeof summarize>[0] {
  const s = (k: string) => (typeof r[k] === 'string' ? (r[k] as string) : null);
  const n = (k: string) => (typeof r[k] === 'number' ? (r[k] as number) : null);
  return {
    id: Number(r.id), media: 'anime', primarySource: s('primary_source') ?? '', sourceKey: s('source_key') ?? '', sourceUrl: s('source_url'), format: r.format,
    titleMain: s('title_main') ?? '', originalLanguage: s('original_language'), status: s('status') ?? '', year: n('year'), season: s('season'), startDate: s('start_date'),
    endDate: s('end_date'), episodes: n('episodes'), chapters: n('chapters'), volumes: n('volumes'), contentRating: s('content_rating'), nsfw: false, popularity: r.popularity,
    coverUrl: s('cover_url'), synopsis: s('synopsis'), synopsisRights: s('synopsis_rights'), firstSeenAt: new Date(0), lastSeenAt: new Date(0), removedAt: null,
  };
}

export type CrunchyPick = { titleId: number; status: Status; progress: number };
export const CRUNCHY_CHUNK = 100;

/**
 * Saves what the reader confirmed, a slice per request. A title already in the library is left
 * alone: Crunchyroll knows no scores or reviews, and writing over an entry would wipe them.
 */
export async function saveCrunchyroll(db: Db, session: OAuthSession, picks: CrunchyPick[], offset = 0): Promise<{ saved: number; failed: number; skipped: number; next: number | null }> {
  const part = picks.slice(offset, offset + CRUNCHY_CHUNK);
  const ids = part.map((p) => p.titleId);
  const ok = ids.length === 0 ? [] : ((await db.execute(sql`
    select t.id, exists (select 1 from entry e where e.did = ${session.did} and e.title_id = t.id) as have
    from title t where t.id in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)}) and t.media = 'anime' and t.removed_at is null`)) as unknown as Array<{ id: number | string; have: boolean }>);
  const fresh = new Set(ok.filter((r) => !r.have).map((r) => Number(r.id)));
  const toSave = part.filter((p) => fresh.has(p.titleId));
  const { saved, failed } = await saveMany(db, session, toSave.map((p) => ({ titleId: p.titleId, input: { status: p.status, progress: p.progress, score: null, review: null } })));
  return { saved, failed, skipped: part.length - toSave.length, next: offset + CRUNCHY_CHUNK < picks.length ? offset + CRUNCHY_CHUNK : null };
}
