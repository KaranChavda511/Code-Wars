// src/controllers/challengeController.js
import Challenge, { toPublicChallenge } from "../models/challenge.models.js";
import User from "../models/user.models.js";
import { notFound } from "../utils/httpError.js";
import { challengeAggregates, statusByChallenge, toListItem } from "../services/insights.js";
import logger from "../utils/logger.js";

// Only these fields can be written by clients (no mass assignment of createdBy, _id, ...).
const EDITABLE = [
  "title",
  "description",
  "difficulty",
  "category",
  "functionName",
  "testCases",
  "expectedOutput",
  "hints",
  "timeLimit",
];
const pickEditable = (body) => Object.fromEntries(EDITABLE.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));

/**
 * Admins may touch any challenge; everyone else only their own. The role is read from the
 * database (not the JWT), so a demoted admin loses this right immediately.
 */
const ownershipFilter = async (req) => {
  const user = await User.findById(req.user.id).select("role").lean();
  return user?.role === "admin" ? { _id: req.params.id } : { _id: req.params.id, createdBy: req.user.id };
};

export const createChallenge = async (req, res) => {
  const challenge = await Challenge.create({ ...pickEditable(req.body), createdBy: req.user.id });
  logger.info(`Challenge created: ${challenge._id} by ${req.user.id}`);
  res.status(201).json({ success: true, challenge });
};

export const getAllChallenges = async (req, res) => {
  // Express 5 parses the query string with the "simple" parser, so these are plain strings.
  const { difficulty, category, search } = req.query;
  const filter = {};
  if (typeof difficulty === "string" && difficulty) filter.difficulty = difficulty;
  if (typeof category === "string" && category) filter.category = category;
  if (typeof search === "string" && search.trim()) filter.$text = { $search: search.trim().slice(0, 100) };

  const [challenges, aggregates, status] = await Promise.all([
    Challenge.find(filter).select("-testCases.input -testCases.output").sort({ createdAt: -1 }).limit(500).lean(),
    challengeAggregates(),
    req.user ? statusByChallenge(req.user.id) : null,
  ]);
  // Each item gains solvedBy / attempts / acceptance / test and hint counts, plus myStatus when logged in.
  res.status(200).json(challenges.map((c) => toListItem(c, aggregates, status)));
};

export const getChallengeById = async (req, res) => {
  const challenge = await Challenge.findById(req.params.id).select("-hints").lean();
  if (!challenge) throw notFound("Challenge not found");
  res.status(200).json(toPublicChallenge(challenge));
};

export const updateChallenge = async (req, res) => {
  const updated = await Challenge.findOneAndUpdate(await ownershipFilter(req), pickEditable(req.body), {
    returnDocument: "after",
    runValidators: true,
  });
  if (!updated) throw notFound("Challenge not found or unauthorized");
  logger.info(`Challenge updated: ${updated._id} by ${req.user.id}`);
  res.status(200).json(updated);
};

export const deleteChallenge = async (req, res) => {
  const deleted = await Challenge.findOneAndDelete(await ownershipFilter(req));
  if (!deleted) throw notFound("Challenge not found or unauthorized");
  logger.info(`Challenge deleted: ${deleted._id} by ${req.user.id}`);
  res.status(200).json({ message: "Challenge deleted successfully" });
};
