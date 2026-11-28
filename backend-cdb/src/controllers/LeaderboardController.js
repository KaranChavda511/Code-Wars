// src/controllers/LeaderboardController.js
import User from "../models/user.models.js";
import { tierFor } from "../services/tiers.js";
import { notFound } from "../utils/httpError.js";

/**
 * Top 100 with rank (ties share a rank: 1 + players with a strictly higher score), tier, unique
 * solve count and accuracy. solvedChallenges keeps only ids for older clients that count them.
 */
export const fetchLeaderboard = async () => {
  const users = await User.find({}).select("username score accuracy solvedChallenges.challengeId").sort({ score: -1 }).limit(100).lean();
  let rank = 0;
  return users.map((u, i) => {
    if (i === 0 || u.score !== users[i - 1].score) rank = i + 1;
    return {
      ...u,
      rank,
      tier: tierFor(u.score).name,
      solved: new Set(u.solvedChallenges.map((s) => String(s.challengeId))).size,
      accuracy: u.accuracy ?? 0,
    };
  });
};

/** 1-based global rank: one more than the number of players with a strictly higher score (uses the score index). */
export const rankOf = async (score) => (await User.countDocuments({ score: { $gt: score ?? 0 } })) + 1;

export const getLeaderboard = async (req, res) => {
  res.status(200).json(await fetchLeaderboard());
};

/** Public stats for one user (used by the profile/leaderboard pages). */
export const getUserStats = async (req, res) => {
  const user = await User.findById(req.params.userId).select("username score solvedChallenges").lean();
  if (!user) throw notFound("User not found");
  const unique = [...new Map(user.solvedChallenges.map((s) => [String(s.challengeId), s])).values()];
  const totalAttempts = unique.reduce((sum, sc) => sum + sc.attempts, 0);
  res.status(200).json({
    username: user.username,
    score: user.score,
    rank: await rankOf(user.score),
    tier: tierFor(user.score),
    totalSolved: unique.length,
    accuracy: totalAttempts > 0 ? Math.round((unique.length / totalAttempts) * 100) : 0,
    recentActivity: user.solvedChallenges.slice(-5),
  });
};
