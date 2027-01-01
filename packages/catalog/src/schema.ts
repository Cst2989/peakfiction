import { bigint, bigserial, boolean, date, index, integer, jsonb, pgEnum, pgTable, primaryKey, real, smallint, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const media = pgEnum('media', ['anime', 'manga']);

/**
 * Where catalog data comes from. Every row in every other table names its
 * source, so one source can be re-imported, relicensed or removed on its own.
 * The licences do not all mix, which is why nothing is merged across sources yet.
 */
export const dataSource = pgTable('data_source', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  url: text('url').notNull(),
  licence: text('licence').notNull(),
  licenceUrl: text('licence_url').notNull(),
  /** The credit line the licence asks for, shown in the app. */
  attribution: text('attribution').notNull(),
  /** Plain-language limits: commercial use, share-alike, third-party content. */
  notes: text('notes').notNull(),
});

export const title = pgTable(
  'title',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    media: media('media').notNull(),
    primarySource: text('primary_source').notNull().references(() => dataSource.id),
    /** The record's key inside its source. Stable across imports. */
    sourceKey: text('source_key').notNull(),
    sourceUrl: text('source_url'),
    /** TV, MOVIE, OVA… for anime; manga, manhwa, manhua, novel… for manga. Lower case. */
    format: text('format').notNull(),
    titleMain: text('title_main').notNull(),
    originalLanguage: text('original_language'),
    status: text('status').notNull(),
    year: smallint('year'),
    season: text('season'),
    startDate: text('start_date'),
    endDate: text('end_date'),
    episodes: integer('episodes'),
    chapters: integer('chapters'),
    volumes: integer('volumes'),
    contentRating: text('content_rating'),
    /** Adult content. Hidden unless the reader opts in. */
    nsfw: boolean('nsfw').notNull().default(false),
    /** Where the cover image is. Loaded by the person's browser straight from that site; we keep no copy. MangaBaka links contain {width} and {format}. */
    /**
     * How widely known the title is, for ordering lists within one medium. Manga: how many people rated it across
     * the sites MangaBaka tracks. Anime: released and listed on most sites first, then its score, since no dump counts anime ratings.
     * Set by import:ratings. Not comparable between anime and manga.
     */
    popularity: integer('popularity').notNull().default(0),
    coverUrl: text('cover_url'),
    synopsis: text('synopsis'),
    /** Who the synopsis text belongs to. "third-party" text comes from the catalog source and is shown with that source credited. */
    synopsisRights: text('synopsis_rights'),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    /** Set when the source no longer lists the record. Never deleted: people's entries point here. */
    removedAt: timestamp('removed_at', { withTimezone: true }),
  },
  (t) => [uniqueIndex('title_source_key').on(t.primarySource, t.sourceKey), index('title_media_year').on(t.media, t.year), index('title_media_popularity').on(t.media, t.popularity)],
);

export const titleName = pgTable(
  'title_name',
  {
    titleId: bigint('title_id', { mode: 'number' }).notNull().references(() => title.id, { onDelete: 'cascade' }),
    source: text('source').notNull().references(() => dataSource.id),
    position: integer('position').notNull(),
    text: text('text').notNull(),
    /** BCP 47 tag when the source knows it, such as "ja" or "ja-Latn". */
    lang: text('lang'),
    kind: text('kind', { enum: ['main', 'native', 'official', 'synonym'] }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.titleId, t.source, t.position] })],
);

export const titleExternalId = pgTable(
  'title_external_id',
  {
    titleId: bigint('title_id', { mode: 'number' }).notNull().references(() => title.id, { onDelete: 'cascade' }),
    source: text('source').notNull().references(() => dataSource.id),
    /** The other site, such as "myanimelist" or "anilist". */
    site: text('site').notNull(),
    externalId: text('external_id').notNull(),
  },
  (t) => [primaryKey({ columns: [t.titleId, t.site, t.externalId] }), index('title_external_lookup').on(t.site, t.externalId)],
);

export const titleTag = pgTable(
  'title_tag',
  {
    titleId: bigint('title_id', { mode: 'number' }).notNull().references(() => title.id, { onDelete: 'cascade' }),
    source: text('source').notNull().references(() => dataSource.id),
    tag: text('tag').notNull(),
    isGenre: boolean('is_genre').notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.titleId, t.source, t.tag] }), index('title_tag_tag').on(t.tag), index('title_tag_lower').on(sql`lower(tag)`, t.source)],
);

export const titleCredit = pgTable(
  'title_credit',
  {
    titleId: bigint('title_id', { mode: 'number' }).notNull().references(() => title.id, { onDelete: 'cascade' }),
    source: text('source').notNull().references(() => dataSource.id),
    role: text('role', { enum: ['author', 'artist', 'studio', 'producer'] }).notNull(),
    position: integer('position').notNull(),
    name: text('name').notNull(),
  },
  (t) => [primaryKey({ columns: [t.titleId, t.source, t.role, t.position] }), index('title_credit_name').on(sql`lower(name)`, t.source)],
);

export const importRun = pgTable('import_run', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  source: text('source').notNull().references(() => dataSource.id),
  /** The dump's own version or date. */
  version: text('version').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  finishedAt: timestamp('finished_at', { withTimezone: true }),
  seen: integer('seen').notNull().default(0),
  skipped: integer('skipped').notNull().default(0),
  removed: integer('removed').notNull().default(0),
  error: text('error'),
});

// ---------------------------------------------------------------------------
// People and their libraries. The source of truth for an entry is the record
// in its owner's repository (PDS). These tables are an index of those records,
// rebuilt from the network if lost.
// ---------------------------------------------------------------------------

/** An account we have seen: someone who signed in, or whose entries we indexed. */
export const actor = pgTable('actor', {
  did: text('did').primaryKey(),
  handle: text('handle'),
  displayName: text('display_name'),
  /** Their profile picture, as their own network serves it. */
  avatarUrl: text('avatar_url'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  /** When we first heard of them: their first sign-in, or their first record seen on the network. */
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const entry = pgTable(
  'entry',
  {
    did: text('did').notNull(),
    /** Record key in the owner's repository. Equal to the title's catalog key. */
    rkey: text('rkey').notNull(),
    titleId: bigint('title_id', { mode: 'number' }).notNull().references(() => title.id),
    status: text('status', { enum: ['inProgress', 'planned', 'completed', 'onHold', 'dropped'] }).notNull(),
    /** Episodes watched or chapters read. */
    progress: integer('progress').notNull().default(0),
    score: smallint('score'),
    review: text('review'),
    startedAt: timestamp('started_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
    cid: text('cid'),
    indexedAt: timestamp('indexed_at', { withTimezone: true }).notNull().defaultNow(),
    /**
     * Where this sits in the feed: when it happened, in milliseconds, plus a head start for
     * what kind of activity it is. Worked out when the entry is saved, so reading the feed
     * is a walk down one index however many entries there are.
     */
    feedRank: bigint('feed_rank', { mode: 'number' }).notNull().default(0),
    /** Part of an import burst, and not one of the three of it the feed shows. */
    feedHidden: boolean('feed_hidden').notNull().default(false),
    /** What the last save changed: 'added', 'status', 'progress', 'score' or 'review'. The feed words its line from this. */
    lastChange: text('last_change'),
    /** The progress before that save, when it was the progress that changed. */
    lastFrom: integer('last_from'),
  },
  (t) => [
    primaryKey({ columns: [t.did, t.rkey] }),
    index('entry_title').on(t.titleId),
    index('entry_updated').on(t.updatedAt),
    index('entry_did_updated').on(t.did, t.updatedAt),
    // Keys compared byte by byte, so the database and the server agree on the order of two entries with the same rank.
    index('entry_feed').on(t.feedRank, sql`did collate "C"`, sql`rkey collate "C"`).where(sql`not feed_hidden`),
    index('entry_did_feed').on(t.did, t.feedRank, sql`rkey collate "C"`).where(sql`not feed_hidden`),
  ],
);

/**
 * Who a person follows on Bluesky, copied from their own repository. We keep no follows of
 * our own: this only decides whose activity comes first in that person's feed.
 */
export const follow = pgTable(
  'follow',
  {
    did: text('did').notNull(),
    subject: text('subject').notNull(),
  },
  (t) => [primaryKey({ columns: [t.did, t.subject] })],
);

/** When a person's Bluesky follows were last copied. */
export const followSync = pgTable('follow_sync', {
  did: text('did').primaryKey(),
  syncedAt: timestamp('synced_at', { withTimezone: true }).notNull(),
  count: integer('count').notNull().default(0),
});

/** OAuth: a sign-in that has started and not finished. Short lived. */
export const oauthState = pgTable('oauth_state', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/** OAuth: the tokens that let the server write to one person's repository. Secret. */
export const oauthSession = pgTable('oauth_session', {
  did: text('did').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** A signed-in browser or phone. Only a hash of the token is stored. */
export const appSession = pgTable(
  'app_session',
  {
    tokenHash: text('token_hash').primaryKey(),
    did: text('did').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('app_session_did').on(t.did)],
);

/** One-time code that hands a finished sign-in from the browser to the phone app. */
export const loginCode = pgTable('login_code', {
  codeHash: text('code_hash').primaryKey(),
  did: text('did').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

/**
 * An assistant app (such as Claude) that registered itself to ask people for access. Anyone may register,
 * so a row here grants nothing: it only fixes where an approved sign-in may be sent back to.
 */
export const agentClient = pgTable('agent_client', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  redirectUris: jsonb('redirect_uris').$type<string[]>().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/** One-time code given to an assistant after its owner approved access. Only a hash is stored. */
export const agentCode = pgTable('agent_code', {
  codeHash: text('code_hash').primaryKey(),
  clientId: text('client_id').notNull(),
  did: text('did').notNull(),
  redirectUri: text('redirect_uri').notNull(),
  challenge: text('challenge').notNull(),
  scope: text('scope').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

/**
 * What an approved assistant holds: a short-lived access token and a longer-lived one to renew it.
 * Only hashes are stored. `grantId` ties the pair to one approval, so removing a connection removes both.
 */
export const agentToken = pgTable(
  'agent_token',
  {
    tokenHash: text('token_hash').primaryKey(),
    /** 'spent' is a renewal token that was already used: kept until its date so that a second use can be noticed. */
    kind: text('kind', { enum: ['access', 'refresh', 'spent'] }).notNull(),
    grantId: text('grant_id').notNull(),
    clientId: text('client_id').notNull(),
    did: text('did').notNull(),
    scope: text('scope').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [index('agent_token_did').on(t.did), index('agent_token_grant').on(t.grantId)],
);

/** Small named values the workers keep between runs, such as how far the network indexer has read. */
export const workerState = pgTable('worker_state', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/**
 * What other sites' users scored a title, on a 0 to 10 scale, as published in the open dumps we load.
 * `site` is one of the sites in title_external_id, or `combined` for the dump's own average across sites.
 */
export const titleRating = pgTable(
  'title_rating',
  {
    titleId: bigint('title_id', { mode: 'number' }).notNull().references(() => title.id, { onDelete: 'cascade' }),
    site: text('site').notNull(),
    score: real('score').notNull(),
    /** How many ratings went into it, when the dump says. */
    votes: integer('votes'),
  },
  (t) => [primaryKey({ columns: [t.titleId, t.site] })],
);

/** A person's goal for one year: the index of an app.peakfiction.goal record in their repository. */
export const goal = pgTable(
  'goal',
  {
    did: text('did').notNull(),
    year: integer('year').notNull(),
    /** Anime to finish that year, or null for no anime goal. */
    anime: integer('anime'),
    manga: integer('manga'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
    cid: text('cid'),
    indexedAt: timestamp('indexed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.did, t.year] }), index('goal_year').on(t.year)],
);

/** A person's list of titles: the index of an app.peakfiction.list record in their repository. */
export const list = pgTable(
  'list',
  {
    did: text('did').notNull(),
    rkey: text('rkey').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    /** The owner asked that it not be shown to others. The record itself is still public on the network. */
    hidden: boolean('hidden').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
    cid: text('cid'),
    indexedAt: timestamp('indexed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.did, t.rkey] }), index('list_did_updated').on(t.did, t.updatedAt), index('list_public_updated').on(t.updatedAt).where(sql`not hidden`)],
);

/** The titles of a list, in order. Titles that are not in the catalog are left out of the index. */
export const listItem = pgTable(
  'list_item',
  {
    did: text('did').notNull(),
    rkey: text('rkey').notNull(),
    position: integer('position').notNull(),
    titleId: bigint('title_id', { mode: 'number' }).notNull().references(() => title.id),
    note: text('note'),
  },
  (t) => [primaryKey({ columns: [t.did, t.rkey, t.position] }), index('list_item_title').on(t.titleId)],
);

/**
 * How one title relates to another, as the open dumps we load say: a sequel, a side story,
 * the anime of a manga. One row per direction. `kind` describes `relatedId` as seen from
 * `titleId`: "sequel" means the related title is the sequel.
 */
export const titleRelation = pgTable(
  'title_relation',
  {
    titleId: bigint('title_id', { mode: 'number' }).notNull().references(() => title.id),
    relatedId: bigint('related_id', { mode: 'number' }).notNull().references(() => title.id),
    kind: text('kind').notNull(),
  },
  (t) => [primaryKey({ columns: [t.titleId, t.relatedId] })],
);

/**
 * How many anime and how many manga carry each tag, in lower case. Recommendations use it to
 * tell a telling tag ("time travel") from a common one ("comedy"). Filled by import:ratings.
 */
export const tagStat = pgTable('tag_stat', {
  tag: text('tag').primaryKey(),
  anime: integer('anime').notNull().default(0),
  manga: integer('manga').notNull().default(0),
});

/**
 * Every tag with the titles that carry it, ready ordered: "the best known sports manga" is then
 * read straight off the index. Worked out from title_tag and title, which stay the truth.
 * Adult and removed titles are left out. Rebuilt by `refreshTagTitles` after an import.
 */
export const tagTitle = pgTable('tag_title', {
  media: media('media').notNull(),
  /** In lower case. */
  tag: text('tag').notNull(),
  popularity: integer('popularity').notNull(),
  titleId: bigint('title_id', { mode: 'number' }).notNull(),
  finished: boolean('finished').notNull(),
}, (t) => [uniqueIndex('tag_title_walk').on(t.media, t.tag, t.popularity.desc(), t.titleId)]);

/** How many times a person used the paid model on a day (UTC, YYYY-MM-DD), so one person cannot run up the bill. */
export const aiUse = pgTable('ai_use', {
  did: text('did').notNull(),
  day: text('day').notNull(),
  count: integer('count').notNull().default(0),
}, (t) => [primaryKey({ columns: [t.did, t.day] })]);

/**
 * News the imports notice: a manga whose chapter count went up, an anime that started airing.
 * Home turns these into "new chapter is out" for the people who follow the title.
 * Written only when an import changes a title it already knew, so a first import makes none.
 */
export const releaseEvent = pgTable(
  'release_event',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    titleId: bigint('title_id', { mode: 'number' }).notNull().references(() => title.id, { onDelete: 'cascade' }),
    kind: text('kind', { enum: ['chapters', 'airing'] }).notNull(),
    /** For chapters: the count before and after. */
    fromCount: integer('from_count'),
    toCount: integer('to_count'),
    at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('release_event_title_at').on(t.titleId, t.at), index('release_event_at').on(t.at)],
);


/** Accounts kept out: nothing of theirs is indexed and they cannot sign in. For spam and abuse. */
export const blocked = pgTable('blocked', {
  did: text('did').primaryKey(),
  reason: text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/** How many requests of one kind one caller made in one minute, so every copy of the server counts together. */
export const rateHit = pgTable('rate_hit', {
  key: text('key').notNull(),
  /** The minute, as minutes since 1970. */
  slot: bigint('slot', { mode: 'number' }).notNull(),
  count: integer('count').notNull().default(0),
}, (t) => [primaryKey({ columns: [t.key, t.slot] }), index('rate_hit_slot').on(t.slot)]);

/**
 * How many times a feature was used on one day. Plain totals: no account, address or device is
 * stored with them, so they say what is used and never who used it.
 */
export const usageCount = pgTable('usage_count', {
  /** The day, in UTC. */
  day: date('day').notNull(),
  /** What happened, such as "import". */
  event: text('event').notNull(),
  /** Which kind, such as "anilist". Empty when there is only one kind. */
  detail: text('detail').notNull().default(''),
  count: integer('count').notNull().default(0),
}, (t) => [primaryKey({ columns: [t.day, t.event, t.detail] })]);

/**
 * An account that has signed in here. One row per person, however much they use the app: what we
 * need to say how many people there are, how many come back, and where they came from.
 */
export const member = pgTable('member', {
  did: text('did').primaryKey(),
  joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  /** The day they first signed in, in UTC. */
  joinedDay: date('joined_day').notNull(),
  /** The last day they opened the app. Null for someone who joined before this was kept. */
  lastDay: date('last_day'),
  /** How many different days they have opened the app. */
  activeDays: integer('active_days').notNull().default(0),
  /** Where they came from, when a link or the referring site said: "reddit", "bsky.app". Never a full address. */
  source: text('source'),
}, (t) => [index('member_joined_day').on(t.joinedDay), index('member_last_day').on(t.lastDay)]);

/** A day on which a member opened the app. One row per member per day, whatever they did that day. */
export const memberDay = pgTable('member_day', {
  did: text('did').notNull(),
  day: date('day').notNull(),
}, (t) => [primaryKey({ columns: [t.did, t.day] }), index('member_day_day').on(t.day)]);

/** Which features a member has used: one row per member per feature, not one per use. */
export const memberFeature = pgTable('member_feature', {
  did: text('did').notNull(),
  event: text('event').notNull(),
  firstDay: date('first_day').notNull(),
  lastDay: date('last_day').notNull(),
  /** On how many different days. */
  days: integer('days').notNull().default(1),
  uses: integer('uses').notNull().default(1),
}, (t) => [primaryKey({ columns: [t.did, t.event] }), index('member_feature_event').on(t.event)]);
