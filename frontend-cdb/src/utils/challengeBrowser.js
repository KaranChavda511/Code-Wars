// Pure logic behind the /challenges master-detail (ChallengeBrowser): URL state, filtering,
// grouping by category, keyboard selection and points. No React (tested in challengeBrowser.test.js).
import { readSearchParam } from './urlState.js';
import { DIFFICULTIES, getCategory, getDifficulty } from './challenge.js';

/** First-solve points per difficulty (server: BASE_SCORE) and the cost of one hint. */
export const POINTS = /** @type {Record<string, number>} */ ({ Easy: 10, Medium: 20, Hard: 30 });
export const HINT_COST = 5;

/** Points for a first solve of this challenge. */
export const pointsFor = (challenge) => POINTS[getDifficulty(challenge)] ?? POINTS.Easy;

export const DIFFICULTY_FILTERS = /** @type {const} */ (['all', ...DIFFICULTIES]);
export const STATUS_FILTERS = /** @type {const} */ (['any', 'solved', 'tried', 'new']);
/** Category filter value meaning "every category". */
export const ALL_CATEGORIES = 'all';

/** The URL defaults: a param equal to its default is left out of the URL. */
export const BROWSER_DEFAULTS = Object.freeze({ q: '', difficulty: 'all', category: ALL_CATEGORIES, status: 'any', selected: '' });

/** Longest search text kept from the URL / input. */
export const MAX_QUERY = 60;

/**
 * The browser's state from the URL: `?q=&difficulty=&category=&status=&selected=`.
 * Unknown difficulty / status values fall back to their defaults; the category is free text
 * (categories come from data), trimmed.
 * @param {string} search
 */
export const readBrowserState = (search) => ({
  q: String(readSearchParam(search, 'q', '')).slice(0, MAX_QUERY),
  difficulty: readSearchParam(search, 'difficulty', 'all', DIFFICULTY_FILTERS),
  category: String(readSearchParam(search, 'category', ALL_CATEGORIES)).trim() || ALL_CATEGORIES,
  status: readSearchParam(search, 'status', 'any', STATUS_FILTERS),
  selected: String(readSearchParam(search, 'selected', '')),
});

/** True when any filter (not the selection) differs from its default. */
export const isFiltered = (state) =>
  Boolean(state.q.trim()) || state.difficulty !== 'all' || state.category !== ALL_CATEGORIES || state.status !== 'any';

/**
 * Your status on a challenge: 'solved' | 'tried' | 'new' from the API's myStatus, falling back to
 * the user's solved list; null when signed out (no status to show or filter by).
 * @param {any} challenge
 * @param {Set<string> | null} solvedIds solved ids from the user, or null when signed out
 */
export const statusOf = (challenge, solvedIds) => {
  if (!solvedIds) return null;
  if (solvedIds.has(String(challenge?._id))) return 'solved';
  const s = challenge?.myStatus;
  return s === 'solved' || s === 'tried' ? s : 'new';
};

/**
 * The challenges matching the filters. The search matches title, function name or category
 * (case-insensitive). The status filter needs a signed-in user (solvedIds); signed out it is ignored.
 * @param {any[]} challenges
 * @param {{ q?: string, difficulty?: string, category?: string, status?: string }} filters
 * @param {Set<string> | null} [solvedIds]
 */
export const filterChallenges = (challenges, filters, solvedIds = null) => {
  const q = String(filters.q ?? '').trim().toLowerCase();
  const difficulty = filters.difficulty ?? 'all';
  const category = filters.category ?? ALL_CATEGORIES;
  const status = filters.status ?? 'any';
  return (challenges ?? []).filter((c) => {
    if (difficulty !== 'all' && getDifficulty(c) !== difficulty) return false;
    if (category !== ALL_CATEGORIES && (getCategory(c) ?? 'Other') !== category) return false;
    if (status !== 'any' && solvedIds && statusOf(c, solvedIds) !== status) return false;
    if (!q) return true;
    return [c.title, c.functionName, getCategory(c)].some((v) => typeof v === 'string' && v.toLowerCase().includes(q));
  });
};

const DIFFICULTY_ORDER = { Easy: 0, Medium: 1, Hard: 2 };

/**
 * Rows grouped by category, A–Z ("Other" last). Inside a group: Easy before Medium before Hard,
 * then by acceptance (high first), then title. `solved` / `total` count the whole category (not
 * just the filtered rows), for the "You 3/6" note; `solved` is null when signed out.
 * @param {any[]} rows filtered challenges
 * @param {any[]} all every challenge (for the per-category totals)
 * @param {Set<string> | null} [solvedIds]
 * @returns {{ name: string, items: any[], solved: number | null, total: number }[]}
 */
export const groupByCategory = (rows, all = rows, solvedIds = null) => {
  const groups = new Map();
  for (const c of rows ?? []) {
    const name = getCategory(c) ?? 'Other';
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(c);
  }
  const names = [...groups.keys()].sort((a, b) => Number(a === 'Other') - Number(b === 'Other') || a.localeCompare(b));
  return names.map((name) => {
    const items = groups
      .get(name)
      .slice()
      .sort(
        (a, b) =>
          DIFFICULTY_ORDER[getDifficulty(a)] - DIFFICULTY_ORDER[getDifficulty(b)] ||
          (b.acceptance ?? 0) - (a.acceptance ?? 0) ||
          String(a.title).localeCompare(String(b.title))
      );
    const inCategory = (all ?? []).filter((c) => (getCategory(c) ?? 'Other') === name);
    return {
      name,
      items,
      total: inCategory.length,
      solved: solvedIds ? inCategory.filter((c) => statusOf(c, solvedIds) === 'solved').length : null,
    };
  });
};

/** The ids in display order (group by group). */
export const orderedIds = (groups) => groups.flatMap((g) => g.items.map((c) => String(c._id)));

/** The selected id if it is among `ids`, otherwise the first one (or '' when empty). */
export const resolveSelection = (ids, selected) => (ids.includes(selected) ? selected : ids[0] ?? '');

/**
 * The id a key moves the selection to (↑ ↓ Home End PageUp PageDown), or null for other keys.
 * Stops at the ends (no wrap), so holding ↓ never jumps back to the top.
 * @param {string[]} ids
 * @param {string} current
 * @param {string} key
 * @param {number} [page] rows per PageUp / PageDown
 */
export const moveSelection = (ids, current, key, page = 8) => {
  if (ids.length === 0) return null;
  const i = Math.max(0, ids.indexOf(current));
  const last = ids.length - 1;
  const to = {
    ArrowDown: Math.min(last, i + 1),
    ArrowUp: Math.max(0, i - 1),
    Home: 0,
    End: last,
    PageDown: Math.min(last, i + page),
    PageUp: Math.max(0, i - page),
  }[key];
  return to === undefined ? null : ids[to];
};

/**
 * The challenge after `currentId` in browser order, preferring one you have not solved
 * (wrapping round). Null when there is no other challenge.
 * @param {any[]} challenges
 * @param {string} currentId
 * @param {Set<string> | null} [solvedIds]
 */
export const nextChallengeId = (challenges, currentId, solvedIds = null) => {
  const ids = orderedIds(groupByCategory(challenges, challenges, solvedIds));
  if (ids.length < 2) return null;
  const start = ids.indexOf(String(currentId));
  const rotated = [...ids.slice(start + 1), ...ids.slice(0, Math.max(0, start))].filter((id) => id !== String(currentId));
  const byId = new Map((challenges ?? []).map((c) => [String(c._id), c]));
  return rotated.find((id) => statusOf(byId.get(id), solvedIds) !== 'solved') ?? rotated[0] ?? null;
};

/** Count of challenges per difficulty, for the segmented control. */
export const countByDifficulty = (challenges) => {
  const out = { all: (challenges ?? []).length, Easy: 0, Medium: 0, Hard: 0 };
  for (const c of challenges ?? []) out[getDifficulty(c)] += 1;
  return out;
};

/** Categories A–Z with their counts. */
export const categoriesOf = (challenges) => {
  const counts = new Map();
  for (const c of challenges ?? []) {
    const name = getCategory(c) ?? 'Other';
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts.entries()].sort(([a], [b]) => Number(a === 'Other') - Number(b === 'Other') || a.localeCompare(b)).map(([name, count]) => ({ name, count }));
};
