// Pure helpers for the Battle hub, the Ladder and the Profile charts: ranks for a score, the
// players around you, the score histogram with tier bands, score-history series for the
// compare and progression charts, activity-calendar stats and a battle summary.

/** Points for a first solve, by difficulty (same table as the server). */
export const SOLVE_POINTS = /** @type {const} */ ({ Easy: 10, Medium: 20, Hard: 30 });

const idOf = (row) => String(row?._id ?? row?.id ?? '');

/**
 * The rank a score would have among `scores` (ties share a rank: 1 + how many are strictly higher).
 * @param {number[]} scores
 * @param {number} score
 */
export const rankForScore = (scores, score) => 1 + scores.filter((s) => s > score).length;

/**
 * Your rank after gaining `points`, against everyone else's current score.
 * @param {{ _id?: string, id?: string, score?: number }[]} rows leaderboard rows
 * @param {string | null | undefined} userId
 * @param {number} score your score now
 * @param {number} points
 */
export const rankAfterGain = (rows, userId, score, points) =>
  rankForScore(
    rows.filter((r) => idOf(r) !== String(userId ?? '')).map((r) => r.score ?? 0),
    (score ?? 0) + points
  );

/**
 * The players just above and below you on the ladder (rows are best first).
 * @template {{ _id?: string, id?: string }} T
 * @param {T[]} rows
 * @param {string | null | undefined} userId
 * @param {number} [span] how many on each side
 * @returns {{ above: T[], me: T | null, below: T[], list: T[] }}
 */
export const ladderNeighbours = (rows, userId, span = 1) => {
  const index = userId ? rows.findIndex((r) => idOf(r) === String(userId)) : -1;
  if (index === -1) return { above: [], me: null, below: [], list: [] };
  const above = rows.slice(Math.max(0, index - span), index);
  const below = rows.slice(index + 1, index + 1 + span);
  return { above, me: rows[index], below, list: [...above, rows[index], ...below] };
};

/**
 * Score histogram: bin 0 holds score 0 (Unranked); bin i ≥ 1 holds [(i-1)·size, i·size - 1]
 * from 1 up, so the first scoring bin is "1–24". There are always enough bins for the top score.
 * @param {number[]} scores
 * @param {number} [size]
 */
export const scoreHistogram = (scores, size = 25) => {
  /** @param {number} s */
  const binOf = (s) => (s <= 0 ? 0 : 1 + Math.floor(s / size));
  const top = scores.reduce((m, s) => Math.max(m, s), 0);
  const count = Math.max(2, binOf(top) + 1);
  const bins = Array.from({ length: count }, (_, i) => {
    const from = i === 0 ? 0 : i === 1 ? 1 : (i - 1) * size;
    const to = i === 0 ? 0 : i * size - 1;
    return { label: i === 0 ? '0' : `${from}–${to}`, from, to, count: 0 };
  });
  for (const s of scores) bins[binOf(Math.max(0, s))].count += 1;
  return { bins, binOf };
};

/**
 * Tier bands as bin index ranges for the histogram (Unranked, at 0, has no band).
 * @param {{ name: string, level: number, min: number, max: number | null }[]} tiers
 * @param {(s: number) => number} binOf
 * @param {number} binCount
 * @returns {{ name: string, level: number, start: number, end: number }[]}
 */
export const tierBands = (tiers, binOf, binCount) =>
  tiers
    .filter((t) => t.min > 0)
    .map((t) => ({
      name: t.name,
      level: t.level,
      start: binOf(t.min),
      end: Math.min(binCount - 1, t.max === null || t.max === undefined ? binCount - 1 : binOf(t.max)),
    }))
    .filter((b) => b.start <= binCount - 1)
    .sort((a, b) => a.start - b.start);

/**
 * Local calendar day as YYYY-MM-DD.
 * @param {Date | number | string} [date]
 */
export const isoDay = (date = new Date()) => {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** The local day `days` before `from` (default today), as YYYY-MM-DD. */
export const daysBefore = (days, from = new Date()) => {
  const d = new Date(from);
  d.setDate(d.getDate() - days);
  return isoDay(d);
};

const DAY_FMT = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });

/** "Nov 6" for a YYYY-MM-DD day (read as a local date) or a timestamp. */
export const shortDay = (value) => {
  if (value === null || value === undefined || value === '') return '';
  const d = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00`) : new Date(value);
  return Number.isNaN(d.getTime()) ? '' : DAY_FMT.format(d);
};

/**
 * A cumulative-points series ([[YYYY-MM-DD, points]]) made ready to plot: it starts at 0 on
 * `start` (or its own first day) and ends on `end` at `final` (the real score, which can differ
 * from the last point after hint spend). Points are kept in order.
 * @param {[string, number][]} points
 * @param {{ start?: string, end?: string, final?: number }} [options]
 * @returns {[string, number][]}
 */
export const extendSeries = (points, { start = undefined, end = undefined, final = undefined } = {}) => {
  const list = Array.isArray(points) ? points.filter((p) => Array.isArray(p) && p.length >= 2) : [];
  const first = start ?? list[0]?.[0] ?? end;
  /** @type {[string, number][]} */
  const out = [];
  if (first && (!list.length || list[0][0] > first || list[0][1] !== 0)) out.push([first, 0]);
  out.push(...list.map((p) => /** @type {[string, number]} */ ([p[0], p[1]])));
  const lastValue = final ?? out[out.length - 1]?.[1] ?? 0;
  const last = out[out.length - 1];
  if (end && (!last || last[0] < end || last[1] !== lastValue)) out.push([end, lastValue]);
  else if (!end && last && last[1] !== lastValue) out.push([last[0], lastValue]);
  return out;
};

/**
 * Two players' score histories on one time range, for the ladder compare chart: both start at 0
 * on the earlier first day and run to `end` at their real scores.
 * @param {[string, number][]} mine
 * @param {[string, number][]} theirs
 * @param {{ end?: string, myScore?: number, theirScore?: number }} [options]
 */
export const compareSeries = (mine, theirs, { end = undefined, myScore = undefined, theirScore = undefined } = {}) => {
  const firsts = [mine?.[0]?.[0], theirs?.[0]?.[0]].filter(Boolean).sort();
  const start = firsts[0];
  return {
    mine: extendSeries(mine ?? [], { start, end, final: myScore }),
    theirs: extendSeries(theirs ?? [], { start, end, final: theirScore }),
  };
};

const dayNumber = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
};

/**
 * Activity calendar summary: active days, best run of consecutive active days, busiest day.
 * @param {Record<string, number>} calendar { 'YYYY-MM-DD': submissions }
 */
export const calendarStats = (calendar) => {
  const days = Object.keys(calendar ?? {})
    .filter((d) => (calendar[d] ?? 0) > 0)
    .sort();
  let best = 0;
  let run = 0;
  let prev = null;
  /** @type {{ date: string, count: number } | null} */
  let busiest = null;
  let total = 0;
  for (const d of days) {
    const n = dayNumber(d);
    run = prev !== null && n - prev === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = n;
    total += calendar[d];
    if (!busiest || calendar[d] > busiest.count) busiest = { date: d, count: calendar[d] };
  }
  return { activeDays: days.length, bestStreak: best, busiest, total };
};

/**
 * Your record in a list of finished rooms (GET /multiplayer/rooms/recent).
 * @param {{ players?: string[], rounds?: { winner?: string | null }[] }[]} rooms
 * @param {string | null | undefined} username
 */
export const battleSummary = (rooms, username) => {
  if (!username) return { played: 0, roundsWon: 0 };
  let played = 0;
  let roundsWon = 0;
  for (const r of rooms ?? []) {
    if ((r.players ?? []).includes(username)) played += 1;
    roundsWon += (r.rounds ?? []).filter((x) => x?.winner === username).length;
  }
  return { played, roundsWon };
};

/**
 * Sum of a daily series: { submissions, accepted }.
 * @param {{ submissions?: number, accepted?: number }[]} daily
 */
export const sumDaily = (daily) =>
  (daily ?? []).reduce(
    (acc, d) => ({ submissions: acc.submissions + (d.submissions ?? 0), accepted: acc.accepted + (d.accepted ?? 0) }),
    { submissions: 0, accepted: 0 }
  );
