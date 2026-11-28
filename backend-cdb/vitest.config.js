import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.js"],
    // Required by src/config/env.js; tests never connect to a real database.
    env: {
      NODE_ENV: "test",
      MONGO_URI: "mongodb://127.0.0.1:27017/cdb-test",
      JWT_SECRET: "test-secret-that-is-long-enough-for-hs256",
      LOG_DIR: "logs/test",
    },
    testTimeout: 20_000,
  },
});
