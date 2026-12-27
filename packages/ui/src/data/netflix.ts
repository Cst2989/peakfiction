// Reads the viewing activity file Netflix lets every member download (Account, Profile,
// Viewing activity, Download all): two columns, the title and the date it was played.
// An episode is written as "Show: Season 2: Episode name"; a film is just its name.

/** One season of one show, as watched. The same shape the Crunchyroll extension sends. */
export type WatchGroup = { series: string; season: string | null; seasonNumber: number | null; watched: number; highest: number; lastWatched: string | null };

/** Splits one CSV line, minding quoted fields and doubled quotes inside them. */
function cells(line: string): string[] {
  const out: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { out.push(cell); cell = ''; }
    else cell += c;
  }
  out.push(cell);
  return out;
}

// "Season 2", "Part 1", and the same in the languages Netflix exports most. A limited series is one season.
const SEASON = /^(.+?): (?:(?:Season|Part|Volume|Book|Series|Temporada|Parte|Saison|Partie|Staffel|Teil|Stagione|Seizoen|Sezon|Sezonul|Säsong) (\d+)|(Limited Series|Miniserie|Mini-série|Miniserie)): (.+)$/i;

/** The date order of the whole file: Netflix writes dates the way the account's country does. */
function dayFirst(dates: string[]): boolean {
  let day = false;
  for (const d of dates) {
    const p = d.split(/[/.-]/).map(Number);
    if (p.length !== 3) continue;
    if (p[0]! > 12) day = true;
    else if (p[1]! > 12) return false;
  }
  return day;
}
function isoOf(raw: string, dmy: boolean): string | null {
  const p = raw.trim().split(/[/.-]/).map(Number);
  if (p.length !== 3 || p.some((n) => !Number.isInteger(n))) return null;
  // Year first ("2026-12-25") or last, with two or four digits.
  const [a, b, c] = p as [number, number, number];
  const yearFirst = a > 31;
  const year = yearFirst ? a : c < 100 ? 2000 + c : c;
  const month = yearFirst ? b : dmy ? b : a;
  const day = yearFirst ? c : dmy ? a : b;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return new Date(Date.UTC(year, month - 1, day)).toISOString();
}

/** Turns the file into one group per show and season. Throws when it is not that file. */
export function parseNetflixCsv(text: string): WatchGroup[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  const head = cells(lines[0] ?? '').map((h) => h.trim().toLowerCase());
  if (head.length < 2 || lines.length < 2) throw new Error('That is not a Netflix viewing activity file. In Netflix, open Account, your profile, Viewing activity, then "Download all".');
  const rows = lines.slice(1).map(cells).filter((r) => (r[0] ?? '').trim() !== '');
  const dmy = dayFirst(rows.map((r) => r[1] ?? ''));
  type Group = WatchGroup & { seen: Set<string> };
  const groups = new Map<string, Group>();
  const add = (series: string, seasonNumber: number, episode: string, when: string | null) => {
    const key = `${series.toLowerCase()}#${seasonNumber}`;
    const g = groups.get(key) ?? { series, season: null, seasonNumber, watched: 0, highest: 0, lastWatched: null, seen: new Set<string>() };
    g.seen.add(episode.toLowerCase());
    if (when && (!g.lastWatched || when > g.lastWatched)) g.lastWatched = when;
    groups.set(key, g);
  };
  // A show with no season in its name still repeats its own name before each episode. The name is
  // whatever all rows that start alike have in common, so "Cyberpunk: Edgerunners: Like A Boy" keeps both words.
  const plain = rows.map((r) => r[0]!.trim()).filter((t) => !SEASON.test(t) && t.includes(': '));
  const shared = new Map<string, string[]>();
  for (const title of plain) {
    const parts = title.split(': ');
    const known = shared.get(parts[0]!);
    if (!known) { shared.set(parts[0]!, parts.slice(0, -1)); continue; }
    let n = 0;
    while (n < known.length && n < parts.length - 1 && known[n] === parts[n]) n++;
    shared.set(parts[0]!, known.slice(0, n));
  }
  const count = new Map<string, number>();
  for (const title of plain) { const first = title.split(': ')[0]!; count.set(first, (count.get(first) ?? 0) + 1); }
  for (const r of rows) {
    const title = r[0]!.trim();
    const when = isoOf(r[1] ?? '', dmy);
    const m = SEASON.exec(title);
    if (m) { add(m[1]!, m[2] ? Number(m[2]) : 1, m[4]!, when); continue; }
    const first = title.split(': ')[0]!;
    const name = (shared.get(first) ?? []).join(': ');
    // Seen once, it is a film whose name has a colon in it.
    if (name && (count.get(first) ?? 0) >= 2) add(name, 1, title.slice(name.length + 2), when);
    else add(title, 1, title, when);
  }
  // Netflix gives no episode numbers, so how many were played stands in for how far along.
  return [...groups.values()].map(({ seen, ...g }) => ({ ...g, watched: seen.size, highest: seen.size }));
}
