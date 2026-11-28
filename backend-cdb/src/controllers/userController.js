// src/controllers/userController.js
import bcrypt from "bcrypt";
import env from "../config/env.js";
import { issueToken } from "../middlewares/authMiddleware.js";
import User from "../models/user.models.js";
import { conflict, notFound } from "../utils/httpError.js";
import logger from "../utils/logger.js";
import { tierFor } from "../services/tiers.js";
import { rankOf } from "./LeaderboardController.js";

const publicUser = (user) => ({
  id: user._id,
  username: user.username,
  email: user.email,
  role: user.role,
  score: user.score,
  badges: user.badges,
  powerUps: user.powerUps,
  solvedChallenges: user.solvedChallenges,
});

// Compared against when the email is unknown, so a login takes the same time either way
// and response timing can't reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", 10);

export const signup = async (req, res) => {
  const { username, email, password } = req.body;
  if (await User.exists({ $or: [{ email }, { username }] })) {
    throw conflict("Username or email already in use");
  }
  const hashed = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  const user = await User.create({ username, email, password: hashed });
  logger.info(`New user registered: ${user._id}`);
  res.status(201).json({ message: "User registered successfully", token: issueToken(user), user: publicUser(user) });
};

export const login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select("+password");
  const isMatch = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
  if (!user || !isMatch) {
    // 400 (not 401): the frontend treats 401 as "session expired" and redirects.
    return res.status(400).json({ success: false, message: "Invalid email or password" });
  }
  await User.updateOne({ _id: user._id }, { lastActive: new Date() });
  logger.info(`User logged in: ${user._id}`);
  res.status(200).json({ message: "Login successful", token: issueToken(user), user: publicUser(user) });
};

// JWTs are stateless; the client discards its token. Kept so the frontend's logout call succeeds.
export const logout = (req, res) => {
  res.status(204).end();
};

export const getCurrentUser = async (req, res) => {
  const user = await User.findById(req.user.id).select("+hintsUsed");
  if (!user) throw notFound("User not found");
  res.status(200).json({
    ...publicUser(user),
    rank: await rankOf(user.score),
    tier: tierFor(user.score),
    // Hints already paid for (re-opening them is free), so every device knows the real cost.
    hintsUsed: (user.hintsUsed ?? []).map((h) => ({ challengeId: h.challenge, index: h.index })),
  });
};

export const updateProfile = async (req, res) => {
  const { username, email, password } = req.body;
  const updates = {};
  if (username) updates.username = username;
  if (email) updates.email = email;
  if (password) updates.password = await bcrypt.hash(password, env.BCRYPT_ROUNDS);

  // Duplicate username/email raises E11000, which the error handler turns into 409.
  const updated = await User.findByIdAndUpdate(req.user.id, updates, {
    returnDocument: "after",
    runValidators: true,
  });
  if (!updated) throw notFound("User not found");
  res.status(200).json({ message: "Profile updated", user: publicUser(updated) });
};
