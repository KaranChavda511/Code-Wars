// src/config/env.js
// Node 26 reads .env natively (no dotenv dependency). Variables already set in the real
// environment win over the file, and a missing file is fine (containers inject env directly).
try {
  process.loadEnvFile();
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

const REQUIRED = ["MONGO_URI", "JWT_SECRET"];

const missing = REQUIRED.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing required env vars: ${missing.join(", ")}`);
  process.exit(1);
}

const int = (value, fallback) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};

const parseList = (value, fallback) =>
  (value ?? fallback)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const NODE_ENV = process.env.NODE_ENV || "development";

const env = {
  NODE_ENV,
  IS_PROD: NODE_ENV === "production",
  PORT: int(process.env.PORT, 2001),
  MONGO_URI: process.env.MONGO_URI,
  JWT_SECRET: process.env.JWT_SECRET,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "2h",
  BCRYPT_ROUNDS: int(process.env.BCRYPT_ROUNDS, 12),
  ALLOWED_ORIGINS: parseList(process.env.ALLOWED_ORIGINS, "http://localhost:5173"),
  // Number of reverse proxies in front of the app (0 = none). Needed for correct client IPs
  // in rate limiting when deployed behind nginx / a load balancer.
  TRUST_PROXY: int(process.env.TRUST_PROXY, 0),
  RATE_LIMIT_WINDOW_MS: int(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  RATE_LIMIT_MAX: int(process.env.RATE_LIMIT_MAX, 100), // writes per window per IP
  RATE_LIMIT_READ_MAX: int(process.env.RATE_LIMIT_READ_MAX, 2000), // reads per window per IP
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
  GEMINI_MODEL: process.env.GEMINI_MODEL || "gemini-2.0-flash",
  // @google/genai 3 defaults to the stable "v1" API; keep the previous "v1beta" unless overridden.
  GEMINI_API_VERSION: process.env.GEMINI_API_VERSION || "v1beta",
};

if (env.IS_PROD && env.JWT_SECRET.length < 32) {
  console.error("JWT_SECRET must be at least 32 characters in production");
  process.exit(1);
}

export default env;
