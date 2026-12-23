# Peak Fiction

Track anime and manga. Your library lives in your own atproto account.

## Run it locally

Needs Node 22, pnpm and Docker.

```sh
pnpm install
cp .env.example .env        # then fill in POSTGRES_PASSWORD and DATABASE_URL; for local sign-in also the three ATPROTO_ lines (see below)
pnpm db                     # starts Postgres and creates the tables
pnpm --filter @peakfiction/catalog import:aod         # anime, needs data/dumps/aod/…
pnpm --filter @peakfiction/catalog import:mangabaka   # manga, needs data/dumps/mangabaka/…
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

## Check it

```sh
pnpm test        # unit tests
pnpm typecheck
```

See `ARCHITECTURE.md` for how the pieces fit.
