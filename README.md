# Peak Fiction

**Track the anime you watch and the manga you read. Your library belongs to you.**

Peak Fiction is a tracker in the spirit of Goodreads, built on the [AT Protocol](https://atproto.com), the open
network behind Bluesky. You sign in with your Bluesky account, and everything you add is saved to that account,
not locked inside this site. If Peak Fiction disappeared tomorrow, your library would still be yours.

Try it: **[peakfiction.netlify.app](https://peakfiction.netlify.app)**

## What it does

- **Library.** Add anime and manga, set a status, count episodes or chapters, score from 1 to 10 and write a review.
- **Lists.** Group titles your own way and share a list with a link.
- **Yearly challenge.** Set how many anime and manga you want to finish this year and see how you keep up, next to everyone else.
- **Title pages.** The Peak Fiction average and score breakdown, everyone's reviews, ratings from other sites, and what people who have a title also have.
- **Home feed and profiles.** See what people are watching and reading, and open anyone's library.
- **Sharing.** Post a review, a list or your challenge to Bluesky with a generated preview card.
- **Bring your list.** Import from AniList, Kitsu or a MyAnimeList export.

## Feature requests are welcome

This project is built in the open and I want to hear what you would use.

- **Have an idea?** [Open an issue](https://github.com/Cst2989/peakfiction/issues/new) and describe what you want to do and why. A rough idea is fine.
- **Found a bug?** Open an issue with what you did, what you expected and what happened. A screenshot helps.
- **Want to build something yourself?** Open an issue first so we can agree on the approach before you spend time on it.

Before opening a new issue, have a quick look at the [existing ones](https://github.com/Cst2989/peakfiction/issues) and add a thumbs up to anything you also want. That is how I decide what comes next.

## Use it with Claude

Peak Fiction has a [Model Context Protocol](https://modelcontextprotocol.io) server at
`https://peakfiction.netlify.app/api/mcp`. Add it in Claude as a custom connector and ask what to watch
next. It offers four read-only tools: `search_titles`, `get_title`, `get_library` and `get_recommendations`.
It needs no sign-in, because a library on AT Protocol is public: you tell the assistant your handle.

## How your data is stored

Every entry, list and yearly goal is a record in your own atproto repository, under these record types:

| Record | What it holds |
| --- | --- |
| `app.peakfiction.entry` | One title in your library: status, progress, score, review |
| `app.peakfiction.list` | A named, ordered list of titles |
| `app.peakfiction.goal` | Your goal for one year |

The schemas are in [`lexicons/`](lexicons/). The database behind this site is only an index of those records, so
it can be rebuilt from the network at any time. Everything in a repository is public, including scores and reviews.

Other apps are welcome to read and write the same records.

## Run it locally

Needs Node 22, pnpm and Docker.

```sh
pnpm install
cp .env.example .env        # then fill in POSTGRES_PASSWORD and DATABASE_URL; for local sign-in also the three ATPROTO_ lines (see below)
pnpm db                     # starts Postgres and creates the tables
pnpm --filter @peakfiction/catalog import:aod         # anime, needs data/dumps/aod/…
pnpm --filter @peakfiction/catalog import:mangabaka   # manga, needs data/dumps/mangabaka/…
pnpm --filter @peakfiction/catalog import:ratings     # other sites' ratings, from the same two dumps
pnpm network                # a private test network with two accounts (leave running)
pnpm web                    # http://127.0.0.1:3100  (use 127.0.0.1, not localhost)
pnpm mobile                 # Expo; open in Expo Go on a simulator
pnpm indexer                # optional: listens to the real network for entries
```

Local sign-in uses the test network, not real accounts. In `.env`:

```
ATPROTO_PLC_URL=http://localhost:2582
ATPROTO_HANDLE_RESOLVER=http://localhost:2583
ATPROTO_ALLOW_HTTP=1
```

Test accounts: `alice.test` / `alice-pass` and `bob.test` / `bob-pass`. They are recreated, empty, each
time the test network starts.

```sh
pnpm test        # unit tests
pnpm typecheck
```

## How it is built

One TypeScript codebase: a Next.js app for the web and an Expo app for iOS and Android, sharing one component
library with its own small style engine. Postgres holds the catalog and the index.
[`ARCHITECTURE.md`](ARCHITECTURE.md) explains how the pieces fit.

## Catalog data and credits

The catalog comes from open data, and each title page credits its source.

- **Anime:** [anime-offline-database](https://github.com/cedya77/anime-offline-database) by cedya77 and manami-project, under ODbL 1.0 (database) and DbCL 1.0 (contents).
- **Manga:** [MangaBaka](https://mangabaka.org) and the providers it draws on, under CC BY-NC-SA 4.0.

The data is not part of this repository and keeps its own licence. Note that the manga data is licensed for
non-commercial use. Cover images are linked from their sources, never copied, and belong to their publishers.

## Licence

The code is licensed under the [GNU Affero General Public License v3.0](LICENSE).

In short: you can use, change and run this code, including on your own server. If you run a changed version as a
service that other people use, you must make your changes available under the same licence.

The record schemas in `lexicons/` describe a data format, and anyone may build apps that read and write those
records, whatever licence their own code uses.
