// Reads the signed-in person's watch history from Crunchyroll and sums it up per season.
// This one function is run inside the crunchyroll.com tab, so it must not use anything defined outside itself.
// Crunchyroll's web API is not documented: every field is read defensively, and an answer in a shape
// we do not know comes back as a clear reason instead of a wrong import.
export async function collect() {
  const auth = window.__peakFictionToken;
  if (!auth) return { ok: false, reason: 'no-token' };
  const origin = 'https://www.crunchyroll.com';
  const get = async (path) => {
    // The sign-in is only ever sent to Crunchyroll itself, whatever address the next page names.
    const url = new URL(path, origin);
    if (url.origin !== origin) throw new Error('unknown-shape');
    const res = await fetch(url, { headers: { authorization: auth }, credentials: 'include' });
    if (res.status === 401 || res.status === 403) throw new Error('signed-out');
    if (!res.ok) throw new Error(`crunchyroll-${res.status}`);
    return res.json();
  };
  try {
    const me = await get('/accounts/v1/me');
    const account = me && (me.account_id || me.external_id);
    if (typeof account !== 'string' || account === '') return { ok: false, reason: 'unknown-shape' };
    const SIZE = 100;
    const groups = new Map();
    let episodes = 0;
    let path = `/content/v2/${encodeURIComponent(account)}/watch-history?page_size=${SIZE}&locale=en-US`;
    for (let page = 1; path && page <= 300; page++) {
      const body = await get(path);
      const items = body && Array.isArray(body.data) ? body.data : null;
      if (!items) return { ok: false, reason: 'unknown-shape' };
      for (const item of items) {
        const panel = (item && item.panel) || {};
        const meta = panel.episode_metadata || {};
        const film = panel.movie_metadata || panel.movie_listing_metadata;
        const series = typeof meta.series_title === 'string' && meta.series_title ? meta.series_title : film && typeof panel.title === 'string' ? panel.title : null;
        if (!series) continue;
        episodes += 1;
        const seasonNumber = Number.isInteger(meta.season_number) && meta.season_number > 0 ? meta.season_number : null;
        // Dubs are separate seasons there: one season number is one season to us.
        const key = `${meta.series_id || series}#${seasonNumber ?? meta.season_id ?? 1}`;
        const group = groups.get(key) || { series, season: typeof meta.season_title === 'string' ? meta.season_title : null, seasonNumber: seasonNumber ?? 1, seen: new Set(), highest: 0, lastWatched: null };
        const number = Number.isFinite(meta.episode_number) ? meta.episode_number : parseInt(meta.episode, 10);
        const done = item.fully_watched === true || Boolean(film && item.fully_watched !== false && item.playhead > 0);
        if (done) {
          group.seen.add(Number.isFinite(number) ? number : `id:${panel.id}`);
          if (Number.isFinite(number) && number > group.highest) group.highest = Math.floor(number);
        }
        if (typeof item.date_played === 'string' && (!group.lastWatched || item.date_played > group.lastWatched)) group.lastWatched = item.date_played;
        groups.set(key, group);
      }
      const next = body.meta && typeof body.meta.next_page === 'string' && body.meta.next_page ? body.meta.next_page : null;
      path = next || (items.length === SIZE && !('meta' in body) ? `/content/v2/${encodeURIComponent(account)}/watch-history?page_size=${SIZE}&page=${page + 1}&locale=en-US` : null);
    }
    const out = [...groups.values()].map((g) => ({ series: g.series, season: g.season, seasonNumber: g.seasonNumber, watched: g.seen.size, highest: g.highest, lastWatched: g.lastWatched })).filter((g) => g.watched > 0);
    return { ok: true, groups: out, episodes };
  } catch (error) {
    const reason = error && typeof error.message === 'string' ? error.message : 'failed';
    return { ok: false, reason: reason === 'signed-out' || reason.startsWith('crunchyroll-') ? reason : 'failed' };
  }
}
