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
export type CrunchyMatch = {
  from: string;
  title: TitleSummary;
  /** What the entry will say after the import. */
  status: Status;
  progress: number;
  /** 'add': not in the library yet. 'update': there, but Crunchyroll is further along. 'keep': there and at least as far, so left alone. */
  action: 'add' | 'update' | 'keep';
  /** Where the library entry stands now, when there is one. */
  was: number | null;
  /** The score the library entry already has. Null when there is no entry or no score. */
  score: number | null;
};

/**
 * An entry that already exists is never doubled and never moved back. It only moves forward,
 * when Crunchyroll has seen more episodes than the library knows. Null means leave it alone.
 */
export function mergeCrunchy(have: { status: Status; progress: number }, seen: { status: Status; progress: number }): { status: Status; progress: number } | null {
  if (seen.progress <= have.progress) return null;
  // Finishing is news. Otherwise the reader's own word for the title stands, except a plan, which has plainly started.
  const status = seen.status === 'completed' ? 'completed' : have.status === 'planned' ? seen.status : have.status;
  return { status, progress: seen.progress };
}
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
  const mine = new Map(((await db.execute(sql`select title_id as id, status, progress, score from entry where did = ${did}`)) as unknown as Array<{ id: number | string; status: Status; progress: number; score: number | null }>).map((r) => [Number(r.id), { status: r.status, progress: Number(r.progress), score: r.score }]));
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
    const seen = crunchyStatus(group, title.total, title.totalFinal, now);
    const have = mine.get(title.id);
    const merged = have ? mergeCrunchy(have, seen) : null;
    matches.push(have
      ? { from: label, title, status: (merged ?? have).status, progress: (merged ?? have).progress, action: merged ? 'update' : 'keep', was: have.progress, score: have.score }
      : { from: label, title, ...seen, action: 'add', was: null, score: null });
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

export type CrunchyPick = { titleId: number; status: Status; progress: number; /** A score the reader gave in the preview. */ score?: number | null };
// Small on purpose: each title is several database calls and one write to the reader's account, and a request has a time limit.
export const CRUNCHY_CHUNK = 20;

/**
 * Saves what the reader confirmed, a slice per request. Each title has one entry, so sending
 * the same history twice adds nothing twice. An entry already in the library keeps its score
 * and review, and only moves forward when Crunchyroll has seen more of the show. A score given
 * in the preview is saved with a new entry, and fills in an existing one that has none.
 */
export async function saveCrunchyroll(db: Db, session: OAuthSession, picks: CrunchyPick[], offset = 0): Promise<{ saved: number; failed: number; skipped: number; next: number | null }> {
  const part = picks.slice(offset, offset + CRUNCHY_CHUNK);
  const ids = [...new Set(part.map((p) => p.titleId))];
  type Found = { id: number | string; status: Status | null; progress: number | null; score: number | null; review: string | null };
  const rows = ids.length === 0 ? [] : ((await db.execute(sql`
    select t.id, e.status, e.progress, e.score, e.review
    from title t left join entry e on e.title_id = t.id and e.did = ${session.did}
    where t.id in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)}) and t.media = 'anime' and t.removed_at is null`)) as unknown as Found[]);
  const known = new Map(rows.map((r) => [Number(r.id), r]));
  const toSave: Parameters<typeof saveMany>[2] = [];
  const done = new Set<number>();
  for (const p of part) {
    const row = known.get(p.titleId);
    if (!row || done.has(p.titleId)) continue;
    done.add(p.titleId);
    if (row.status === null) {
      toSave.push({ titleId: p.titleId, input: { status: p.status, progress: p.progress, score: p.score ?? null, review: null } });
      continue;
    }
    const have = { status: row.status, progress: Number(row.progress ?? 0) };
    const merged = mergeCrunchy(have, p);
    const scored = row.score === null && p.score != null;
    if (merged || scored) toSave.push({ titleId: p.titleId, input: { ...(merged ?? have), score: row.score ?? p.score ?? null, review: row.review } });
  }
  const { saved, failed } = await saveMany(db, session, toSave);
  return { saved, failed, skipped: part.length - toSave.length, next: offset + CRUNCHY_CHUNK < picks.length ? offset + CRUNCHY_CHUNK : null };
}
