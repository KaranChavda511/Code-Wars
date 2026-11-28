// src/server.js
import { createServer } from "node:http";
import { corsOptions, createApp } from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import env from "./config/env.js";
import { resumeActiveGames } from "./services/gameTimers.js";
import { clearGameTimers, createSocketServer } from "./sockets/index.js";
import logger from "./utils/logger.js";

const app = createApp();
const server = createServer(app);
const io = createSocketServer(server, corsOptions);
app.set("io", io); // lets controllers broadcast (e.g. leaderboardUpdate)

try {
  await connectDB(); // top-level await: don't accept traffic before the database is reachable
  await resumeActiveGames(); // multiplayer round timers survive restarts
} catch (error) {
  logger.error(`Database connection error: ${error.message}`);
  process.exit(1);
}

server.listen(env.PORT, () => {
  logger.info(`Server running in ${env.NODE_ENV} mode on http://localhost:${env.PORT}`);
});

let shuttingDown = false;
const shutdown = async (signal) => {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down`);
  const force = setTimeout(() => process.exit(1), 10_000).unref();
  clearGameTimers();
  await io.close(); // also closes the HTTP server
  await disconnectDB();
  clearTimeout(force);
  process.exit(0);
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
