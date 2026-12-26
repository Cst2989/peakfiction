# Peak Fiction: Crunchyroll import (Chrome extension)

Crunchyroll has no export and no public API. This extension reads **your own** watch history in **your own**
browser while you are signed in to crunchyroll.com, sums it up per season, and hands it to Peak Fiction's
import page, where you see a preview before anything is saved.

## Try it (not in the Chrome Web Store yet)

1. Open `chrome://extensions` in Chrome and switch on **Developer mode** (top right).
2. Click **Load unpacked** and choose this folder (`apps/extension`).
3. Open https://www.crunchyroll.com, signed in. Reload the page once after installing.
4. Click the extension's icon, then **Sync my history with Peak Fiction**.

## What it does and does not do

- `hook.js` runs on crunchyroll.com and remembers the short-lived token the site itself uses for its requests.
  It is only ever sent back to crunchyroll.com. Your password is never seen.
- `collect.js` asks Crunchyroll for your watch history, the way the site's own History page does, and keeps
  only: show name, season, how many episodes you finished, the highest one, and when you last watched.
- `handoff.js` runs on Peak Fiction's import page and passes that summary to the page, once.
- It sends nothing anywhere else, has no analytics, and saves nothing to your library by itself.

Crunchyroll's web API is undocumented and can change. When it answers in a shape this version does not
know, the extension says so and sends nothing. Crunchyroll's terms restrict automated access; this reads
only your own history at your own request, but they may still object to it.

Tests: `node --test collect.test.mjs`.
