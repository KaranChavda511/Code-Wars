// Pure logic for the command palette: matching, ranking, highlighting, grouping and the
// Tab filter cycle. No React, no DOM (tested in paletteModel.test.js).

/** @typedef {'action' | 'challenge' | 'player' | 'room'} PaletteKind */
/**
 * @typedef {{
 *   id: string, kind: PaletteKind, label: string, sub?: string, right?: string, icon?: string,
 *   keywords?: string, to?: string, run?: () => any, disabled?: boolean, disabledReason?: string,
 *   desc?: string, details?: [string, any][], go?: string, ref?: any, context?: boolean,
 *   hl?: [number, number] | null, score?: number,
 * }} PaletteItem
 */

/** Group order and how many each shows under "All". */
export const GROUPS = /** @type {const} */ ([
  { kind: 'action', label: 'Actions', limit: 4 },
  { kind: 'challenge', label: 'Challenges', limit: 5 },
  { kind: 'player', label: 'Players', limit: 3 },
  { kind: 'room', label: 'Rooms', limit: 3 },
]);

export const MAX_QUERY = 50;
export const POINTS = /** @type {Record<string, number>} */ ({ Easy: 10, Medium: 20, Hard: 30 });

/** The query as the API takes it: trimmed, at most 50 characters. */
export const normalizeQuery = (q) => String(q ?? '').trim().slice(0, MAX_QUERY);

const BOUNDARY = /[\s._:\-(/]/;

/** Index where `q` starts a word in `label` (case-insensitive), or -1. */
export const wordStart = (label, q) => {
  const L = String(label).toLowerCase();
  const needle = q.toLowerCase();
  if (!needle) return -1;
  for (let i = 0; i <= L.length - needle.length; i++) {
    if ((i === 0 || BOUNDARY.test(L[i - 1])) && L.startsWith(needle, i)) return i;
  }
  return -1;
};

/**
 * How well `q` matches a label (+ keywords). Lower score ranks first:
 * 0 label prefix, 1 word start in label, 2 anywhere in label, 3 a keyword starts with it.
 * `hl` is the [start, length] to highlight in the label, or null for keyword-only matches.
 * @returns {{ score: number, hl: [number, number] | null } | null}
 */
export const matchText = (label, keywords, q) => {
  const needle = String(q ?? '').trim().toLowerCase();
  if (!needle) return null;
  const i = wordStart(label, needle);
  if (i === 0) return { score: 0, hl: [0, needle.length] };
  if (i > 0) return { score: 1, hl: [i, needle.length] };
  const j = String(label).toLowerCase().indexOf(needle);
  if (j >= 0) return { score: 2, hl: [j, needle.length] };
  const words = String(keywords ?? '').toLowerCase().split(/\s+/);
  if (words.some((w) => w && w.startsWith(needle))) return { score: 3, hl: null };
  return null;
};

/**
 * Actions that match the query, best first (ties keep their given order, so contextual actions
 * registered first stay first). Disabled actions still match, so their reason is discoverable.
 * @param {PaletteItem[]} actions
 * @param {string} q
 * @returns {PaletteItem[]}
 */
export const filterActions = (actions, q) =>
  actions
    .map((it, order) => ({ it, order, m: matchText(it.label, it.keywords, q) }))
    .filter((x) => x.m)
    .sort((a, b) => a.m.score - b.m.score || a.order - b.order)
    .map(({ it, m }) => ({ ...it, score: m.score, hl: m.hl }));

/**
 * Splits a label into plain / matched parts for rendering <mark>.
 * @param {string} label
 * @param {[number, number] | null | undefined} hl
 * @returns {{ text: string, match: boolean }[]}
 */
export const highlightParts = (label, hl) => {
  const s = String(label);
  if (!hl || hl[1] <= 0 || hl[0] < 0 || hl[0] >= s.length) return [{ text: s, match: false }];
  const [start, len] = hl;
  return [
    { text: s.slice(0, start), match: false },
    { text: s.slice(start, start + len), match: true },
    { text: s.slice(start + len), match: false },
  ].filter((p) => p.text);
};

/** Adds highlight ranges to server results (they arrive already ranked). */
export const withHighlight = (items, q) =>
  items.map((it) => {
    const m = matchText(it.label, it.keywords, q);
    return { ...it, hl: m?.hl ?? null };
  });

/** Turns GET /search into palette items. Missing arrays are treated as empty. */
export const searchResultsToItems = (data) => {
  const challenges = (data?.challenges ?? []).map((c) => challengeItem(c));
  const players = (data?.players ?? []).map((p) => ({
    id: `player:${p._id}`,
    kind: /** @type {const} */ ('player'),
    label: p.username,
    sub: [Number.isFinite(p.rank) && `#${p.rank}`, `${p.score ?? 0} pts`, p.tier].filter(Boolean).join(' · '),
    to: `/leaderboard?player=${encodeURIComponent(p.username)}`,
    go: 'Show on the Ladder',
    ref: p,
  }));
  const rooms = (data?.rooms ?? []).map((r) => ({
    id: `room:${r.roomId}`,
    kind: /** @type {const} */ ('room'),
    label: r.roomName,
    sub: [r.status === 'waiting' ? 'Open' : r.status === 'active' ? 'Live' : 'Finished', `${r.players ?? 0} ${r.players === 1 ? 'player' : 'players'}`, r.host && `host ${r.host}`]
      .filter(Boolean)
      .join(' · '),
    to: `/multiplayer?room=${encodeURIComponent(r.roomId)}`,
    go: 'Open in the Lobby',
    ref: r,
  }));
  return { challenges, players, rooms };
};

/** A challenge (list-item shape or search shape) as a palette item. */
export const challengeItem = (c, sub = undefined) => ({
  id: `challenge:${c._id}`,
  kind: /** @type {const} */ ('challenge'),
  label: c.title,
  sub: sub ?? [c.category, c.difficulty].filter(Boolean).join(' · '),
  right: Number.isFinite(c.acceptance) ? `${c.acceptance}%` : undefined,
  keywords: [c.functionName, c.category, c.difficulty].filter(Boolean).join(' '),
  to: `/challenges?selected=${encodeURIComponent(c._id)}`,
  go: 'Select in Challenges',
  ref: c,
});

/**
 * The latest attempts as "Recent" items: one per challenge, newest first.
 * @param {{ challengeId: string, title: string, difficulty?: string, verdict?: string, at?: string }[]} recent
 * @param {(iso: string) => string} formatDate
 * @param {number} [limit]
 */
export const recentItems = (recent, formatDate, limit = 4) => {
  const seen = new Set();
  const out = [];
  for (const r of recent ?? []) {
    if (!r?.challengeId || seen.has(r.challengeId)) continue;
    seen.add(r.challengeId);
    const verdict = r.verdict ? r.verdict.toLowerCase() : null;
    const when = r.at ? formatDate(r.at) : null;
    out.push(
      challengeItem(
        { _id: r.challengeId, title: r.title, difficulty: r.difficulty },
        [r.difficulty, [verdict, when].filter(Boolean).join(' ')].filter(Boolean).join(' · ')
      )
    );
    if (out.length >= limit) break;
  }
  return out;
};

/**
 * Builds the visible groups.
 * - Empty query: `empty` groups as given (e.g. Actions from the page, Recent, Suggested).
 * - With a query: Actions, Challenges, Players, Rooms; under "All" each is capped, a type
 *   filter shows that type in full.
 * @param {{ q: string, filter: 'all' | PaletteKind, actions: PaletteItem[], results: { challenges: PaletteItem[], players: PaletteItem[], rooms: PaletteItem[] }, empty?: { key: string, label: string, items: PaletteItem[] }[] }} args
 * @returns {{ key: string, label: string, items: PaletteItem[], total: number }[]}
 */
export const buildGroups = ({ q, filter, actions, results, empty = [] }) => {
  if (!normalizeQuery(q)) {
    return empty.filter((g) => g.items.length).map((g) => ({ ...g, total: g.items.length }));
  }
  const byKind = {
    action: filterActions(actions, q),
    challenge: withHighlight(results.challenges ?? [], q),
    player: withHighlight(results.players ?? [], q),
    room: withHighlight(results.rooms ?? [], q),
  };
  return GROUPS.filter((g) => byKind[g.kind].length && (filter === 'all' || filter === g.kind)).map((g) => {
    const all = byKind[g.kind];
    return { key: g.kind, label: g.label, items: filter === 'all' ? all.slice(0, g.limit) : all, total: all.length };
  });
};

/** Counts per kind for the filter row (only kinds with results). */
export const filterOptions = ({ q, actions, results }) => {
  const counts = {
    action: filterActions(actions, q).length,
    challenge: results.challenges?.length ?? 0,
    player: results.players?.length ?? 0,
    room: results.rooms?.length ?? 0,
  };
  return GROUPS.filter((g) => counts[g.kind]).map((g) => ({ kind: g.kind, label: g.label, count: counts[g.kind] }));
};

/**
 * Next filter for Tab (Shift+Tab goes back), cycling through "all" and the kinds with results.
 * @param {string[]} kinds kinds that currently have results
 * @param {string} current
 * @param {boolean} [backwards]
 */
export const cycleFilter = (kinds, current, backwards = false) => {
  const order = ['all', ...kinds];
  const i = Math.max(0, order.indexOf(current));
  return order[(i + (backwards ? order.length - 1 : 1)) % order.length];
};

/** Flattens groups into the keyboard order. */
export const flattenGroups = (groups) => groups.flatMap((g) => g.items);

/** Moves the active index by `delta`, clamped to the list. */
export const moveActive = (index, delta, length) => (length ? Math.min(length - 1, Math.max(0, index + delta)) : 0);
