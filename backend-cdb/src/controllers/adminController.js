// src/controllers/adminController.js
import Challenge from "../models/challenge.models.js";
import Submission from "../models/submission.models.js";
import User from "../models/user.models.js";
import { badRequest, notFound } from "../utils/httpError.js";
import logger from "../utils/logger.js";

export const getAllUsers = async (req, res) => {
  const users = await User.find().select("-solvedChallenges").sort({ score: -1 }).lean();
  res.status(200).json(users);
};

export const deleteUser = async (req, res) => {
  if (req.params.id === req.user.id) throw badRequest("Cannot delete yourself");
  const user = await User.findByIdAndDelete(req.params.id);
  if (!user) throw notFound("User not found");
  await Promise.all([Challenge.deleteMany({ createdBy: user._id }), Submission.deleteMany({ user: user._id })]);
  logger.info(`Admin ${req.user.id} deleted user ${user._id}`);
  res.status(200).json({ message: "User deleted successfully" });
};

export const getSystemStats = async (req, res) => {
  const [usersCount, challengesCount, submissionsCount, recentSubmissions] = await Promise.all([
    User.estimatedDocumentCount(),
    Challenge.estimatedDocumentCount(),
    Submission.estimatedDocumentCount(),
    Submission.find()
      .select("-code -testResults")
      .sort({ createdAt: -1 })
      .limit(5)
      .populate("user", "username")
      .populate("challenge", "title")
      .lean(),
  ]);
  res.status(200).json({ usersCount, challengesCount, submissionsCount, recentSubmissions });
};

export const updateUserRole = async (req, res) => {
  if (req.params.id === req.user.id) throw badRequest("Cannot change your own role");
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { role: req.body.role },
    { returnDocument: "after", runValidators: true }
  )
    .select("-solvedChallenges")
    .lean();
  if (!user) throw notFound("User not found");
  logger.info(`Admin ${req.user.id} set role of ${user._id} to ${user.role}`);
  res.status(200).json(user);
};
