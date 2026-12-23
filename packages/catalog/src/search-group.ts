// Groups search hits that are the same work in different media, so "Chainsaw Man"
// shows its anime and its manga together. Pure functions: no I/O.

export type SearchEntry = {
  id: number;
  media: 'anime' | 'manga';
  format: string;
  title: string;
  year: number | null;
  episodes: number | null;
  chapters: number | null;
  volumes: number | null;
  status: string;
  /** A loadable link to the cover, or null. */
  cover: string | null;
};
export type SearchGroup = { key: string; title: string; nativeTitle: { text: string; lang: string } | null; entries: SearchEntry[] };

export type Hit = SearchEntry & { score: number; links: number; names: ReadonlyArray<{ text: string; lang: string | null; kind: string }> };

/** Case, width, accents and punctuation do not make two names different. */
export const normalizeName = (text: string): string =>
  text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * Two hits belong together when they are in different media and share a name.
 * This is a guess from names alone: no source we may use links an anime to its
 * manga. It can be wrong for unrelated works with the same name.
 */
export function groupHits(hits: readonly Hit[]): SearchGroup[] {
  const parent = hits.map((_, i) => i);
  const find = (i: number): number => {
    let root = i;
    while (parent[root] !== root) root = parent[root] ?? root;
    parent[i] = root;
    return root;
  };
  const firstWithName = new Map<string, number[]>();
  hits.forEach((hit, i) => {
    for (const name of new Set(hit.names.map((n) => normalizeName(n.text)))) {
      if (name.length < 3) continue;
      const others = firstWithName.get(name);
      if (!others) {
        firstWithName.set(name, [i]);
        continue;
      }
      for (const j of others) {
        if (hits[j]?.media !== hit.media) parent[find(i)] = find(j);
      }
      others.push(i);
    }
  });
  const byRoot = new Map<number, Hit[]>();
  hits.forEach((hit, i) => {
    const root = find(i);
    const list = byRoot.get(root);
    if (list) list.push(hit);
    else byRoot.set(root, [hit]);
  });
  const rank = (a: Hit, b: Hit) => b.score - a.score || b.links - a.links || a.id - b.id;
  return [...byRoot.values()]
    .map((members) => {
      const sorted = [...members].sort(rank);
      const lead = sorted[0];
      if (!lead) throw new Error('empty group');
      const native = sorted.flatMap((m) => m.names).find((n) => n.kind === 'native' && n.lang);
      return {
        lead,
        group: {
          key: `${lead.media}-${lead.id}`,
          // Manga records carry the official English title; anime records often only the romanised one.
          title: (sorted.find((m) => m.media === 'manga') ?? lead).title,
          nativeTitle: native?.lang ? { text: native.text, lang: native.lang } : null,
          // Anime first, then manga; the best known of each first.
          entries: [...members]
            .sort((a, b) => (a.media === b.media ? rank(a, b) : a.media === 'anime' ? -1 : 1))
            .map(({ score: _s, links: _l, names: _n, ...entry }) => entry),
        } satisfies SearchGroup,
      };
    })
    .sort((a, b) => rank(a.lead, b.lead))
    .map((x) => x.group);
}
