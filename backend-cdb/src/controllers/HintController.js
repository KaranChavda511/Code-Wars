// src/controllers/HintController.js
import Challenge from "../models/challenge.models.js";
import User from "../models/user.models.js";
import { badRequest, notFound } from "../utils/httpError.js";

const HINT_COST = 5;

export const getHint = async (req, res) => {
  const { challengeId, hintIndex } = req.params; // hintIndex is validated and converted to an int
  const challenge = await Challenge.findById(challengeId).select("hints").lean();
  if (!challenge) throw notFound("Challenge not found");
  if (hintIndex >= challenge.hints.length) throw badRequest("Invalid hint index");

  // Charge each hint once per user: re-opening the same hint is free. Atomic, so racing
  // requests can't double-charge either.
  const { modifiedCount } = await User.updateOne(
    { _id: req.user.id, hintsUsed: { $not: { $elemMatch: { challenge: challengeId, index: hintIndex } } } },
    { $inc: { score: -HINT_COST }, $push: { hintsUsed: { challenge: challengeId, index: hintIndex } } }
  );

  res.status(200).json({
    hint: challenge.hints[hintIndex],
    remainingHints: challenge.hints.length - hintIndex - 1,
    cost: modifiedCount === 1 ? HINT_COST : 0,
  });
};
