// src/controllers/PowerupController.js
import mongoose from "mongoose";
import Challenge, { toPublicChallenge } from "../models/challenge.models.js";
import User from "../models/user.models.js";
import { badRequest, notFound } from "../utils/httpError.js";

/** Atomically spends one power-up; fails when the user has none left. */
const spendPowerUp = async (userId) => {
  const user = await User.findOneAndUpdate(
    { _id: userId, powerUps: { $gt: 0 } },
    { $inc: { powerUps: -1 } },
    { returnDocument: "after", projection: { powerUps: 1 } }
  ).lean();
  if (!user) throw badRequest("No power-ups left");
  return user.powerUps;
};

const refund = (userId) => User.updateOne({ _id: userId }, { $inc: { powerUps: 1 } });

export const usePowerUp = async (req, res) => {
  const { type, challengeId } = req.body;

  if (type === "extraTime") {
    const remaining = await spendPowerUp(req.user.id);
    return res.json({ success: true, extraTime: 30, powerUps: remaining });
  }

  // skipChallenge: a random challenge other than the current one.
  const remaining = await spendPowerUp(req.user.id);
  const match = challengeId ? { _id: { $ne: new mongoose.Types.ObjectId(challengeId) } } : {};
  const [nextChallenge] = await Challenge.aggregate([
    { $match: match },
    { $sample: { size: 1 } },
    { $project: { hints: 0 } },
  ]);
  if (!nextChallenge) {
    await refund(req.user.id);
    throw notFound("No more challenges");
  }
  return res.json({ success: true, nextChallenge: toPublicChallenge(nextChallenge), powerUps: remaining });
};
