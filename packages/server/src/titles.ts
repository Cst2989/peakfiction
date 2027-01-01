import { and, asc, desc, eq, schema, sql, coverSrc, coverSrcLarge } from '@peakfiction/catalog';
import { KITSU_RIGHTS, fillSynopses } from './synopsis';
import type { Db } from '@peakfiction/catalog';
import type { Media } from './lexicon';

const { title, titleName, titleTag, titleCredit, titleExternalId, dataSource, titleRating } = schema;

export type TitleSummary = {
  id: number;
  /** Stable across database rebuilds. Used as the record key of entries. */
  key: string;
  media: Media;
  format: string;
  title: string;
  nativeTitle: { text: string; lang: string } | null;
  year: number | null;
  /** Episodes for anime, chapters for manga. Null when unknown or still running. */
  total: number | null;
  volumes: number | null;
  /** False while a title is still coming out: `total` is then only how many exist so far, and may be out of date. */
  totalFinal: boolean;
  /** A loadable link to the cover, or null when we have none. */
  cover: string | null;
};

/** A title's name as it can sit in a link: lower-case Latin letters, digits and dashes. Empty when nothing of the name survives. */
export function slugOf(name: string): string {
  return name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’.!?:]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
}

/** The English name when the catalog knows one, else the main title. */
export function englishNameOf(main: string, names: ReadonlyArray<{ text: string; lang: string | null; kind: string }>): string {
  const en = names.filter((n) => n.lang === 'en' && slugOf(n.text) !== '');
  return (en.find((n) => n.kind === 'main') ?? en.find((n) => n.kind === 'official') ?? (slugOf(main) === '' ? en[0] : undefined))?.text ?? main;
}

/** The address of a title's page: its number, then its name so a shared link says what it is. */
export const titlePath = (id: number, slug: string): string => (slug ? `/title/${id}-${slug}` : `/title/${id}`);

export type TitleDetail = TitleSummary & {
  /** The English name when the catalog knows one, else the main title. */
  englishTitle: string;
  /** The page's own address, with the name in it. */
  path: string;
  status: string;
  otherTitles: string[];
  genres: string[];
  credits: Array<{ role: string; name: string }>;
  externalIds: Array<{ site: string; id: string }>;
  adult: boolean;
  /** What the title is about, as the catalog source gives it, with the origin it names. Null when the source has none. */
  description: string | null;
  /** Where the description comes from when it is not the catalog source: "Kitsu", or "the manga" for an anime that borrows it. */
  descriptionFrom: string | null;
  /** A sharper cover for the title page. May not exist: fall back to `cover`. */
  coverLarge: string | null;
  /** What other sites' users scored it, out of 10. `combined` is the source's own average across sites. */
  /** Finer labels than genres, such as "time travel". Up to 40, in alphabetical order: the catalog does not say which matter most. */
  tags: string[];
  ratings: Array<{ site: string; score: number; votes: number | null }>;
  /** Sequels, prequels, side stories and the manga or anime version, nearest first. */
  related: RelatedTitle[];
  source: { name: string; url: string; licence: string; attribution: string };
};

export const titleKey = (row: { primarySource: string; sourceKey: string }): string => `${row.primarySource}:${row.sourceKey}`;

export function splitTitleKey(key: string): { source: string; sourceKey: string } | null {
  const at = key.indexOf(':');
  return at > 0 && at < key.length - 1 ? { source: key.slice(0, at), sourceKey: key.slice(at + 1) } : null;
}

type TitleRow = typeof title.$inferSelect;
type NameRow = { text: string; lang: string | null; kind: string };

const nativeOf = (names: readonly NameRow[]) => {
  const n = names.find((x) => x.kind === 'native' && x.lang);
  return n?.lang ? { text: n.text, lang: n.lang } : null;
};

// A native title that only repeats the main one adds nothing.
const distinctNative = (row: TitleRow, names: readonly NameRow[]) => {
  const n = nativeOf(names);
  return n && n.text.trim().toLowerCase() !== row.titleMain.trim().toLowerCase() ? n : null;
};

/** Statuses after which no more episodes or chapters appear. */
const ENDED = ['finished', 'completed', 'cancelled'];
export const isEnded = (status: string): boolean => ENDED.includes(status);

export const summarize = (row: TitleRow, names: readonly NameRow[]): TitleSummary => ({
  id: row.id,
  key: titleKey(row),
  media: row.media,
  format: row.format,
  title: row.titleMain,
  nativeTitle: distinctNative(row, names),
  year: row.year,
  total: row.media === 'anime' ? row.episodes : row.chapters,
  totalFinal: isEnded(row.status),
  cover: coverSrc(row.coverUrl),
  volumes: row.volumes,
});

export async function findTitleByKey(db: Db, key: string): Promise<TitleRow | null> {
  const parts = splitTitleKey(key);
  if (!parts) return null;
  const [row] = await db.select().from(title).where(and(eq(title.primarySource, parts.source), eq(title.sourceKey, parts.sourceKey)));
  return row ?? null;
}

export async function getTitleRow(db: Db, id: number): Promise<TitleRow | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null;
  const [row] = await db.select().from(title).where(eq(title.id, id));
  return row ?? null;
}

export async function externalIdsOf(db: Db, id: number): Promise<Array<{ site: string; id: string }>> {
  const rows = await db.select({ site: titleExternalId.site, id: titleExternalId.externalId }).from(titleExternalId).where(eq(titleExternalId.titleId, id)).orderBy(asc(titleExternalId.site));
  return rows;
}

export type RelatedTitle = { title: TitleSummary; /** How it relates, in words, when the source says: "Sequel", "Side story". Null when it only says they are related. */ relation: string | null };

const RELATION_WORDS: Readonly<Record<string, string>> = {
  sequel: 'Sequel', prequel: 'Prequel', side_story: 'Side story', spin_off: 'Spin-off', alternative: 'Alternative version',
  adaptation: 'Adaptation', source: 'Original', parent: 'Main story', remake: 'Remake',
};
// Full works before extras, so a season or a film is not buried under its specials.
const FORMAT_ORDER: Readonly<Record<string, number>> = { tv: 0, movie: 1, ona: 2, ova: 3, special: 4 };

/**
 * Titles connected to this one, following relations up to three steps: season one reaches
 * season three through season two, and the manga through whichever season is linked to it.
 * Only a series or a film is stepped through: specials such as music videos are linked to
 * several unrelated shows at once and would pull those in.
 * Titles one step away come first. Adult titles only show on an adult title's page.
 */
export async function listRelated(db: Db, row: TitleRow, limit = 60): Promise<RelatedTitle[]> {
  const found = (await db.execute(sql`
    with recursive walk(id, depth) as (
      select r.related_id, 1 from title_relation r where r.title_id = ${row.id}
      union
      select r.related_id, w.depth + 1 from walk w
      join title via on via.id = w.id and (via.media = 'manga' or via.format in ('tv', 'movie'))
      join title_relation r on r.title_id = w.id where w.depth < 3 and r.related_id <> ${row.id}
    ),
    nearest as (select id, min(depth) as depth from walk where id <> ${row.id} group by id)
    select n.id, n.depth, d.kind
    from nearest n
    join title t on t.id = n.id and t.removed_at is null and (${row.nsfw} or not t.nsfw)
    left join title_relation d on d.title_id = ${row.id} and d.related_id = n.id
    order by n.depth, t.year nulls last, t.id
    limit ${limit}`)) as unknown as Array<{ id: number | string; depth: number; kind: string | null }>;
  if (found.length === 0) return [];
  const ids = found.map((f) => Number(f.id));
  const rows = await db.select().from(title).where(sql`${title.id} in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const out: Array<RelatedTitle & { depth: number; row: TitleRow }> = [];
  for (const f of found) {
    const r = byId.get(Number(f.id));
    if (r) out.push({ title: summarize(r, []), relation: f.kind ? RELATION_WORDS[f.kind] ?? null : null, depth: f.depth, row: r });
  }
  const order = (r: TitleRow) => FORMAT_ORDER[r.format] ?? 2;
  out.sort((a, b) => order(a.row) - order(b.row) || (a.row.year ?? 9999) - (b.row.year ?? 9999) || a.row.id - b.row.id);
  return out.map(({ title: t, relation }) => ({ title: t, relation }));
}

/**
 * A description as plain text: links become their words, markup goes, blank runs collapse.
 * The "(Source: …)" line many end with is kept, since it says where the words come from.
 */
export function cleanDescription(raw: string | null): string | null {
  if (!raw) return null;
  const text = raw
    .replace(/\[([^\]]+)\]\((?:https?:)?[^)]*\)/g, '$1')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]{1,200}>/g, '')
    .replace(/[*_~]{2,}/g, '')
    // Single markers around a run of words, as in *Source: Viz Media*. A lone asterisk or a snake_case word stays.
    .replace(/(^|[\s(])([*_])(?=\S)([^*_\n]{1,200}?\S)\2(?=$|[\s).,;:!?])/gm, '$1$3')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return text.length >= 20 ? text.slice(0, 4000) : null;
}

/** Everything the title page shows. */
/**
 * What a title is about, and where the words come from when that is not the catalog source.
 * An anime with no text of its own borrows the description of the manga it was made from.
 */
async function descriptionFor(db: Db, row: TitleRow): Promise<{ text: string | null; from: string | null }> {
  const own = cleanDescription(row.synopsis);
  if (own) return { text: own, from: row.synopsisRights === KITSU_RIGHTS ? 'Kitsu' : null };
  if (row.media !== 'anime') return { text: null, from: null };
  const [other] = (await db.execute(sql`
    select m.synopsis from title_relation r join title m on m.id = r.related_id
    where r.title_id = ${row.id} and m.media = 'manga' and m.synopsis is not null and m.synopsis <> '' and not m.nsfw
    order by (r.kind in ('source', 'adaptation')) desc, m.popularity desc limit 1`)) as unknown as Array<{ synopsis: string }>;
  const borrowed = other ? cleanDescription(other.synopsis) : null;
  return borrowed ? { text: borrowed, from: 'the manga' } : { text: null, from: null };
}

export async function getTitleDetail(db: Db, id: number): Promise<TitleDetail | null> {
  let row = await getTitleRow(db, id);
  if (!row || row.removedAt) return null;
  // The anime catalog has no descriptions: the first visit fetches one and keeps it.
  if (row.media === 'anime' && (row.synopsis === null || row.synopsisRights === KITSU_RIGHTS)) {
    await fillSynopses(db, [id]);
    row = (await getTitleRow(db, id)) ?? row;
  }
  const told = await descriptionFor(db, row);
  // One query for everything around the title row. The database is an ocean away from the
  // server, so each extra question costs a round trip the reader waits for.
  const [parts] = (await db.execute(sql`
    select
      (select coalesce(json_agg(json_build_object('text', n.text, 'lang', n.lang, 'kind', n.kind) order by n.position), '[]'::json) from title_name n where n.title_id = ${id}) as names,
      (select coalesce(json_agg(distinct g.tag), '[]'::json) from title_tag g where g.title_id = ${id} and g.is_genre) as genres,
      (select coalesce(json_agg(distinct g.tag), '[]'::json) from title_tag g where g.title_id = ${id} and not g.is_genre) as tags,
      (select coalesce(json_agg(json_build_object('role', c.role, 'name', c.name) order by c.role, c.position), '[]'::json) from title_credit c where c.title_id = ${id}) as credits,
      (select coalesce(json_agg(json_build_object('site', x.site, 'id', x.external_id) order by x.site), '[]'::json) from title_external_id x where x.title_id = ${id}) as external_ids,
      (select coalesce(json_agg(json_build_object('site', r.site, 'score', r.score, 'votes', r.votes) order by r.site), '[]'::json) from title_rating r where r.title_id = ${id}) as ratings,
      (select json_build_object('name', d.name, 'url', d.url, 'licence', d.licence, 'attribution', d.attribution) from data_source d where d.id = ${row.primarySource}) as source
  `)) as unknown as Array<{
    names: Array<{ text: string; lang: string | null; kind: (typeof titleName.$inferSelect)['kind'] }>;
    genres: string[];
    tags: string[];
    credits: Array<{ role: string; name: string }>;
    external_ids: Array<{ site: string; id: string }>;
    ratings: Array<{ site: string; score: number; votes: number | null }>;
    source: { name: string; url: string; licence: string; attribution: string } | null;
  }>;
  const source = parts?.source;
  if (!parts || !source) return null;
  const { names, credits } = parts;
  // Nothing that has not come out yet has a real rating: the sources carry placeholder scores for those.
  const ratings = row.status === 'upcoming' ? [] : parts.ratings;
  const externalIds = parts.external_ids;
  const tags = parts.genres.map((tag) => ({ tag }));
  const summary = summarize(row, names);
  const seen = new Set([summary.title.toLowerCase(), summary.nativeTitle?.text.toLowerCase() ?? '']);
  const otherTitles: string[] = [];
  for (const n of names) {
    const k = n.text.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    // Names in Latin script first: they are the ones an English reader may know the title by.
    if (/^[\p{Script=Latin}\p{N}\p{P}\p{Zs}]+$/u.test(n.text) && otherTitles.length < 6) otherTitles.push(n.text);
  }
  const englishTitle = englishNameOf(row.titleMain, names);
  return {
    ...summary,
    englishTitle,
    path: titlePath(row.id, slugOf(englishTitle)),
    status: row.status,
    otherTitles,
    genres: tags.map((t) => t.tag).slice(0, 12),
    tags: parts.tags.slice(0, 40),
    credits: credits.slice(0, 12),
    externalIds,
    adult: row.nsfw,
    description: told.text,
    descriptionFrom: told.from,
    coverLarge: coverSrcLarge(row.coverUrl),
    ratings,
    related: await listRelated(db, row),
    source,
  };
}

const SEASONS = ['winter', 'spring', 'summer', 'fall'] as const;

/** The anime season a date falls in: winter is January to March, and so on. */
export function seasonOf(date: Date): { season: (typeof SEASONS)[number]; year: number; label: string } {
  const season = SEASONS[Math.floor(date.getUTCMonth() / 3)] ?? 'winter';
  const year = date.getUTCFullYear();
  return { season, year, label: `${season.charAt(0).toUpperCase()}${season.slice(1)} ${year}` };
}

/**
 * Anime airing this season. There is no popularity number we may use, so the
 * order is by how many other sites list the title: a rough sign of how well known it is.
 */
export async function listSeason(db: Db, now = new Date(), limit = 24): Promise<{ label: string; titles: TitleSummary[] }> {
  const { season, year, label } = seasonOf(now);
  const rows = await db
    .select({ row: title })
    .from(title)
    .where(and(eq(title.media, 'anime'), eq(title.year, year), eq(title.season, season), eq(title.nsfw, false), eq(title.format, 'tv'), sql`${title.removedAt} is null`))
    .orderBy(sql`(select count(*) from title_external_id e where e.title_id = ${title.id}) desc`, asc(title.id))
    .limit(limit);
  return { label, titles: rows.map((r) => summarize(r.row, [])) };
}

/** Widely known titles with a cover, for the welcome page's pictures. The same for everyone. */
/** `stats` are counted, never rounded up: how many titles the catalog holds, and how many people and entries Peak Fiction has seen. */
export type Showcase = { anime: TitleSummary[]; manga: TitleSummary[]; stats: { anime: number; manga: number; members: number; entries: number } };
/** A later season, a part or a film of something: the welcome page shows a series once, by its first entry. */
const SEQUEL = /\b(season|part|movie|film|ova|special|recap|\d+(st|nd|rd|th))\b|-hen\b|:\s*the\s+/i;
export async function listShowcase(db: Db): Promise<Showcase> {
  const top = async (media: 'anime' | 'manga', limit: number): Promise<TitleSummary[]> => {
    const rows = await db
      .select({ row: title })
      .from(title)
      .where(and(eq(title.media, media), eq(title.nsfw, false), sql`${title.coverUrl} is not null`, sql`${title.removedAt} is null`, media === 'anime' ? eq(title.format, 'tv') : sql`true`))
      .orderBy(desc(title.popularity), asc(title.id))
      .limit(limit * 6);
    // One entry per series: a second season opens with the same words as the first.
    const seen = new Set<string>();
    const kept = rows.filter((r) => {
      if (SEQUEL.test(r.row.titleMain)) return false;
      const stem = r.row.titleMain.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 2).join(' ');
      if (seen.has(stem)) return false;
      seen.add(stem);
      return true;
    }).slice(0, limit);
    if (kept.length === 0) return [];
    // A visitor who has never used the app knows these by their English names.
    const ids = kept.map((r) => r.row.id);
    const names = await db.select().from(titleName).where(sql`${titleName.titleId} in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`);
    return kept.map((r) => {
      const own = names.filter((n) => n.titleId === r.row.id);
      return { ...summarize(r.row, []), title: englishNameOf(r.row.titleMain, own) };
    });
  };
  const count = async (query: ReturnType<typeof sql>): Promise<number> => {
    const [found] = (await db.execute(query)) as unknown as Array<{ n: number | string }>;
    return Number(found?.n ?? 0);
  };
  // The catalog holds hundreds of thousands of titles, and counting them one by one took the database
  // up to six seconds: the whole wait on a first visit. Its own estimate of the same count comes back
  // at once and is right to within about a percent, so it is shown rounded down to the hundred.
  const about = async (query: ReturnType<typeof sql>): Promise<number> => {
    const [found] = (await db.execute(sql`explain (format json) ${query}`)) as unknown as Array<Record<string, unknown>>;
    const plan: unknown = found ? Object.values(found)[0] : null;
    const first: unknown = Array.isArray(plan) ? plan[0] : typeof plan === 'string' ? (JSON.parse(plan) as unknown[])[0] : null;
    const rows = typeof first === 'object' && first !== null && 'Plan' in first && typeof first.Plan === 'object' && first.Plan !== null && 'Plan Rows' in first.Plan ? Number(first.Plan['Plan Rows']) : 0;
    return Number.isFinite(rows) ? Math.floor(rows / 100) * 100 : 0;
  };
  const [anime, manga, animeCount, mangaCount, members, entries] = await Promise.all([
    top('anime', 14),
    top('manga', 10),
    about(sql`select 1 from title where media = 'anime' and removed_at is null`),
    about(sql`select 1 from title where media = 'manga' and removed_at is null`),
    count(sql`select count(distinct did) as n from entry`),
    count(sql`select count(*) as n from entry`),
  ]);
  return { anime, manga, stats: { anime: animeCount, manga: mangaCount, members, entries } };
}

export async function listSources(db: Db) {
  const rows = await db.select().from(dataSource).orderBy(asc(dataSource.name));
  return rows.map((r) => ({ name: r.name, url: r.url, licence: r.licence, licenceUrl: r.licenceUrl, attribution: r.attribution }));
}
