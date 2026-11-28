// src/controllers/insightsController.js
// Charts, tiers, recommendations and command-palette search (see services/insights.js).
import { challengeDetailStats, platformStats, recommendedFor, search, topHistory, userHistory } from "../services/insights.js";
import { TIERS } from "../services/tiers.js";
import { notFound } from "../utils/httpError.js";

export const getTiers = (req, res) => {
  res.status(200).json(TIERS);
};

export const getPlatformStats = async (req, res) => {
  res.status(200).json(await platformStats());
};

export const getUserHistory = async (req, res) => {
  const history = await userHistory(req.params.userId);
  if (!history) throw notFound("User not found");
  res.status(200).json(history);
};

export const getTopHistory = async (req, res) => {
  const top = Math.min(Math.max(Number.parseInt(String(req.query.top ?? "6"), 10) || 6, 1), 10);
  res.status(200).json(await topHistory(top));
};

export const getChallengeStats = async (req, res) => {
  const stats = await challengeDetailStats(req.params.id, req.user?.id);
  if (!stats) throw notFound("Challenge not found");
  res.status(200).json(stats);
};

export const getRecommended = async (req, res) => {
  res.status(200).json(await recommendedFor(req.user.id));
};

export const searchAll = async (req, res) => {
  res.status(200).json(await search(String(req.query.q)));
};
