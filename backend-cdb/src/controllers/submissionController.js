// src/controllers/submissionController.js
import Challenge from "../models/challenge.models.js";
import Submission from "../models/submission.models.js";
import User from "../models/user.models.js";
import { executeSolution } from "../services/codeExecutor.js";
import { invalidateInsights } from "../services/insights.js";
import { notFound } from "../utils/httpError.js";
import logger from "../utils/logger.js";
import { fetchLeaderboard } from "./LeaderboardController.js";

const BASE_SCORE = { Easy: 10, Medium: 20, Hard: 30 };

export const submitSolution = async (req, res) => {
  const { challengeId, code } = req.body;
  const userId = req.user.id;

  const challenge = await Challenge.findById(challengeId).lean();
  if (!challenge) throw notFound("Challenge not found");

  const result = await executeSolution(code, challenge, { userId });
  const { passedCount, totalTests, testResults } = result;
  const score = totalTests > 0 ? Math.floor((BASE_SCORE[challenge.difficulty] ?? 10) * (passedCount / totalTests)) : 0;
  const runtime = testResults.length ? testResults.reduce((sum, t) => sum + (t.runtime ?? 0), 0) / testResults.length : 0;

  invalidateInsights(); // acceptance, solved-by and charts change with every submission
  const previousAttempts = await Submission.countDocuments({ user: userId, challenge: challengeId });
  const submission = await Submission.create({
    user: userId,
    challenge: challengeId,
    code,
    language: "javascript",
    testResults,
    isCorrect: result.success,
    score,
    runtime,
  });

  // Points are awarded only for the FIRST correct solve. The filter makes this atomic,
  // so re-submitting (or racing two submits) can't farm score.
  // Solving a challenge you created yourself never earns points (no self-made score farming).
  const ownChallenge = String(challenge.createdBy ?? "") === userId;
  let awarded = 0;
  if (result.success && !ownChallenge) {
    const { modifiedCount } = await User.updateOne(
      { _id: userId, "solvedChallenges.challengeId": { $ne: challengeId } },
      {
        $inc: { score },
        $push: { solvedChallenges: { challengeId, timestamp: new Date(), attempts: previousAttempts + 1 } },
      }
    );
    if (modifiedCount === 1) {
      awarded = score;
      // Live leaderboard: push the new standings to every connected client (best effort).
      const io = req.app.get("io");
      if (io) {
        fetchLeaderboard()
          .then((board) => io.emit("leaderboardUpdate", board))
          .catch((error) => logger.warn(`leaderboardUpdate failed: ${error.message}`));
      }
    }
  }

  res.status(200).json({
    success: result.success,
    score,
    awarded,
    alreadySolved: result.success && !ownChallenge && awarded === 0,
    ownChallenge,
    passed: passedCount,
    total: totalTests,
    passedCount,
    totalTests,
    error: result.error,
    // Hidden test cases report only pass/fail: no input, output, error or runtime (timing could leak inputs).
    testResults: testResults.map(({ passed, input, output, expected, runtime: ms, error }, i) =>
      challenge.testCases[i]?.hidden
        ? { passed, hidden: true }
        : { passed, input, output, expected, runtime: ms, error }
    ),
    submissionId: submission._id,
  });
};
