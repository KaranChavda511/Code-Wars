// src/middlewares/rateLimiter.js
import { rateLimit } from "express-rate-limit";
import env from "../config/env.js";

const json = (message) => ({ success: false, message });
const base = { standardHeaders: /** @type {const} */ ("draft-8"), legacyHeaders: false };
const byUser = (req) => `user:${req.user.id}`;

const isRead = (req) => req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS";

/**
 * Global per-IP limits. Writes (POST/PUT/DELETE) use RATE_LIMIT_MAX; reads get their own,
 * much larger budget (RATE_LIMIT_READ_MAX), because a single-page app legitimately polls
 * (lobby list, game room) and one open tab must never lock its user out of the API.
 */
const writeLimiter = rateLimit({
  ...base,
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_MAX,
  skip: isRead,
  message: json("Too many requests, please try again later."),
});
const readLimiter = rateLimit({
  ...base,
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  limit: env.RATE_LIMIT_READ_MAX,
  skip: (req) => !isRead(req),
  message: json("Too many requests, please try again later."),
});
export const apiLimiter = [readLimiter, writeLimiter];

/** Brute-force protection for login/signup: 10 failed attempts per 15 minutes per IP. */
export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: json("Too many attempts, please try again in a few minutes."),
});

/** Per-user limit for the paid Gemini API (mount after isLoggedIn). */
export const aiLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 15,
  keyGenerator: byUser,
  message: json("Too many AI requests, slow down."),
});

/** Per-user limit for sandboxed code execution, which is CPU-heavy (mount after isLoggedIn). */
export const codeLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 30,
  keyGenerator: byUser,
  message: json("Too many code runs, slow down."),
});
