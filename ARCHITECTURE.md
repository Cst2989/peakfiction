# Peak Fiction architecture

Anime and manga tracker on AT Protocol. One component library, two apps.

## Layout

```
apps/web          Next.js (App Router). Web, mobile web and desktop.
apps/mobile       Expo Router. iOS and Android.
packages/tokens   tokens.json -> tokens.ts + tokens.css (generated)
packages/ui       style engine, primitives, components, shared screens
tools             screenshot and comparison scripts used to check the apps
prompts           the build brief for the UI library
```

Route files are per app and stay thin: each one renders a shared screen from `packages/ui`.

## Tokens

`packages/tokens/tokens.json` is copied from the design system (see `SOURCE.txt`). Never edit it by hand.
`pnpm --filter @peakfiction/tokens gen` writes `src/tokens.ts` (typed values plus the `t` references used in
style files) and `src/tokens.css` (custom properties, dark by default, light under `[data-theme="light"]`
or the system setting).

## Style engine (`packages/ui/src/engine`)

No styling library. One `*.styles.ts` file per component:

```ts
export const styles = defineStyles('Button', { slots, variants, compoundVariants, states, media });
const s = useStyles(styles, { variant, size }); // s.root, s.label are opaque refs
```

- `defineStyles` flattens a definition into an ordered rule list. That order is the merge order on every
  platform: base, variants, compound variants, media (md then lg), states last.
- Web (`useStyles.ts`, `css.ts`): `pnpm --filter @peakfiction/ui css` evaluates every styles file and writes
  one static `ui.css`. Tokens become `var(--token)`, breakpoints become media queries, states become
  pseudo-classes on the `root` slot. At runtime `useStyles` only returns class names. No hooks, no
  runtime styling.
- Native (`useStyles.native.ts`, `native.ts`): resolves tokens for the active theme and breakpoint into
  style objects, cached per theme, breakpoint and variant selection. `Pressable` tracks pressed, focused
  and disabled and shares them with child slots through context.
- Only the properties in `StyleDecl` (`types.ts`) are allowed. They behave the same on both platforms.
  Web elements get a reset (`base.css`) so they lay out like React Native views.
- Components never pass interaction states and never read a style ref.

Platform files: the plain file is web (`Box.tsx`), the `.native.tsx` file is native. Metro picks `.native`
automatically and Next.js needs no resolver config. Only `engine` and `primitives` have platform files.

## Primitives and components

Primitives: `Box`, `Text`, `Pressable`, `Icon`, `ScrollView`, `LinkProvider`. One accessibility prop API
(`primitives/types.ts`) maps to ARIA on web and to React Native accessibility props on native. `testID`
works on both, so the same selectors drive every platform.

Components so far: `Button`, `AppNav` (bottom bar below 1024px, sidebar from 1024px), `AppShell`.
Shared screens: `TabScreen` placeholder for the five tabs.

Links: the library does not import a router. Each app injects one through `LinkProvider`.

Fonts: both apps load the same Manrope, Unbounded and JetBrains Mono files from `@expo-google-fonts/*`.
Web copies them into `public/fonts` (`apps/web/scripts/copy-fonts.mjs`).

## Commands

```
pnpm gen                       regenerate tokens and ui.css
pnpm web                       Next.js on http://localhost:3100
pnpm mobile                    Expo dev server (Expo Go on a simulator or emulator)
pnpm --filter @peakfiction/ui test
pnpm typecheck
```

## Open decisions

- Tokens missing from the design system: control border width (1.5), small control height (36),
  button text sizes (14, 13), button icon size (18). They are raw numbers in `Button.styles.ts` for now.
- CJK fonts: system fonts for now on every platform. Bundling Noto Sans JP, KR, SC and TC is undecided.
- Hover styles are not wired yet: states are global per component, and hover differs per Button variant.
- Catalog source: no licensed source covers the full catalog. Not started.

## Layout and density (added 2026-12-20)

- Below 1024px: bottom tab bar, one column, touch-sized controls (44px, small 36px).
- From 1024px: a top bar (wordmark, text links, Search drawn as a field), content centred at
  `content-max`, pointer-sized controls (36px, small 32px). Home is three columns: your progress,
  the feed, and discovery. This replaces the 240px sidebar in the design system README.
- Colour budget per screen region: one summit element. Section names are small and muted so titles lead.
- `packages/tokens/tokens.additions.json` holds tokens the app needs that the design system lacks.
  The generator merges it over `tokens.json`. Move each into the design system, then delete it here.
- `screens/home/sample.ts` is sample data, not a catalog. Covers are drawn placeholders (`CoverArt`).
- Component gallery: `/dev/gallery` on web, `/gallery` in the mobile app.

## Catalog (added 2026-12-20)

`packages/catalog` holds the Postgres schema (Drizzle) and the importers. Local database:
`docker compose up -d db`, settings in `.env` (see `.env.example`).

- Sources chosen: open data, MangaBaka, user-contributed titles, and AniList if they grant permission.
- Every row names its source (`data_source`), because the licences do not all mix. Nothing is merged
  across sources yet: an anime comes from one source row, a manga from another.
- Imports are repeatable. Titles match on (source, key); a title the source drops gets `removed_at`
  and is never deleted, since people's entries will point at it.
- Not imported on purpose: cover images (no source licenses them) and scores from other sites.
- MangaBaka descriptions are stored with `synopsis_rights = 'third-party'`. Do not show them until
  their terms are cleared. `nsfw` marks adult titles (about a third of the manga set); hide by default.

| Source | What | Licence | Command |
|---|---|---|---|
| anime-offline-database (cedya77) | ~38.7k anime | ODbL, share-alike, credit | `pnpm --filter @peakfiction/catalog import:aod` |
| MangaBaka dump | ~310k manga | CC BY-NC-SA, paid licence once there is revenue | `pnpm --filter @peakfiction/catalog import:mangabaka` |

Dumps are downloaded by hand into `data/dumps/` (git-ignored) for now. Next: a fetch step with
checksum checks, Wikidata and the Media Arts Database for unrestricted records, title search.

### Search (added 2026-12-20)

`searchTitles` in `packages/catalog` matches any name of a title in any language (trigram index, so
typos are forgiven), leaves adult titles out, and returns results grouped by work: an anime and a
manga that share a name come back as one group with one entry per version, each addable on its own.
The grouping is a guess from names, because no source we may use links an anime to its manga. Sequels
with their own names ("2nd Season") stay separate groups. Web serves it at `GET /api/search?q=`; the
mobile app calls the same endpoint (`EXPO_PUBLIC_API_URL`). The "Add" buttons only change the screen
for now: nothing is saved until sign-in and the entry record exist.

## Accounts, entries and the API (added 2026-12-21)

**Where things live.** An entry (status, progress, score, review) is a record in its owner's own
repository, collection `app.peakfiction.entry` (`lexicons/app/peakfiction/entry.json`). Our Postgres
holds an index of those records so pages load fast. Losing the index loses nothing: sign-in re-reads
the person's records, and the indexer re-reads the network.

**One entry per title.** The record key is the title's catalog key, such as `aod:myanimelist:52991`.
Saving twice updates the same record. The record also carries the title's name and its ids on other
sites, so another app can understand it without our catalog.

**Nothing from the network is trusted.** `parseEntryRecord` (packages/server/src/lexicon.ts) checks
every record against the lexicon on write, on sign-in backfill and in the indexer. Client input goes
through `parseEntryInput`. API responses are checked again in the apps (`packages/ui/src/data`).

**Sign-in.** The server is the OAuth client (`@atproto/oauth-client-node`). It asks only for
`repo:app.peakfiction.entry`, keeps the atproto tokens in Postgres, and gives the client an opaque
session token (only its hash is stored): an HttpOnly cookie in browsers, a bearer token in the phone app.
- Web: `/api/oauth/login?handle=` → the person's server → `/api/oauth/callback` → cookie.
- Phone: the same flow in the system browser with `app_redirect`; the callback returns a one-time code
  through a deep link, and the app swaps it at `/api/oauth/exchange`. Works in Expo Go.
- Requests that change something with a cookie must come from our own origin.

**Packages.**
| Package | What |
|---|---|
| `packages/catalog` | Database schema, migrations, catalog importers, search |
| `packages/server` | Lexicon checks, sign-in, saving entries, MyAnimeList import, indexer |
| `packages/ui` | Every screen and component, plus the API client the screens use |
| `apps/web` | Next.js: pages and the `/api` routes |
| `apps/mobile` | Expo: routes, sign-in bridge, secure token storage |

**API.** `GET /api/me`, `GET /api/search?q=`, `GET /api/titles/:id`, `PUT|DELETE /api/titles/:id/entry`,
`GET /api/library`, `GET /api/feed`, `GET /api/discover`, `GET /api/sources`, `POST /api/import/mal`,
`/api/oauth/{login,callback,exchange,logout}`, `GET /oauth-client-metadata.json`.

**Write order.** A save goes to the person's repository first and is indexed only after the
repository accepts it. Imports send 100 records per call.

**Local development** uses a private test network (`pnpm network`, `@atproto/dev-env`), so no real
account is touched. `scripts/polyfill-disposable.ts` exists only because that package wants Node 24.

**Not built yet.** Following people and profiles (the feed shows everyone); user-contributed titles
(`app.peakfiction.title`); importing a file in the phone app; rate limiting; a production OAuth
client with its own signing key (today it is a public client, which gives shorter sessions);
adult-content opt-in; hosting. Tests use Node's built-in runner through tsx, not Vitest.

## Hosting (decided 2026-12-21)

**Web app on Netlify, Postgres on Supabase.** Supabase is used as a plain Postgres server only. We do
not use Supabase Auth, Storage or its web API: accounts are atproto accounts, and people's entries
live in their own repositories. The database holds the catalog (public data) and an index that can
be rebuilt from the network.

- Supabase serves every table in `public` over its own web API. Migration `0004_lock_down.sql` turns
  on row level security with no policies, which closes that. **Any migration that adds a table must
  do the same.**
- Netlify runs short-lived copies of the server, so it connects through Supabase's transaction pooler
  with `DATABASE_POOLED=1` (one connection each, no prepared statements).
- Netlify cannot keep a process running. `netlify/functions/index-network.mts` calls
  `/api/cron/index` every five minutes instead of the long-running indexer.

## Covers, profile pictures and progress (2026-12-23)

- **Covers are linked, never copied.** `title.cover_url` holds the link the source dump gives: a
  MangaBaka image-server template for manga, and for anime the picture link in anime-offline-database
  (mostly MyAnimeList's image server). `coverSrc` turns it into a loadable address and the person's
  browser fetches it, with no referrer. A title without a cover, or whose image fails, gets the drawn
  stand-in. **Risk:** these are other sites' servers and other people's artwork. A source can block
  us or ask us to stop; removing the links is one UPDATE. An own image cache is the long-term answer.
- **Profile pictures and names** come from Bluesky's public profile API, looked up at sign-in, when
  the indexer first sees a person, and at most once a day after that (`profile.ts`). People without
  a Bluesky profile show their initial.
- **Progress on titles that are still coming out is not capped.** The catalog's count can be behind
  (`totalFinal` is false), so a person can type any number and the page says "of 137+".
- **Theme:** Match device, Light or Dark, chosen in More. Web keeps it in localStorage and sets
  `data-theme` before first paint; the phone app keeps it in its local storage.

## Importing lists (2026-12-23)

Every import ends in `importList` (packages/server/src/import.ts): a list of `ListItem`s, each with
the ids other sites use for the title, is matched to the catalog and saved 200 titles per request.
- **MyAnimeList:** the export file (`mal.ts`).
- **AniList:** by username, through AniList's public API (`anilist.ts`). Only public lists; private
  entries are never returned. Personal notes are not imported, because a review here is public.
- **Kitsu:** by profile name or link, through Kitsu's public API (`kitsu.ts`). Private entries are
  left out; notes are not imported.
A new source is a reader that returns `ListItem`s plus a route. The feed shows at most three recent
entries per person, so an import does not flood it.

## Speed (2026-12-23)

Every database query is a trip from the server function to the database, and trips are the slow
part, so the work is in making fewer of them.
- **Server memory** (`cached` in apps/web/lib/server.ts): title pages and searches for 10 minutes,
  the season for an hour, the feed for 20 seconds, lists for a minute, who a session belongs to for
  30 seconds (reads only; writes always check). Each server copy has its own memory.
- **Netlify's network** (`publicJson`): the feed and Discover are the same for everyone, so a copy
  is kept at the edge. After someone changes their library the app asks with `fresh=…`, which
  skips both copies for them.
- **In the app** (`useLoad` with a key): the last answer is shown at once and refreshed underneath.
- **Skeletons** (`Skeleton`, `Pulse`) stand in while a first load is under way.

## Lists

A list is a record of type `app.peakfiction.list` in its owner's repository (`lexicons/app/peakfiction/list.json`).
Its key is assigned by the server holding the repository, its titles are stored inside the record in order, at most 500.
Writes go to the repository first and then to the `list` and `list_item` index tables, the same as entries.
The indexer follows list records too, so a list made in another app shows up here.

Signing in asks for permission to write both record types (`OAUTH_SCOPE`). Someone who signed in before lists existed
is told to sign out and in again the first time they try to save one.

Lists are public. `/list/<handle>/<key>` works signed out; adult titles are left out for everyone but the owner.

## Ratings and reviews from everyone

`GET /api/titles/<id>/community` reads the index for one title: how many people have it, the average score, how many
gave each score, the newest 20 reviews, and the titles those same people most often also have. It is the same for
everyone and cached for a minute. Saving your own entry clears it.

## Sharing

Nothing is posted on anyone's behalf. "Share on Bluesky" opens Bluesky's own composer with the text and a link filled
in, so the app needs no permission to post. The link is what carries the picture: `/list/...` and `/review/...` each
serve an Open Graph image drawn by `apps/web/lib/card.tsx` from words only. Cover art is never pasted into it, because
the covers belong to their publishers.

## Yearly challenge

A goal is a record of type `app.peakfiction.goal` in the person's repository, keyed by the year (`2026`), holding how
many anime and how many manga they aim to finish. Either side can be left out. Progress is never stored: it is counted
from their entries that are marked completed with a finish date inside that year, so it cannot drift from the library.
Entries with no finish date, which is most imported ones, count for no year.

`GET /api/challenge` returns the signed-in person's goal and progress and everyone else's, furthest along first.
Goals are public, like everything else in a repository.

## The feed

The feed is the entry index read in a ranked order. No separate copy of activity is kept.

- **Rank.** Each entry carries `feed_rank`: when it happened, in milliseconds, plus a head start in hours for what it is (`FEED_WEIGHTS` in `packages/server/src/feed-rank.ts`: review 12, score 6, finished 4, started 1, dropped 1, progress 0, on hold -1, planned -2). It is worked out when the entry is saved. Because it is one number, the feed is a walk down one index (`entry_feed`) and stays fast however many entries there are. Dates in the future are clamped to now, since records come from the network.
- **One row per person and title.** An entry is one record, so ten progress updates are one feed item that moves up, not ten items.
- **Imports.** More than ten entries from one person inside one minute is an import: three stay visible (`feed_hidden`), decided at save time for that person's minute only.
- **People you follow.** Peak Fiction has no follows of its own and never will. At sign-in, and again when the copy is older than six hours, we read the person's `app.bsky.graph.follow` records from their own repository into `follow`. In their feed those people get a 48 hour head start, read as a second stream (each followed person's newest few, from `entry_did_feed`) and merged with the shared stream in `mergeFeeds`. "Following" shows that stream alone.
- **Paging.** The cursor is `rank|did|rkey`. Keys are compared byte by byte (`COLLATE "C"`) so Postgres and the server agree on ties. A page never shows anything below the point a stream with more to give has reached, so nothing is skipped; a page can therefore be short, and the client just asks for the next.
- **Caching.** The shared stream is the same for everyone and cached for 20 seconds. `?mine=` answers are private and never cached between people.
- **In the browser.** TanStack Query keeps the loaded pages while the reader is on another screen. TanStack Virtual draws only the rows on screen. Leaving and coming back restores the exact scroll position with the row heights already known. New activity is checked for quietly and swapped in only while the reader is at the top, so nothing moves under them. The phone app pages the same way but does not yet draw only the visible rows.

## Related titles

`title_relation` holds how titles connect, loaded by `pnpm --filter @peakfiction/catalog import:relations` from the dumps already on disk.

- **Manga to manga** comes typed from MangaBaka (sequel, prequel, side story, spin-off, alternative version, adaptation, original). Parodies, cameos and crossovers are left out: they are mostly fan works.
- **Anime to anime** comes from the anime-offline-database, which says two anime are related but not how. They show without a label, series and films first, then by year.
- **Manga to anime** is in neither dump. MangaBaka flags the manga that have an anime; for those we pair the two when a name matches exactly. It is a guess and can be wrong for two works with the same name.

The title page follows relations up to three steps (`listRelated`), so season one reaches season three. It only steps through a series or a film: specials such as music videos are linked to unrelated shows and would drag those in.

## Browsing by tag and creator

Genres, tags and credited people or studios on a title's page are links to `/discover/tag/<tag>` and `/discover/creator/<name>` (`browseTitles`, `GET /api/browse`). Matching ignores case, because the two dumps write the same tag differently.

Lists are ordered by `title.popularity`, set by `import:ratings` and only comparable within one medium. Manga uses how many people rated the title across the sites MangaBaka tracks. No open dump counts anime ratings, so anime puts released titles listed on nine or more sites first and orders them by score. Pages stop at 1,200 titles deep.

## Recommendations (Discover)

`packages/server/src/recommend.ts`. No machine learning service: it runs as SQL plus a little arithmetic in the web server.

- **Signals.** Each library entry is worth something: a score of 8 to 10 counts for (from +1 to +2), 6 or 7 slightly for, 5 or less against. Unscored: finished +0.6, under way +0.5, dropped -1, planned nothing.
- **Taste.** The tags of those titles, each weighted by the signal and by how telling the tag is (`tag_stat` holds how many titles carry each tag; "time travel" says more than "comedy"). Catalog housekeeping tags are ignored.
- **Candidates.** The best known titles for the reader's 16 strongest tags, plus what is related to titles they scored 8 or more. With a genre chosen, the genre's 500 best known titles instead. Never anything already in the library.
- **Ranking.** 60% taste match, 40% quality (other sites' combined rating and how widely known it is). Nothing rated under 7.2 elsewhere, one title per series, at most one in four a sequel or spin-off of something already rated.
- **Not enough data.** Under 3 signals (or signed out): "Must watch" and "Must read", the highest rated among the 400 best known, with the rating pulled toward 7.5 when few people voted. From 3 to 9 signals: taste picks and must-sees, turn about. From 10: taste picks only.
- **Cache.** Per reader and filter for five minutes, dropped when they save or remove an entry. The signed-out list is shared and kept an hour.

### My 3x3

Nine titles from the reader's own library (finished or under way, all anime or all manga) make a small taste of their own, each counting the same. The same candidate and ranking steps give a shortlist of 30, leaving out the series of the nine and their sequels. Asking again skips what was already shown.

Who makes the final choice:

- **Our own model** (always available, free): the top of the shortlist.
- **An outside model** (optional, `ANTHROPIC_API_KEY`): `rerank.ts` sends the names and tags of the nine and of the shortlist, nothing about the person, and gets back one id and a one-sentence reason. An id that is not on the shortlist is ignored, so the model cannot invent a title. Any failure or timeout falls back to our own pick. `ai_use` counts paid picks per person per day (`GRID_AI_DAILY_LIMIT`); past it the 3x3 keeps working with our own model.

## Lists: public or hidden, and in the feed

A list record may carry `visibility: "hidden"`. The index keeps it as `list.hidden`. A hidden list is left out of
its owner's profile, the feed and its own link for everyone but the owner. It is not private: the record stays in
the owner's repository, where any atproto app can read it, and the edit form says so.

Public lists changed in the last 30 days with at least three non-adult titles appear in the Home feed
(`recentLists`, `/api/feed/lists`), at most two per person. The page mixes them among the loaded activity by date
(`mixIn`), only under the "All" filter, since a list can hold both anime and manga.

The owner fills a list from its own page: a search box, and suggestions that are asked for again each time the
list changes (`suggestForList`). An empty list is offered the owner's titles scored 8 or more. Otherwise the
titles on the list are treated as a taste, the same way Discover treats scores, and both anime and manga are
offered when the list holds both.

## Descriptions for anime

The open anime catalog has no descriptions. The first time an anime is shown (title page, Discover picks, list
suggestions) `fillSynopses` asks Kitsu's public API for the titles on screen, at most 40 a request, and stores the
text with `synopsis_rights = 'kitsu'`, shown as "Description from Kitsu". An anime Kitsu has nothing for borrows the
description of the manga it was made from. This is on-demand lookup of what a reader opens, never a crawl.


## News: "new chapter is out" and anime that started ("For you" on Home)

The imports notice change. When one rewrites a title it already knew, `newsOf` compares before and after and
writes a `release_event`: `chapters` when a manga's chapter count grew (by 30 at most, since a bigger jump is a
correction of the data), `airing` when an anime went from upcoming to ongoing. A first import writes none.

`newsFor` (`/api/news`) turns these into news for one person: new chapters of manga they are reading or have on
hold, past where they are; planned anime that started airing; and, read straight from the catalog, anime airing
now that are related to a series they watched and are not in their library. Home shows it as "For you": first on a
phone, at the head of the middle column on wide screens, and not at all when there is nothing.

The news is as fresh as the catalog. `.github/workflows/daily-catalog.yml` runs `scripts/daily-catalog.sh` once a
day: it downloads the day's MangaBaka file (checksum checked) and the anime file, loads the manga series changed
in the last three days (`--since`, which never marks a title removed), loads the anime, and prunes news older than
60 days. It needs the `DATABASE_URL` repository secret and skips itself without it. Limits worth knowing: only
about 6 in 10 ongoing manga carry a chapter count in the source, and the anime source has no per-episode data, so
there is no "new episode" news.

## Interface rules

These keep screens consistent. The ones marked (checked) are tested by `packages/ui/src/rules.test.ts`
and fail `pnpm test` when broken.

**Buttons**

- A row of actions has at most one filled (primary) button, and it comes first. Then outlined (secondary), then plain (ghost). (checked)
- Actions sit under the thing they act on, never above it.
- Normal size is for the one commit of a form or a screen: Save, Sign in, Create list, Recommend me one. Everything inside a row, card, panel, empty state or error is small.
- "Show more", "Show all" and "Show less" are always small and outlined. (checked)
- Cancel is plain and sits after the commit. Anything that deletes is plain first, then asks again in the danger style.
- Rows of buttons are `t.space[3]` apart. (checked)

**Spacing**

- Whatever goes inside a `Section` is kept `t.space[3]` apart by the section itself. (checked)
- Two blocks with a visible edge (a field, a chip row, a card, a list) never touch. Before a change to a screen ships, the
  touching-blocks check is run in a browser on every main screen, at phone and desktop width.

**Feedback**

- While something loads, the place where it will appear shows a skeleton of its shape. A busy button alone is not enough.
- Success that the screen does not already show plainly gets a toast (`useToast`). A failure stays where it happened, in words, with a way to try again (`ErrorPanel` for a whole list or page).
- A short job that should not take the reader away from the page opens in a `Dialog`.
