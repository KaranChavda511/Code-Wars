// src/services/insights.js
// Read-only aggregates behind the Arena charts, the challenge list stats, recommendations and the
// command-palette search. Platform-wide aggregates are cached briefly (they change slowly and are
// requested on every page view); per-user data is always fresh.
import Challenge from "../models/challenge.models.js";
import MultiplayerSession from "../models/multiplayerSession.models.js";
import Submission from "../models/submission.models.js";
import User from "../models/user.models.js";
import { tierFor } from "./tiers.js";

const BASE_SCORE = { Easy: 10, Medium: 20, Hard: 30 };
const HINT_COST = 5;
const DIFFICULTY_ORDER = { Easy: 0, Medium: 1, Hard: 2 };
const IST_OFFSET_MS = 330 * 60 * 1000; // charts are read in India Standard Time
const DAY_MS = 24 * 60 * 60 * 1000;

const day = (d) => new Date(d).toISOString().slice(0, 10);
const pct = (num, den) => (den ? Math.round((num / den) * 100) : 0);
const uniqueSolves = (solved = []) => [...new Map(solved.map((s) => [String(s.challengeId), s])).values()];

// ── Tiny TTL cache ────────────────────────────────────────────────────────
const cache = new Map();
const cached = async (key, ttlMs, compute) => {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await compute();
  cache.set(key, { value, expires: Date.now() + ttlMs });
  return value;
};
/** Call after writes that change platform aggregates (submissions). */
export const invalidateInsights = () => cache.clear();

// ── Per-challenge aggregates ──────────────────────────────────────────────
/** Map challengeId → { attempts, accepted, solvedBy, acceptance } across all users. */
export const challengeAggregates = () =>
  cached("challengeAggregates", 30_000, async () => {
    const rows = await Submission.aggregate([
      {
        $group: {
          _id: "$challenge",
          attempts: { $sum: 1 },
          accepted: { $sum: { $cond: ["$isCorrect", 1, 0] } },
          solvers: { $addToSet: { $cond: ["$isCorrect", "$user", "$$REMOVE"] } },
        },
      },
    ]);
    return new Map(
      rows.map((r) => [
        String(r._id),
        { attempts: r.attempts, accepted: r.accepted, solvedBy: r.solvers.length, acceptance: pct(r.accepted, r.attempts) },
      ])
    );
  });

/** The user's status per challenge: 'solved' | 'tried' (absent = 'new'). */
export const statusByChallenge = async (userId) => {
  if (!userId) return new Map();
  const [user, tried] = await Promise.all([
    User.findById(userId).select("solvedChallenges.challengeId").lean(),
    Submission.distinct("challenge", { user: userId }),
  ]);
  const status = new Map(tried.map((id) => [String(id), "tried"]));
  for (const s of user?.solvedChallenges ?? []) status.set(String(s.challengeId), "solved");
  return status;
};

/** List-item shape shared by /challenges, /challenges/recommended and search. */
export const toListItem = (c, aggregates, status) => {
  const agg = aggregates.get(String(c._id)) ?? { attempts: 0, accepted: 0, solvedBy: 0, acceptance: 0 };
  const tests = c.testCases ?? [];
  const item = {
    ...c,
    testCases: undefined,
    hints: undefined,
    tests: tests.length,
    hidden: tests.filter((t) => t.hidden).length,
    hintCount: c.hints?.length ?? 0,
    solvedBy: agg.solvedBy,
    attempts: agg.attempts,
    acceptance: agg.acceptance,
  };
  if (status) item.myStatus = status.get(String(c._id)) ?? "new";
  return item;
};

export const challengeDetailStats = async (challengeId, userId) => {
  const [aggregates, challenge] = await Promise.all([
    challengeAggregates(),
    Challenge.findById(challengeId).select("difficulty").lean(),
  ]);
  if (!challenge) return null;
  const own = aggregates.get(String(challengeId)) ?? { attempts: 0, accepted: 0, solvedBy: 0, acceptance: 0 };
  const peers = await Challenge.find({ difficulty: challenge.difficulty ?? "Easy" }).select("_id").lean();
  const peerStats = peers.map((p) => aggregates.get(String(p._id))).filter(Boolean);
  const avg = (key) => (peerStats.length ? Math.round(peerStats.reduce((s, x) => s + x[key], 0) / peerStats.length) : 0);
  const mine = userId
    ? (await Submission.find({ user: userId, challenge: challengeId }).select("createdAt isCorrect runtime testResults.passed").sort({ createdAt: 1 }).lean()).map(
        (s) => ({
          at: s.createdAt,
          isCorrect: s.isCorrect,
          runtime: s.runtime ?? null,
          passed: (s.testResults ?? []).filter((t) => t.passed).length,
          total: (s.testResults ?? []).length,
        })
      )
    : [];
  return {
    attempts: own.attempts,
    accepted: own.accepted,
    acceptance: own.acceptance,
    solvedBy: own.solvedBy,
    difficultyAvg: { attempts: avg("attempts"), accepted: avg("accepted"), acceptance: avg("acceptance") },
    mine,
  };
};

// ── Platform charts ───────────────────────────────────────────────────────
export const platformStats = () =>
  cached("platformStats", 60_000, async () => {
    const since = new Date(Date.now() - 90 * DAY_MS);
    const [users, challenges, totals, recent, difficulty] = await Promise.all([
      User.estimatedDocumentCount(),
      Challenge.find().select("difficulty").lean(),
      Submission.aggregate([{ $group: { _id: null, submissions: { $sum: 1 }, accepted: { $sum: { $cond: ["$isCorrect", 1, 0] } } } }]),
      Submission.find({ createdAt: { $gte: since } }).select("createdAt isCorrect").lean(),
      Submission.aggregate([
        { $lookup: { from: "challenges", localField: "challenge", foreignField: "_id", as: "c" } },
        { $group: { _id: { $ifNull: [{ $first: "$c.difficulty" }, "Easy"] }, attempts: { $sum: 1 }, accepted: { $sum: { $cond: ["$isCorrect", 1, 0] } } } },
      ]),
    ]);
    const daily = new Map();
    for (let t = since.getTime(); t <= Date.now(); t += DAY_MS) daily.set(day(t), { date: day(t), submissions: 0, accepted: 0 });
    const hourly = Array.from({ length: 7 }, () => new Array(24).fill(0));
    for (const s of recent) {
      const d = daily.get(day(s.createdAt));
      if (d) {
        d.submissions++;
        if (s.isCorrect) d.accepted++;
      }
      const ist = new Date(new Date(s.createdAt).getTime() + IST_OFFSET_MS);
      hourly[(ist.getUTCDay() + 6) % 7][ist.getUTCHours()]++;
    }
    const byDiff = new Map(difficulty.map((d) => [d._id, d]));
    return {
      totals: { users, challenges: challenges.length, submissions: totals[0]?.submissions ?? 0, accepted: totals[0]?.accepted ?? 0 },
      daily: [...daily.values()],
      hourly,
      difficulty: ["Easy", "Medium", "Hard"].map((name) => {
        const d = byDiff.get(name) ?? { attempts: 0, accepted: 0 };
        return { difficulty: name, challenges: challenges.filter((c) => (c.difficulty ?? "Easy") === name).length, attempts: d.attempts, accepted: d.accepted, acceptance: pct(d.accepted, d.attempts) };
      }),
    };
  });

/** Cumulative points over time, net of hint costs, so the last point equals the user's score. */
const scoreHistoryOf = (solves, difficultyById) => {
  let total = 0;
  return solves
    .slice()
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
    .map((s) => {
      total += (BASE_SCORE[difficultyById.get(String(s.challengeId))] ?? 10) - HINT_COST * (s.usedHints?.length ?? 0);
      return [day(s.timestamp), Math.max(0, total)];
    });
};

export const userHistory = async (userId) => {
  const user = await User.findById(userId).select("username solvedChallenges").lean();
  if (!user) return null;
  const [challenges, subs] = await Promise.all([
    Challenge.find().select("title category difficulty").lean(),
    Submission.find({ user: userId }).select("challenge isCorrect createdAt runtime").sort({ createdAt: -1 }).lean(),
  ]);
  const byId = new Map(challenges.map((c) => [String(c._id), c]));
  const difficultyById = new Map(challenges.map((c) => [String(c._id), c.difficulty ?? "Easy"]));
  const solves = uniqueSolves(user.solvedChallenges);
  const solvedIds = new Set(solves.map((s) => String(s.challengeId)));
  const calendar = {};
  for (const s of subs) {
    const key = day(new Date(new Date(s.createdAt).getTime() + IST_OFFSET_MS));
    calendar[key] = (calendar[key] ?? 0) + 1;
  }
  const categories = [...new Set(challenges.map((c) => c.category ?? "General"))].sort();
  return {
    scoreHistory: scoreHistoryOf(solves, difficultyById),
    calendar,
    byCategory: categories.map((name) => {
      const inCat = challenges.filter((c) => (c.category ?? "General") === name);
      return { name, total: inCat.length, solved: inCat.filter((c) => solvedIds.has(String(c._id))).length };
    }),
    byDifficulty: ["Easy", "Medium", "Hard"].map((d) => {
      const inDiff = challenges.filter((c) => (c.difficulty ?? "Easy") === d);
      return { difficulty: d, total: inDiff.length, solved: inDiff.filter((c) => solvedIds.has(String(c._id))).length };
    }),
    recent: subs.slice(0, 12).map((s) => {
      const c = byId.get(String(s.challenge));
      return { challengeId: s.challenge, title: c?.title ?? "Deleted challenge", difficulty: c?.difficulty ?? "Easy", verdict: s.isCorrect ? "Accepted" : "Wrong answer", at: s.createdAt, runtime: s.runtime ?? null };
    }),
  };
};

export const topHistory = (top = 6) =>
  cached(`topHistory:${top}`, 60_000, async () => {
    const [users, challenges] = await Promise.all([
      User.find().sort({ score: -1 }).limit(top).select("username solvedChallenges").lean(),
      Challenge.find().select("difficulty").lean(),
    ]);
    const difficultyById = new Map(challenges.map((c) => [String(c._id), c.difficulty ?? "Easy"]));
    return users.map((u) => ({ username: u.username, points: scoreHistoryOf(uniqueSolves(u.solvedChallenges), difficultyById) }));
  });

// ── Recommendations ───────────────────────────────────────────────────────
export const recommendedFor = async (userId, limit = 4) => {
  const [challenges, aggregates, status] = await Promise.all([
    Challenge.find().select("-hints -description").lean(),
    challengeAggregates(),
    statusByChallenge(userId),
  ]);
  const byCategory = new Map();
  for (const c of challenges) {
    const key = c.category ?? "General";
    const entry = byCategory.get(key) ?? { total: 0, solved: 0 };
    entry.total++;
    if (status.get(String(c._id)) === "solved") entry.solved++;
    byCategory.set(key, entry);
  }
  const weakness = (cat) => {
    const e = byCategory.get(cat ?? "General");
    return e.total ? e.solved / e.total : 1;
  };
  return challenges
    .filter((c) => status.get(String(c._id)) !== "solved" && String(c.createdBy ?? "") !== String(userId))
    .sort(
      (a, b) =>
        weakness(a.category) - weakness(b.category) ||
        DIFFICULTY_ORDER[a.difficulty ?? "Easy"] - DIFFICULTY_ORDER[b.difficulty ?? "Easy"] ||
        (aggregates.get(String(b._id))?.acceptance ?? 0) - (aggregates.get(String(a._id))?.acceptance ?? 0)
    )
    .slice(0, limit)
    .map((c) => {
      const e = byCategory.get(c.category ?? "General");
      return {
        challenge: toListItem(c, aggregates, status),
        reason: `${c.category ?? "General"}: you've solved ${e.solved} of ${e.total}`,
      };
    });
};

// ── Search (command palette) ──────────────────────────────────────────────
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const search = async (q) => {
  const re = new RegExp(escapeRegex(q.trim()), "i");
  /** @type {[any[], Map<string, any>, any[], any[]]} rooms have a populated owner */
  const [challenges, aggregates, players, rooms] = await Promise.all([
    Challenge.find({ $or: [{ title: re }, { category: re }, { functionName: re }] }).select("title category difficulty").limit(5).lean(),
    challengeAggregates(),
    User.find({ username: re }).select("username score").sort({ score: -1 }).limit(5).lean(),
    MultiplayerSession.find({ roomName: re, status: { $in: ["waiting", "active", "completed"] } })
      .select("roomId roomName status players.user owner createdAt")
      .populate("owner", "username")
      .sort({ status: -1, createdAt: -1 })
      .limit(5)
      .lean(),
  ]);
  const ranks = await Promise.all(players.map((p) => User.countDocuments({ score: { $gt: p.score } })));
  return {
    challenges: challenges.map((c) => ({ _id: c._id, title: c.title, category: c.category, difficulty: c.difficulty ?? "Easy", acceptance: aggregates.get(String(c._id))?.acceptance ?? 0 })),
    players: players.map((p, i) => ({ _id: p._id, username: p.username, score: p.score, rank: ranks[i] + 1, tier: tierFor(p.score).name })),
    rooms: rooms.map((r) => ({ roomId: r.roomId, roomName: r.roomName, status: r.status, players: r.players.length, host: r.owner?.username ?? null })),
  };
};

