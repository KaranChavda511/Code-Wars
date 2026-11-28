// src/middlewares/authMiddleware.js
import jwt from "jsonwebtoken";
import env from "../config/env.js";

/** @type {jwt.VerifyOptions} Pinning the algorithm blocks "alg: none" / algorithm-confusion tokens. */
const VERIFY_OPTIONS = { algorithms: ["HS256"] };
/** @type {jwt.SignOptions} */
const SIGN_OPTIONS = {
  algorithm: "HS256",
  expiresIn: /** @type {jwt.SignOptions["expiresIn"]} */ (env.JWT_EXPIRES_IN),
};

/** @param {{ _id: unknown, role: string }} user @returns {string} */
export const issueToken = (user) => jwt.sign({ id: String(user._id), role: user.role }, env.JWT_SECRET, SIGN_OPTIONS);

/** Verifies a JWT and returns { id, role }; throws on an invalid or expired token. */
export const verifyToken = (token) => {
  const { id, role } = /** @type {jwt.JwtPayload} */ (jwt.verify(token, env.JWT_SECRET, VERIFY_OPTIONS));
  return { id, role };
};

const isLoggedIn = (req, res, next) => {
  const authHeader = req.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, message: "Authentication required" });
  }
  try {
    req.user = verifyToken(authHeader.slice("Bearer ".length));
    return next();
  } catch (error) {
    const message = error.name === "TokenExpiredError" ? "Session expired" : "Invalid token";
    return res.status(401).json({ success: false, message });
  }
};

/** Attaches req.user when a valid token is sent; anonymous requests continue without it. */
export const optionalAuth = (req, res, next) => {
  const authHeader = req.get("Authorization");
  if (authHeader?.startsWith("Bearer ")) {
    try {
      req.user = verifyToken(authHeader.slice("Bearer ".length));
    } catch {
      // An expired/invalid token on a public endpoint just means "anonymous".
    }
  }
  return next();
};

export default isLoggedIn;
