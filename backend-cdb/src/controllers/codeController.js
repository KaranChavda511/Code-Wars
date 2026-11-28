// src/controllers/codeController.js
import Challenge, { toPublicChallenge } from "../models/challenge.models.js";
import { executeSolution } from "../services/codeExecutor.js";
import { notFound } from "../utils/httpError.js";

/** "Run" button: executes against the PUBLIC test cases only, so hidden ones stay secret. */
export const runCode = async (req, res) => {
  const { code, challengeId } = req.body;
  const challenge = await Challenge.findById(challengeId).lean();
  if (!challenge) throw notFound("Challenge not found");

  const result = await executeSolution(code, toPublicChallenge(challenge), { userId: req.user.id });
  res.status(200).json({
    success: result.success,
    correct: result.success,
    message: result.success ? "Correct Output ✅" : "Incorrect Output ❌",
    passedCount: result.passedCount,
    totalTests: result.totalTests,
    output: result.output,
    error: result.error,
    testResults: result.testResults,
  });
};
